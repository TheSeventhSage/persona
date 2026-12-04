<?php
declare(strict_types=1);
// Runs every minute. Scheduler pass, then worker.

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/engine/clock.php';
require_once __DIR__ . '/push.php';

$start = microtime(true);

// Scheduler pass: users with next_event_at <= now
$db  = db_write();
$st  = $db->prepare(
    "SELECT u.* FROM users u
     WHERE (u.next_event_at IS NULL OR u.next_event_at <= UTC_TIMESTAMP())
       AND u.stage NOT IN ('pledge','intake')
     ORDER BY u.next_event_at
     LIMIT 500"
);
$st->execute();
$users = $st->fetchAll();

foreach ($users as $user) {
    try {
        _cron_process_user($db, $user);
    } catch (Throwable $e) {
        error_log('[CRON] user ' . $user['id'] . ': ' . $e->getMessage());
    }
}

// Worker for remaining time
$elapsed = (int)((microtime(true) - $start) * 1000);
$remaining = max(5, 50 - (int)($elapsed / 1000));
require_once __DIR__ . '/worker.php';
worker_run($remaining);

function _cron_process_user(PDO $db, array $user): void {
    $uid   = (int)$user['id'];
    $today = clock_today($user);
    $window = clock_window($user, $today);
    $now    = clock_user_now($user)->getTimestamp();
    $today_ts = strtotime($today);

    // Window open: send open reminder if items unlogged
    if ($window['open']) {
        $unlogged = _count_unlogged($db, $uid, $today);
        if ($unlogged > 0) {
            _queue_push($db, $uid, 'window_open',
                "Check-in window is open",
                "You have $unlogged item(s) to log before " . ($window['end']?->format('g:i A') ?? 'close') . ".");
        }
    }

    // Rescue: 30 min before window end
    if ($window['end']) {
        $rescue_time = $window['end']->getTimestamp() - 1800;
        if ($now >= $rescue_time && $now < $window['end']->getTimestamp()) {
            $unlogged = _count_unlogged($db, $uid, $today);
            if ($unlogged > 0) {
                _queue_push($db, $uid, 'rescue',
                    "30 minutes left",
                    "Still $unlogged item(s) unlogged. Log what you did, even partially.");
            }
        }
    }

    // Slip check: check consecutive misses
    $days = $db->prepare('SELECT verdict FROM days WHERE user_id=? ORDER BY day DESC LIMIT 7');
    $days->execute([$uid]);
    $rows = $days->fetchAll();
    $misses = 0;
    foreach ($rows as $d) {
        if ($d['verdict'] === 'missed') $misses++;
        else break;
    }

    if ($misses >= 2) {
        $check = $db->prepare('SELECT 1 FROM notifications_sent WHERE user_id=? AND day=? AND kind=?');
        $check->execute([$uid, $today, 'two_miss']);
        if (!$check->fetch()) {
            _queue_job($db, 'slip_check', ['user_id' => $uid, 'misses' => $misses]);
        }
    }

    // Trigger nudge: weekday with 2+ past bad days on same weekday
    _check_trigger_nudge($db, $uid, $user, $today);

    // Stall check for rejuvenation (main plan only)
    if ($user['stage'] === 'main' && $misses >= 7) {
        $check = $db->prepare("SELECT 1 FROM proposals WHERE user_id=? AND kind='rejuvenation' AND status='open'");
        $check->execute([$uid]);
        if (!$check->fetch()) {
            _queue_job($db, 'rejuvenation_offer', ['user_id' => $uid]);
        }
    }

    // Advance next_event_at
    $next = gmdate('Y-m-d H:i:s', $now + 3600);
    $db->prepare('UPDATE users SET next_event_at=? WHERE id=?')->execute([$next, $uid]);
}

function _check_trigger_nudge(PDO $db, int $uid, array $user, string $today): void {
    $dow = date('N', strtotime($today)); // 1=Mon
    $bad = $db->prepare(
        'SELECT COUNT(*) FROM days WHERE user_id=? AND DAYOFWEEK(day)=DAYOFWEEK(?) AND verdict IN ("missed","weak")'
    );
    $bad->execute([$uid, $today]);
    if ((int)$bad->fetchColumn() >= 2) {
        $check = $db->prepare('SELECT 1 FROM notifications_sent WHERE user_id=? AND day=? AND kind=?');
        $check->execute([$uid, $today, 'trigger_nudge']);
        if (!$check->fetch()) {
            _queue_push($db, $uid, 'trigger_nudge',
                'Heads up for today',
                'This day of the week has been tough before. Consider your minimum version if things get busy.');
        }
    }
}

function _count_unlogged(PDO $db, int $uid, string $today): int {
    $phase = $db->prepare("SELECT id FROM phases WHERE user_id=? AND status='active' ORDER BY id DESC LIMIT 1");
    $phase->execute([$uid]);
    $p = $phase->fetch();
    if (!$p) return 0;
    $ms = $db->prepare('SELECT COUNT(*) FROM milestones WHERE phase_id=? AND active=1');
    $ms->execute([$p['id']]);
    $total = (int)$ms->fetchColumn();
    $logged = $db->prepare('SELECT COUNT(DISTINCT item_key) FROM entries WHERE user_id=? AND day=?');
    $logged->execute([$uid, $today]);
    return max(0, $total - (int)$logged->fetchColumn());
}

function _queue_push(PDO $db, int $uid, string $kind, string $title, string $body): void {
    // Max 3 agent notifications per day
    $today = gmdate('Y-m-d');
    $count = $db->prepare("SELECT COUNT(*) FROM notifications_sent WHERE user_id=? AND day=?");
    $count->execute([$uid, $today]);
    if ((int)$count->fetchColumn() >= 3) return;

    _queue_job($db, 'push', ['user_id' => $uid, 'title' => $title, 'body' => $body, 'kind' => $kind]);
}

function _queue_job(PDO $db, string $type, array $payload): void {
    $db->prepare('INSERT INTO jobs (type,payload,run_at) VALUES (?,?,UTC_TIMESTAMP())')
       ->execute([$type, json_encode($payload)]);
}
