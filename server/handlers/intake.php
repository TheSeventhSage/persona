<?php
declare(strict_types=1);

require_once __DIR__ . '/../catalog.php';
require_once __DIR__ . '/../engine/clock.php';

function handle_intake(): void
{
    $user = auth_user();
    if (!in_array($user['stage'], ['intake', 'pledge'], true))
        json_err('Intake already complete.');

    $b = request_body();
    $db = db_write();
    $uid = (int) $user['id'];

    // Validate areas
    $areas = $b['areas'] ?? [];
    if (count($areas) !== 2)
        json_err('Choose exactly two areas.');
    $valid_areas = array_keys(catalog_areas());
    foreach ($areas as $a) {
        if (!in_array($a, $valid_areas, true))
            json_err("Unknown area: $a");
    }

    // Claims: how many days last week per habit area
    $claims = $b['claims'] ?? [];

    // Triggers
    $triggers = $b['triggers'] ?? [];

    // Life facts
    $lf = is_array($b['life_facts'] ?? null) ? $b['life_facts'] : $b;
    $life_facts = [
        'free_hours' => (int) ($lf['free_hours'] ?? 0),
        'work_status' => $lf['work_status'] ?? '',
        'dependants' => (int) ($lf['dependants'] ?? 0),
        'best_time' => $lf['best_time'] ?? 'evening',
    ];

    // Milestones: 2-3, at least one per area
    $milestones = $b['milestones'] ?? [];
    if (count($milestones) < 2 || count($milestones) > 3)
        json_err('Choose two or three milestones.');
    $area_counts = array_fill_keys($areas, 0);
    $catalog = catalog_milestones();
    foreach ($milestones as $m) {
        $area = $m['area'] ?? '';
        if (!in_array($area, $areas, true))
            json_err("Milestone area $area is not one of your chosen areas.");
        if (isset($area_counts[$area]))
            $area_counts[$area]++;
    }
    foreach ($areas as $a) {
        if (($area_counts[$a] ?? 0) < 1)
            json_err("Add at least one milestone for $a.");
    }

    // If-then plans
    $if_then = $b['if_then_plans'] ?? [];

    // Window
    $window_start = $b['window_start'] ?? null;
    $window_end = $b['window_end'] ?? null;
    if (!$window_start || !$window_end) {
        // Suggest from best time
        [$ws, $we] = _suggest_window($life_facts['best_time'], $triggers);
        $window_start = $ws;
        $window_end = $we;
    }

    $db->beginTransaction();
    try {
        // Save intake
        $db->prepare(
            'INSERT INTO intake (user_id, areas, claims, triggers, locked_at)
             VALUES (?,?,?,?,UTC_TIMESTAMP())
             ON DUPLICATE KEY UPDATE areas=VALUES(areas),claims=VALUES(claims),triggers=VALUES(triggers),locked_at=VALUES(locked_at)'
        )->execute([$uid, json_encode($areas), json_encode($claims), json_encode($triggers)]);

        // Save if-then plans
        $db->prepare('DELETE FROM if_then_plans WHERE user_id=?')->execute([$uid]);
        foreach ($if_then as $plan) {
            if (!empty($plan['trigger']) && !empty($plan['plan'])) {
                $db->prepare('INSERT INTO if_then_plans (user_id,trigger_key,plan) VALUES (?,?,?)')
                    ->execute([$uid, $plan['trigger'], $plan['plan']]);
            }
        }

        // Save life facts and window
        $db->prepare(
            'UPDATE users SET life_facts=?,window_start=?,window_end=?,stage="test",rev=rev+1 WHERE id=?'
        )->execute([json_encode($life_facts), $window_start, $window_end, $uid]);

        // Create test phase
        $today = clock_today($user);
        // If window already over for today, start tomorrow
        $w = clock_window($user, $today);
        $start_date = $today;
        if (!$w['open'] && clock_day_over($user, $today)) {
            $start_date = date('Y-m-d', strtotime($today) + 86400);
        }

        $db->prepare(
            'INSERT INTO phases (user_id, type, start_date, length_days, status)
             VALUES (?, "test", ?, 21, "active")'
        )->execute([$uid, $start_date]);
        $phase_id = (int) $db->lastInsertId();

        $db->prepare('INSERT IGNORE INTO phase_stats (phase_id,days_closed,score_sum) VALUES (?,0,0)')
            ->execute([$phase_id]);

        // Save milestones
        foreach ($milestones as $sort => $m) {
            $ck = $m['catalog_key'] ?? null;
            $cm = $ck ? ($catalog[$ck] ?? null) : null;
            $title = $m['title'] ?? ($cm['title'] ?? 'Milestone');
            $area = $m['area'] ?? ($cm['area'] ?? $areas[0]);
            $type = $m['type'] ?? ($cm['type'] ?? 'yesno');
            $target = (float) ($m['target'] ?? ($cm['target'] ?? 1));
            $unit = $m['unit'] ?? ($cm['unit'] ?? '');
            $proof_type = $m['proof_type'] ?? ($cm['proof_type'] ?? '');
            $detail_fields = $m['detail_fields'] ?? ($cm['detail_fields'] ?? []);
            $min_target = (float) ($m['min_target'] ?? ($cm['min_target'] ?? $target));
            $min_unit = $m['min_unit'] ?? ($cm['min_unit'] ?? $unit);

            /* planned_time: validate and enforce finish-before-window-close */
            $planned_time = null;
            if (!empty($m['planned_time']) && $type === 'time') {
                $pt = $m['planned_time'];
                /* accept HH:MM or HH:MM:SS (strip seconds) */
                if (!preg_match('/^\d{2}:\d{2}/', $pt)) {
                    json_err("$title must have a valid start time.");
                }
                $pt = substr($pt, 0, 5); /* HH:MM only */
                $we = $window_end;
                $ws = $window_start;
                if ($we && $ws) {
                    [$sh, $sm] = array_map('intval', explode(':', $pt));
                    [$eh, $em] = array_map('intval', explode(':', $we));
                    [$wsh, $wsm] = array_map('intval', explode(':', $ws));
                    $start_min = $sh * 60 + $sm;
                    $end_min = $eh * 60 + $em;
                    $win_start_min = $wsh * 60 + $wsm;
                    /* wrap only when window itself crosses midnight */
                    if ($end_min < $win_start_min)
                        $end_min += 1440;
                    if ($start_min + (int) $target > $end_min) {
                        json_err("$title must finish before your window closes.");
                    }
                }
                $planned_time = $pt;
            }

            $db->prepare(
                'INSERT INTO milestones (user_id,phase_id,catalog_key,title,area,type,target,unit,proof_type,detail_fields,min_target,min_unit,planned_time,is_minimum,sort,active)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,0,?,1)'
            )->execute([
                        $uid,
                        $phase_id,
                        $ck,
                        $title,
                        $area,
                        $type,
                        $target,
                        $unit,
                        $proof_type,
                        json_encode($detail_fields),
                        $min_target,
                        $min_unit,
                        $planned_time,
                        $sort,
                    ]);
        }

        $db->commit();
    } catch (Throwable $e) {
        $db->rollBack();
        throw $e;
    }

    json_out(['ok' => true, 'stage' => 'test', 'phase_id' => $phase_id ?? null]);
}

function _suggest_window(string $best_time, array $triggers): array
{
    $map = [
        'morning' => ['07:00', '10:00'],
        'afternoon' => ['15:00', '18:00'],
        'evening' => ['20:00', '23:00'],
        'night' => ['21:00', '00:00'],
    ];
    [$start, $end] = $map[$best_time] ?? ['20:00', '23:00'];
    // Move 1 hr earlier for late-night trigger
    if (in_array('late_night', $triggers, true)) {
        $start = date('H:i', strtotime($start) - 3600);
        $end = date('H:i', strtotime($end) - 3600);
    }
    return [$start, $end];
}
