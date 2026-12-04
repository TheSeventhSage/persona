<?php
declare(strict_types=1);

require_once __DIR__ . '/../engine/clock.php';

function handle_focus_start(): void {
    $user = auth_user();
    $b    = request_body();
    $uid  = (int)$user['id'];
    $db   = db_write();

    $client_id   = $b['client_id']   ?? '';
    $milestone_id = (int)($b['milestone_id'] ?? 0);
    if (!$client_id || !$milestone_id) json_err('client_id and milestone_id are required.');

    $today = clock_today($user);

    // Idempotency
    $dup = $db->prepare('SELECT id FROM focus_sessions WHERE user_id=? AND client_id=?');
    $dup->execute([$uid, $client_id]);
    if ($dup->fetch()) json_out(['ok' => true, 'duplicate' => true]);

    $db->prepare(
        'INSERT INTO focus_sessions (user_id,day,milestone_id,started_at,client_id) VALUES (?,?,?,UTC_TIMESTAMP(),?)'
    )->execute([$uid, $today, $milestone_id, $client_id]);

    json_out(['ok' => true, 'session_id' => $db->lastInsertId()]);
}

function handle_focus_end(): void {
    $user = auth_user();
    $b    = request_body();
    $uid  = (int)$user['id'];
    $db   = db_write();

    $client_id     = $b['client_id']     ?? '';
    $active_secs   = (int)($b['active_seconds']  ?? 0);
    $paused_secs   = (int)($b['paused_seconds']  ?? 0);

    if (!$client_id) json_err('client_id is required.');

    $st = $db->prepare('SELECT * FROM focus_sessions WHERE user_id=? AND client_id=?');
    $st->execute([$uid, $client_id]);
    $sess = $st->fetch();
    if (!$sess) json_err('Focus session not found.');

    $db->prepare(
        'UPDATE focus_sessions SET ended_at=UTC_TIMESTAMP(),active_seconds=?,paused_seconds=? WHERE id=?'
    )->execute([$active_secs, $paused_secs, $sess['id']]);

    $db->prepare('UPDATE users SET rev=rev+1 WHERE id=?')->execute([$uid]);
    json_out(['ok' => true, 'active_minutes' => round($active_secs / 60, 1)]);
}
