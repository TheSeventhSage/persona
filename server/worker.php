<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/push.php';
require_once __DIR__ . '/agent/proposals.php';

// Claim and run jobs. Called from cron.php.
function worker_run(int $max_seconds = 50): void {
    $start = time();
    $db    = db_write();

    while (time() - $start < $max_seconds) {
        // Claim one job
        $db->beginTransaction();
        $st = $db->prepare(
            'SELECT * FROM jobs
             WHERE run_at <= UTC_TIMESTAMP() AND (locked_until IS NULL OR locked_until < UTC_TIMESTAMP())
               AND attempts < 5
             ORDER BY run_at LIMIT 1 FOR UPDATE SKIP LOCKED'
        );
        $st->execute();
        $job = $st->fetch();
        if (!$job) { $db->rollBack(); break; }

        $until = gmdate('Y-m-d H:i:s', time() + 60);
        $db->prepare('UPDATE jobs SET locked_until=?, attempts=attempts+1 WHERE id=?')
           ->execute([$until, $job['id']]);
        $db->commit();

        try {
            _run_job($db, $job);
            $db->prepare('DELETE FROM jobs WHERE id=?')->execute([$job['id']]);
        } catch (Throwable $e) {
            $backoff = min(3600, 60 * (2 ** $job['attempts']));
            $retry   = gmdate('Y-m-d H:i:s', time() + $backoff);
            $db->prepare('UPDATE jobs SET locked_until=NULL, run_at=?, last_error=? WHERE id=?')
               ->execute([$retry, $e->getMessage(), $job['id']]);
        }

        usleep(50000); // 50ms
    }
}

function _run_job(PDO $db, array $job): void {
    $payload = json_decode($job['payload'], true) ?? [];
    match($job['type']) {
        'push'              => _job_push($db, $payload),
        'slip_check'        => _job_slip_check($db, $payload),
        'rejuvenation_offer' => _job_rejuvenation_offer($db, $payload),
        default             => null,
    };
}

function _job_push(PDO $db, array $p): void {
    $uid   = (int)($p['user_id'] ?? 0);
    $title = $p['title'] ?? 'PERSONA';
    $body  = $p['body']  ?? '';
    $kind  = $p['kind']  ?? 'generic';
    $today = gmdate('Y-m-d');

    // Once-per-day per kind
    $check = $db->prepare('SELECT 1 FROM notifications_sent WHERE user_id=? AND day=? AND kind=?');
    $check->execute([$uid, $today, $kind]);
    if ($check->fetch()) return;

    push_send_to_user($uid, $title, $body);
    $db->prepare('INSERT IGNORE INTO notifications_sent (user_id,day,kind) VALUES (?,?,?)')
       ->execute([$uid, $today, $kind]);
}

function _job_slip_check(PDO $db, array $p): void {
    $uid     = (int)($p['user_id'] ?? 0);
    $misses  = (int)($p['misses']  ?? 0);

    if ($misses === 2) {
        push_send_to_user($uid, 'Two days in a row', 'What got in the way? Open PERSONA to tell me.', ['url' => '/chat']);
        $db->prepare(
            'INSERT IGNORE INTO notifications_sent (user_id,day,kind) VALUES (?,?,?)'
        )->execute([$uid, gmdate('Y-m-d'), 'two_miss']);
    }
    if ($misses >= 3) {
        // Queue rejuvenation check
        $db->prepare('INSERT INTO jobs (type,payload,run_at) VALUES (?,?,UTC_TIMESTAMP())')
           ->execute(['rejuvenation_offer', json_encode(['user_id' => $uid]), ]);
    }
}

function _job_rejuvenation_offer(PDO $db, array $p): void {
    $uid = (int)($p['user_id'] ?? 0);
    $today = gmdate('Y-m-d');

    // Check if already has open rejuvenation proposal
    $check = $db->prepare("SELECT id FROM proposals WHERE user_id=? AND kind='rejuvenation' AND status='open'");
    $check->execute([$uid]);
    if ($check->fetch()) return;

    require_once __DIR__ . '/agent/proposals.php';
    proposal_store($db, $uid, [
        'kind'    => 'rejuvenation',
        'details' => [],
        'reason'  => 'You have been stalling for 7+ days. This optional 7-day program resets your momentum.',
    ], 'system');

    push_send_to_user($uid, 'Time for a reset?', 'A 7-day recovery program can get you back on track. Tap to see it.', ['url' => '/proposals']);
    $db->prepare('INSERT IGNORE INTO notifications_sent (user_id,day,kind) VALUES (?,?,?)')
       ->execute([$uid, $today, 'rejuvenation_offer']);
}

if (PHP_SAPI === 'cli') {
    worker_run(50);
}
