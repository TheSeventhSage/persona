<?php
declare(strict_types=1);

function handle_review_decide(): void {
    $user = auth_user();
    $b    = request_body();
    $uid  = (int)$user['id'];
    $db   = db_write();

    $review_id = (int)($b['review_id'] ?? 0);
    $decision  = $b['decision'] ?? '';
    if (!in_array($decision, ['accepted', 'declined'], true)) json_err('decision must be accepted or declined.');

    $st = $db->prepare("SELECT * FROM reviews WHERE id=? AND user_id=? AND decision='none'");
    $st->execute([$review_id, $uid]);
    $review = $st->fetch();
    if (!$review) json_err('Review not found or already decided.');

    $db->prepare(
        'UPDATE reviews SET decision=?, decided_at=UTC_TIMESTAMP() WHERE id=?'
    )->execute([$decision, $review_id]);

    if ($decision === 'accepted') {
        _apply_review_proposal($db, $uid, json_decode($review['proposal'] ?? 'null', true));
    }

    $db->prepare('UPDATE users SET rev=rev+1 WHERE id=?')->execute([$uid]);
    json_out(['ok' => true, 'decision' => $decision]);
}

function handle_phase_review(): void {
    $user = auth_user();
    $b    = request_body();
    $uid  = (int)$user['id'];
    $db   = db_write();

    // Check exit rule
    $phase = $db->prepare("SELECT * FROM phases WHERE user_id=? AND status='active' AND type='main' ORDER BY id DESC LIMIT 1");
    $phase->execute([$uid]);
    $p = $phase->fetch();
    if (!$p) json_err('No active main phase.');

    $ps = $db->prepare('SELECT * FROM phase_stats WHERE phase_id=?');
    $ps->execute([$p['id']]);
    $stats = $ps->fetch();

    $avg = $stats && $stats['days_closed'] > 0
        ? (float)$stats['score_sum'] / $stats['days_closed']
        : 0.0;

    $proof = $b['proof'] ?? '';

    if ($avg < 0.7 || strlen($proof) < 10) {
        $what_remains = [];
        if ($avg < 0.7) $what_remains[] = 'Consistency must be 70%+ over the last 14 days. Currently ' . round($avg * 100) . '%.';
        if (strlen($proof) < 10) $what_remains[] = 'Describe how you met the phase goal.';
        json_out(['passed' => false, 'what_remains' => $what_remains]);
    }

    // Complete current phase and start next
    $db->prepare("UPDATE phases SET status='complete', updated_at=UTC_TIMESTAMP() WHERE id=?")->execute([$p['id']]);

    $rm_data = json_decode(file_get_contents(__DIR__ . '/../data/role_models.json'), true);
    $rm = null;
    foreach ($rm_data as $r) {
        if ($r['key'] === $user['role_model_key']) { $rm = $r; break; }
    }

    $next_stage = ($p['stage_index'] ?? 0) + 1;
    $next_phase_id = null;

    if ($rm && isset($rm['stages'][$next_stage])) {
        $ns = $rm['stages'][$next_stage];
        $today = gmdate('Y-m-d');
        $db->prepare(
            'INSERT INTO phases (user_id,type,stage_index,start_date,goal,exit_rule,status)
             VALUES (?,?,?,?,?,?,?)'
        )->execute([
            $uid, 'main', $next_stage, $today, $ns['phase_goal'],
            json_encode(['type' => 'main', 'min_score' => 0.7, 'min_days' => 14]),
            'active',
        ]);
        $next_phase_id = $db->lastInsertId();
        $db->prepare('INSERT IGNORE INTO phase_stats (phase_id,days_closed,score_sum) VALUES (?,0,0)')
           ->execute([$next_phase_id]);

        require_once __DIR__ . '/../catalog.php';
        $cat = catalog_milestones();
        foreach ($ns['habits'] as $sort => $habit) {
            $cm = $cat[$habit['catalog_key']] ?? [];
            $db->prepare(
                'INSERT INTO milestones (user_id,phase_id,catalog_key,title,area,type,target,unit,proof_type,detail_fields,min_target,min_unit,is_minimum,sort,active)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,0,?,1)'
            )->execute([
                $uid, $next_phase_id, $habit['catalog_key'],
                $cm['title'] ?? $habit['catalog_key'],
                $cm['area']  ?? '',
                $cm['type']  ?? 'yesno',
                $habit['target'] ?? ($cm['target'] ?? 1),
                $cm['unit']  ?? '',
                $cm['proof_type'] ?? '',
                json_encode($cm['detail_fields'] ?? []),
                $cm['min_target'] ?? ($cm['target'] ?? 1),
                $cm['min_unit']   ?? '',
                $sort,
            ]);
        }
    }

    $db->prepare('UPDATE users SET rev=rev+1 WHERE id=?')->execute([$uid]);
    json_out(['passed' => true, 'next_phase_id' => $next_phase_id, 'stage_index' => $next_stage]);
}

function _apply_review_proposal(PDO $db, int $uid, ?array $proposal): void {
    if (!$proposal) return;
    $kind = $proposal['kind'] ?? '';

    if ($kind === 'minimum_version') {
        $mid = (int)($proposal['milestone_id'] ?? 0);
        if ($mid) {
            $db->prepare('UPDATE milestones SET is_minimum=1 WHERE id=? AND user_id=?')
               ->execute([$mid, $uid]);
        }
    }
    if ($kind === 'target_raise') {
        $mid    = (int)($proposal['milestone_id'] ?? 0);
        $target = (float)($proposal['new_target']   ?? 0);
        if ($mid && $target > 0) {
            $db->prepare('UPDATE milestones SET target=? WHERE id=? AND user_id=?')
               ->execute([$target, $mid, $uid]);
        }
    }
}
