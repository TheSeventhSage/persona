<?php
declare(strict_types=1);

function handle_role_models(): void
{
    $data = json_decode(file_get_contents(__DIR__ . '/../data/role_models.json'), true);
    header('Cache-Control: public, max-age=3600');
    json_out($data);
}

function handle_price(): void
{
    $user = auth_user();
    $key = $_GET['role_model'] ?? '';
    if (!$key)
        json_err('role_model parameter required.');

    $data = json_decode(file_get_contents(__DIR__ . '/../data/role_models.json'), true);
    $rm = null;
    foreach ($data as $r) {
        if ($r['key'] === $key) {
            $rm = $r;
            break;
        }
    }
    if (!$rm)
        json_err('Role model not found.');

    $asmt = db_read()->prepare('SELECT report FROM assessments WHERE user_id=? ORDER BY id DESC LIMIT 1');
    $asmt->execute([$user['id']]);
    $ar = $asmt->fetch();
    $report = $ar ? json_decode($ar['report'], true) : null;

    $consistency = $report['consistency'] ?? 0.5;
    $profile = $report['profile'] ?? 'unstable';
    $life_facts = json_decode($user['life_facts'] ?? '{}', true) ?? [];
    $free_hours = (int) ($life_facts['free_hours'] ?? 10);

    $profile_factor = match ($profile) {
        'consistently_growing' => 1.0,
        'unstable' => 0.8,
        default => 0.6,
    };
    $pace = max(0.1, $consistency * $profile_factor);

    $stages_price = [];
    foreach ($rm['stages'] as $stage) {
        $hours_factor = $stage['weekly_hours'] > 0
            ? min(1.0, $free_hours / $stage['weekly_hours'])
            : 1.0;
        $divisor = max(0.1, $pace * $hours_factor);
        $min_yrs = round($stage['years_min'] / $divisor * 2) / 2;
        $max_yrs = round($stage['years_max'] / $divisor * 2) / 2;
        $hours_gap = max(0, $stage['weekly_hours'] - $free_hours);

        // Adjustments from life facts
        $adjustments = [];
        $dependants = (int) ($life_facts['dependants'] ?? 0);
        $work_status = $life_facts['work_status'] ?? '';
        foreach ($stage['sacrifices'] as $sac) {
            if ($sac === 'quit_job' && ($dependants > 0 || in_array($work_status, ['full_time', 'employed'], true))) {
                $adjustments[] = 'Keep your income until stage 2 is proven.';
            }
        }

        $stages_price[] = [
            'stage_name' => $stage['name'],
            'years_min' => $min_yrs,
            'years_max' => $max_yrs,
            'hours_gap' => $hours_gap,
            'sacrifices' => $stage['sacrifices'],
            'adjustments' => $adjustments,
        ];
    }

    json_out([
        'role_model' => ['key' => $rm['key'], 'name' => $rm['name']],
        'pace' => round($pace, 3),
        'free_hours' => $free_hours,
        'stages' => $stages_price,
    ]);
}

function handle_commit(): void
{
    $user = auth_user();
    if ($user['stage'] !== 'gate')
        json_err('Not at the gate stage.');
    $b = request_body();
    $uid = (int) $user['id'];
    $db = db_write();

    $rm_key = $b['role_model_key'] ?? '';
    if (!$rm_key)
        json_err('role_model_key is required.');

    $data = json_decode(file_get_contents(__DIR__ . '/../data/role_models.json'), true);
    $rm = null;
    foreach ($data as $r) {
        if ($r['key'] === $rm_key) {
            $rm = $r;
            break;
        }
    }
    if (!$rm)
        json_err('Role model not found.');

    $stage0 = $rm['stages'][0];

    // Target adjustments from user (optional, once at commit)
    $target_overrides = $b['target_overrides'] ?? [];

    $db->beginTransaction();
    try {
        // Create main phase 1
        $today = gmdate('Y-m-d');
        $db->prepare(
            'INSERT INTO phases (user_id,type,stage_index,start_date,goal,exit_rule,status)
             VALUES (?,?,0,?,?,?,?)'
        )->execute([
                    $uid,
                    'main',
                    $today,
                    $stage0['phase_goal'],
                    json_encode(['type' => 'main', 'min_score' => 0.7, 'min_days' => 14]),
                    'active',
                ]);
        $phase_id = (int) $db->lastInsertId();
        $db->prepare('INSERT IGNORE INTO phase_stats (phase_id,days_closed,score_sum) VALUES (?,0,0)')
            ->execute([$phase_id]);

        /* load previous milestones to carry planned_time */
        $prev_ms = $db->prepare('SELECT catalog_key, planned_time FROM milestones WHERE user_id=? AND active=1 ORDER BY id DESC');
        $prev_ms->execute([$uid]);
        $prev_planned = [];
        foreach ($prev_ms->fetchAll() as $pm) {
            if ($pm['planned_time'] && !isset($prev_planned[$pm['catalog_key']])) {
                $prev_planned[$pm['catalog_key']] = $pm['planned_time'];
            }
        }

        /* Milestones from stage 0 habits */
        require_once __DIR__ . '/../catalog.php';
        $cat = catalog_milestones();
        foreach ($stage0['habits'] as $sort => $habit) {
            $cm = $cat[$habit['catalog_key']] ?? [];
            $target = (float) ($target_overrides[$habit['catalog_key']] ?? $habit['target'] ?? ($cm['target'] ?? 1));
            $planned_time = $prev_planned[$habit['catalog_key']] ?? null;
            $db->prepare(
                'INSERT INTO milestones (user_id,phase_id,catalog_key,title,area,type,target,unit,proof_type,detail_fields,min_target,min_unit,planned_time,is_minimum,sort,active)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,0,?,1)'
            )->execute([
                        $uid,
                        $phase_id,
                        $habit['catalog_key'],
                        $cm['title'] ?? $habit['catalog_key'],
                        $cm['area'] ?? '',
                        $cm['type'] ?? 'yesno',
                        $target,
                        $cm['unit'] ?? '',
                        $cm['proof_type'] ?? '',
                        json_encode($cm['detail_fields'] ?? []),
                        $cm['min_target'] ?? $target,
                        $cm['min_unit'] ?? '',
                        $planned_time,
                        $sort,
                    ]);
        }

        // Carry protocol
        $proto = $db->prepare('SELECT * FROM protocols WHERE user_id=? ORDER BY id DESC LIMIT 1');
        $proto->execute([$uid]);
        $existing_proto = $proto->fetch();
        if ($existing_proto) {
            $db->prepare(
                'INSERT INTO protocols (user_id, min_versions, trigger_change, accepted_at)
                 VALUES (?,?,?,UTC_TIMESTAMP())'
            )->execute([$uid, $existing_proto['min_versions'], $existing_proto['trigger_change']]);
        }

        $db->prepare(
            'UPDATE users SET stage="main", role_model_key=?, committed_at=UTC_TIMESTAMP(), rev=rev+1 WHERE id=?'
        )->execute([$rm_key, $uid]);

        $db->commit();
    } catch (Throwable $e) {
        $db->rollBack();
        throw $e;
    }

    json_out(['ok' => true, 'stage' => 'main', 'phase_id' => $phase_id]);
}
