<?php
declare(strict_types=1);

require_once __DIR__ . '/clock.php';

// Compute users.next_event_at: earliest of planned-time reminders, window open, rescue, window close.
function schedule_next_event(array $user, array $milestones, array $predictions, string $today): ?string {
    $tz     = new DateTimeZone($user['timezone'] ?: 'UTC');
    $window = clock_window($user, $today);
    $times  = [];

    if ($window['start']) $times[] = $window['start']->getTimestamp();
    if ($window['end'])   $times[] = $window['end']->getTimestamp() - 1800; // rescue 30 min before

    foreach ($predictions as $p) {
        if ($p['planned_time'] && $p['day'] === $today) {
            $t = new DateTimeImmutable($today . ' ' . $p['planned_time'], $tz);
            $times[] = $t->getTimestamp();
        }
    }

    if (!$times) return null;
    $next = min($times);
    return gmdate('Y-m-d H:i:s', $next);
}
