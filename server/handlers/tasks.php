<?php
declare(strict_types=1);

require_once __DIR__ . '/../engine/clock.php';

function handle_task_add(): void {
    $user = auth_user();
    if ($user['stage'] !== 'main') json_err('Extra tasks are only available in the main plan.');
    $b   = request_body();
    $uid = (int)$user['id'];
    $db  = db_write();

    $title = trim($b['title'] ?? '');
    $area  = $b['area'] ?? null;
    $day   = $b['day']  ?? clock_today($user);

    if (!$title) json_err('Task title is required.');

    // Limit 5 per day
    $count = $db->prepare('SELECT COUNT(*) FROM tasks WHERE user_id=? AND day=?');
    $count->execute([$uid, $day]);
    if ((int)$count->fetchColumn() >= 5) json_err('Maximum 5 extra tasks per day.');

    // Outside focus check
    $intake = $db->prepare('SELECT areas FROM intake WHERE user_id=?');
    $intake->execute([$uid]);
    $ir = $intake->fetch();
    $user_areas    = $ir ? (json_decode($ir['areas'], true) ?? []) : [];
    $outside_focus = $area && !in_array($area, $user_areas, true);

    $db->prepare(
        'INSERT INTO tasks (user_id,day,title,area,outside_focus) VALUES (?,?,?,?,?)'
    )->execute([$uid, $day, $title, $area, $outside_focus ? 1 : 0]);

    $msg = $outside_focus ? "Added. This area is outside your two focus areas." : null;
    $db->prepare('UPDATE users SET rev=rev+1 WHERE id=?')->execute([$uid]);
    json_out(['ok' => true, 'outside_focus' => $outside_focus, 'message' => $msg, 'task_id' => $db->lastInsertId()]);
}

function handle_task_remove(): void {
    $user = auth_user();
    $b    = request_body();
    $uid  = (int)$user['id'];
    $db   = db_write();

    $task_id = (int)($b['task_id'] ?? 0);
    if (!$task_id) json_err('task_id is required.');

    $st = $db->prepare('SELECT id FROM tasks WHERE id=? AND user_id=?');
    $st->execute([$task_id, $uid]);
    if (!$st->fetch()) json_err('Task not found.');

    $db->prepare('DELETE FROM tasks WHERE id=? AND user_id=?')->execute([$task_id, $uid]);
    $db->prepare('UPDATE users SET rev=rev+1 WHERE id=?')->execute([$uid]);
    json_out(['ok' => true]);
}
