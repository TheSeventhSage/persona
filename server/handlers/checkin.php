<?php
declare(strict_types=1);

require_once __DIR__ . '/../engine/clock.php';
require_once __DIR__ . '/../engine/levels.php';
require_once __DIR__ . '/../engine/proof.php';
require_once __DIR__ . '/../engine/trust.php';

function handle_checkin(): void
{
    $user = auth_user();
    $b = request_body();
    $db = db_write();
    $uid = (int) $user['id'];

    $client_id = $b['client_id'] ?? '';
    $milestone_id = (int) ($b['milestone_id'] ?? 0);
    $proof_data = $b['proof'] ?? [];
    $client_at_raw = $b['client_at'] ?? null;
    $synced_late = false;

    if (!$client_id)
        json_err('client_id is required.');
    if (!$milestone_id)
        json_err('milestone_id is required.');

    // Idempotency: return existing if same client_id
    $dup = $db->prepare('SELECT * FROM entries WHERE user_id=? AND client_id=?');
    $dup->execute([$uid, $client_id]);
    if ($existing = $dup->fetch()) {
        json_out(['ok' => true, 'entry' => $existing, 'duplicate' => true]);
    }

    // Load milestone
    $ms = $db->prepare(
        'SELECT m.*, p.start_date, p.type as phase_type FROM milestones m
         JOIN phases p ON p.id=m.phase_id
         WHERE m.id=? AND m.user_id=? AND m.active=1 LIMIT 1'
    );
    $ms->execute([$milestone_id, $uid]);
    $milestone = $ms->fetch();
    if (!$milestone)
        json_err('Milestone not found.');
    $milestone['detail_fields'] = json_decode($milestone['detail_fields'] ?? '[]', true) ?: [];

    // Determine day
    $today = clock_today($user);
    $window = clock_window($user, $today);

    // Handle offline check-in
    $is_offline = (bool) ($b['offline'] ?? false);
    $entry_day = $today;
    if ($is_offline && $client_at_raw) {
        $client_ts = strtotime($client_at_raw);
        // Find the day this falls in
        $entry_day = date('Y-m-d', $client_ts);
        $entry_window = clock_window($user, $entry_day);
        $arrived_within_12h = (time() - $client_ts) <= 43200;
        $in_window = $entry_window['start'] &&
            $client_ts >= $entry_window['start']->getTimestamp() &&
            $client_ts <= $entry_window['end']->getTimestamp();
        if (!$in_window || !$arrived_within_12h) {
            json_err('Offline check-in is outside the window or arrived too late.');
        }
        $synced_late = true;
    } elseif (!WINDOW_ALWAYS_OPEN) {
        if (!$window['open']) {
            $msg = $window['start']
                ? 'Check-in opens at ' . $window['start']->format('g:i A') . '.'
                : 'Set your check-in window first.';
            json_err($msg);
        }
    }

    // During test: no minimum-version offers
    // Amount: for type=time, prefer server's finished focus session
    $amount_raw = $b['amount'] ?? null;
    $amount = is_numeric($amount_raw) ? (float) $amount_raw : 0.0;
    if (isset($proof_data['active_seconds'])) {
        $amount = round((float) $proof_data['active_seconds'] / 60, 1);
    }
    /* server session total wins */
    $focus_row = null;
    if ($milestone['type'] === 'time') {
        $fs = $db->prepare(
            'SELECT SUM(active_seconds) AS total, MAX(ended_at) AS ended_at FROM focus_sessions
             WHERE user_id=? AND milestone_id=? AND day=? AND ended_at IS NOT NULL'
        );
        $fs->execute([$uid, $milestone_id, $entry_day]);
        $fs_row = $fs->fetch();
        if ($fs_row && $fs_row['total'] > 0) {
            $amount = round((float) $fs_row['total'] / 60, 1);
            $focus_row = $fs_row;
        }
    }

    // Load past entries for this milestone (proof history check)
    $past = $db->prepare(
        'SELECT proof, level FROM entries WHERE user_id=? AND item_key=? ORDER BY day DESC LIMIT 10'
    );
    $past->execute([$uid, 'm:' . $milestone_id]);
    $past_entries = $past->fetchAll();

    // Level
    $lvl_result = level_compute($milestone, $amount);

    // Proof quality
    $proof_quality_str = proof_check($milestone, $proof_data, $past_entries);
    $quality_key = match ($proof_quality_str) {
        'specific' => 'self_reported', 'vague' => 'vague', 'contradicted' => 'contradicted', default => 'vague',
    };

    // Multiply score
    $mult = proof_quality_to_score_multiplier($proof_quality_str);
    $score = round($lvl_result['score'] * $mult, 4);

    // Trust
    $trust_mark_val = trust_mark(['proof_quality' => $proof_quality_str === 'specific' ? 'specific' : 'flagged'], $focus_row);

    $proof_quality_enum = match ($proof_quality_str) {
        'specific' => 'self_reported', default => 'flagged',
    };
    if ($proof_quality_str === 'contradicted')
        $proof_quality_enum = 'flagged';

    $db->prepare(
        'INSERT INTO entries (user_id,day,item_key,amount,level,score,proof,proof_quality,trust,auto,synced_late,logged_at,client_at,client_id)
         VALUES (?,?,?,?,?,?,?,?,?,0,?,UTC_TIMESTAMP(),?,?)'
    )->execute([
                $uid,
                $entry_day,
                'm:' . $milestone_id,
                json_encode(['value' => $amount]),
                $lvl_result['level'],
                $score,
                json_encode($proof_data),
                $proof_quality_enum,
                $trust_mark_val,
                $synced_late ? 1 : 0,
                $client_at_raw ?? gmdate('Y-m-d H:i:s'),
                $client_id,
            ]);

    $db->prepare('UPDATE users SET rev=rev+1 WHERE id=?')->execute([$uid]);

    json_out([
        'ok' => true,
        'level' => $lvl_result['level'],
        'score' => $score,
        'proof_quality' => $proof_quality_str,
        'trust' => $trust_mark_val,
        'synced_late' => $synced_late,
    ]);
}

function handle_excuse(): void
{
    $user = auth_user();
    $b = request_body();
    $uid = (int) $user['id'];

    $day = $b['day'] ?? clock_today($user);
    $item_key = $b['item_key'] ?? '';
    $trigger = $b['trigger_key'] ?? 'other';

    if (!$item_key)
        json_err('item_key is required.');

    db_write()->prepare(
        'INSERT INTO excuses (user_id,day,item_key,trigger_key) VALUES (?,?,?,?)
         ON DUPLICATE KEY UPDATE trigger_key=VALUES(trigger_key)'
    )->execute([$uid, $day, $item_key, $trigger]);

    db_write()->prepare('UPDATE users SET rev=rev+1 WHERE id=?')->execute([$uid]);
    json_out(['ok' => true]);
}

function handle_close_day(): void
{
    $user = auth_user();
    $b = request_body();
    $uid = (int) $user['id'];

    require_once __DIR__ . '/../engine/days.php';
    require_once __DIR__ . '/../engine/settle.php';

    $today = clock_today($user);
    $db = db_write();

    $phase = $db->prepare("SELECT * FROM phases WHERE user_id=? AND status='active' ORDER BY id DESC LIMIT 1");
    $phase->execute([$uid]);
    $p = $phase->fetch();
    if (!$p)
        json_err('No active phase.');

    $milestones = $db->prepare('SELECT * FROM milestones WHERE phase_id=? AND active=1 ORDER BY sort');
    $milestones->execute([$p['id']]);
    $ms = $milestones->fetchAll();

    // Count unlogged
    $logged_keys = [];
    $entries = $db->prepare('SELECT item_key FROM entries WHERE user_id=? AND day=?');
    $entries->execute([$uid, $today]);
    foreach ($entries->fetchAll() as $e)
        $logged_keys[] = $e['item_key'];

    $unlogged = 0;
    foreach ($ms as $m) {
        if (!in_array('m:' . $m['id'], $logged_keys, true))
            $unlogged++;
    }

    if ($unlogged > 0 && !($b['confirm'] ?? false)) {
        json_out([
            'needs_confirm' => true,
            'unlogged' => $unlogged,
            'message' => "$unlogged item(s) not logged. Send confirm:true to close anyway."
        ]);
    }

    $db->beginTransaction();
    $day_row = days_close($user, $today, (int) $p['id'], $ms);
    $db->prepare('UPDATE users SET settled_through=?,rev=rev+1 WHERE id=?')->execute([$today, $uid]);
    $db->commit();

    json_out(['ok' => true, 'day' => $day_row]);
}
