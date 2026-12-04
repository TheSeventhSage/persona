<?php
declare(strict_types=1);

require_once __DIR__ . '/../engine/clock.php';

function handle_intention(): void
{
    $user = auth_user();
    $b = request_body();
    $uid = (int) $user['id'];
    $db = db_write();

    $today = clock_today($user);
    $window = clock_window($user, $today);

    /* lock predictions once window opens, unless window_always_open (demo) */
    if ($window['open'] && !WINDOW_ALWAYS_OPEN) {
        json_err('Predictions are locked once the window opens.');
    }

    $predictions = $b['predictions'] ?? [];
    if (!$predictions)
        json_err('predictions is required.');

    foreach ($predictions as $p) {
        $mid = (int) ($p['milestone_id'] ?? 0);
        $prediction = $p['prediction'] ?? 'maybe';
        $planned = $p['planned_time'] ?? null;

        if (!in_array($prediction, ['yes', 'maybe', 'no'], true))
            $prediction = 'maybe';

        $db->prepare(
            'INSERT INTO predictions (user_id, day, milestone_id, prediction, planned_time)
             VALUES (?,?,?,?,?)
             ON DUPLICATE KEY UPDATE prediction=VALUES(prediction), planned_time=VALUES(planned_time)'
        )->execute([$uid, $today, $mid, $prediction, $planned]);
    }

    $db->prepare('UPDATE users SET rev=rev+1 WHERE id=?')->execute([$uid]);
    json_out(['ok' => true]);
}
