<?php
declare(strict_types=1);

require_once __DIR__ . '/../engine/clock.php';

function handle_focus_start(): void
{
    $user = auth_user();
    $b = request_body();
    $uid = (int) $user['id'];
    $db = db_write();

    $client_id = $b['client_id'] ?? '';
    $milestone_id = (int) ($b['milestone_id'] ?? 0);
    if (!$client_id || !$milestone_id)
        json_err('client_id and milestone_id are required.');

    $today = clock_today($user);

    /* timed slot rules, not demo */
    if (!DEMO_MODE) {
        $ms_check = $db->prepare(
            'SELECT planned_time, type FROM milestones WHERE id=? AND user_id=? AND active=1 LIMIT 1'
        );
        $ms_check->execute([$milestone_id, $uid]);
        $ms_row = $ms_check->fetch();
        if ($ms_row && $ms_row['type'] === 'time') {
            $pr = $db->prepare('SELECT planned_time FROM predictions WHERE user_id=? AND day=? AND milestone_id=? LIMIT 1');
            $pr->execute([$uid, $today, $milestone_id]);
            $pt = $pr->fetchColumn() ?: $ms_row['planned_time'];
            $now = clock_user_now($user);
            $window = clock_window($user, $today);
            if ($window['end'] && $now > $window['end']) {
                json_err("Today's window has closed. Start again tomorrow.");
            }
            if ($pt) {
                $planned = new DateTimeImmutable($today . ' ' . $pt, new DateTimeZone($user['timezone'] ?: 'UTC'));
                if ($now < $planned->modify('-15 minutes')) {
                    json_err('This session starts at ' . $planned->format('g:i A') . '. Come back 15 minutes before.');
                }
            }
        }
    }

    // Idempotency
    $dup = $db->prepare('SELECT id FROM focus_sessions WHERE user_id=? AND client_id=?');
    $dup->execute([$uid, $client_id]);
    if ($dup->fetch())
        json_out(['ok' => true, 'duplicate' => true]);

    $db->prepare(
        'INSERT INTO focus_sessions (user_id,day,milestone_id,started_at,client_id) VALUES (?,?,?,UTC_TIMESTAMP(),?)'
    )->execute([$uid, $today, $milestone_id, $client_id]);

    json_out(['ok' => true, 'session_id' => $db->lastInsertId()]);
}

function handle_focus_end(): void
{
    $user = auth_user();
    $b = request_body();
    $uid = (int) $user['id'];
    $db = db_write();

    $client_id = $b['client_id'] ?? '';
    $active_secs = (int) ($b['active_seconds'] ?? 0);
    $paused_secs = (int) ($b['paused_seconds'] ?? 0);

    if (!$client_id)
        json_err('client_id is required.');

    $st = $db->prepare('SELECT * FROM focus_sessions WHERE user_id=? AND client_id=?');
    $st->execute([$uid, $client_id]);
    $sess = $st->fetch();
    if (!$sess)
        json_err('Focus session not found.');

    $db->prepare(
        'UPDATE focus_sessions SET ended_at=UTC_TIMESTAMP(),active_seconds=?,paused_seconds=? WHERE id=?'
    )->execute([$active_secs, $paused_secs, $sess['id']]);

    $db->prepare('UPDATE users SET rev=rev+1 WHERE id=?')->execute([$uid]);
    json_out(['ok' => true, 'active_minutes' => round($active_secs / 60, 1)]);
}
