<?php
declare(strict_types=1);

// Pure time helpers. No DB calls.

function clock_now_utc(): DateTimeImmutable {
    return new DateTimeImmutable('now', new DateTimeZone('UTC'));
}

function clock_user_now(array $user): DateTimeImmutable {
    $tz = new DateTimeZone($user['timezone'] ?: 'UTC');
    $utc = clock_now_utc();
    if (DAY_OFFSET !== 0) {
        $utc = $utc->modify((DAY_OFFSET > 0 ? '+' : '') . DAY_OFFSET . ' days');
    }
    return $utc->setTimezone($tz);
}

function clock_today(array $user): string {
    return clock_user_now($user)->format('Y-m-d');
}

// Returns ['open' => bool, 'start' => DateTime, 'end' => DateTime, 'closes_in' => int seconds]
function clock_window(array $user, string $day): array {
    if (WINDOW_ALWAYS_OPEN) {
        $tz = new DateTimeZone($user['timezone'] ?: 'UTC');
        $start = new DateTimeImmutable($day . ' 00:00:00', $tz);
        $end   = new DateTimeImmutable($day . ' 23:59:59', $tz);
        $now   = clock_user_now($user);
        return ['open' => true, 'start' => $start, 'end' => $end,
                'closes_in' => max(0, $end->getTimestamp() - $now->getTimestamp())];
    }
    $ws = $user['window_start'];
    $we = $user['window_end'];
    if (!$ws || !$we) return ['open' => false, 'start' => null, 'end' => null, 'closes_in' => 0];
    $tz    = new DateTimeZone($user['timezone'] ?: 'UTC');
    $start = new DateTimeImmutable($day . ' ' . $ws, $tz);
    $end   = new DateTimeImmutable($day . ' ' . $we, $tz);
    // If end < start, end is next day
    if ($end < $start) $end = $end->modify('+1 day');
    $now   = clock_user_now($user);
    $open  = $now >= $start && $now <= $end;
    return [
        'open'       => $open,
        'start'      => $start,
        'end'        => $end,
        'closes_in'  => max(0, $end->getTimestamp() - $now->getTimestamp()),
    ];
}

function clock_day_over(array $user, string $day): bool {
    if (WINDOW_ALWAYS_OPEN) return false;
    $w = clock_window($user, $day);
    if (!$w['end']) return false;
    $now = clock_user_now($user);
    return $now > $w['end'];
}
