<?php
declare(strict_types=1);

require_once __DIR__ . '/../bootstrap.php';
require_once __DIR__ . '/clock.php';
require_once __DIR__ . '/days.php';
require_once __DIR__ . '/assessment.php';
require_once __DIR__ . '/foundation.php';

// Close all unclosed days from settled_through to yesterday.
// Called at the top of every request for authenticated users.
function settle(array &$user): void {
    $today = clock_today($user);
    $from  = $user['settled_through']
        ? date('Y-m-d', strtotime($user['settled_through']) + 86400)
        : null;

    // Get active phase
    $db = db_write();
    $phase = _settle_active_phase($db, (int)$user['id']);
    if (!$phase) return;

    if (!$from) {
        $from = $phase['start_date'];
    }

    // Yesterday in user timezone
    $yesterday = date('Y-m-d', strtotime($today) - 86400);

    if ($from > $yesterday) return;

    $milestones = _settle_milestones($db, (int)$phase['id']);
    if (!$milestones) return;

    $db->beginTransaction();
    try {
        $cur = $from;
        while ($cur <= $yesterday) {
            // Skip if already closed
            $check = $db->prepare('SELECT verdict FROM days WHERE user_id=? AND day=?');
            $check->execute([$user['id'], $cur]);
            if (!$check->fetch()) {
                days_close($user, $cur, (int)$phase['id'], $milestones);
            }
            $cur = date('Y-m-d', strtotime($cur) + 86400);
        }

        // Check if test phase is complete
        if ($phase['type'] === 'test' && $phase['length_days']) {
            $phase_end = date('Y-m-d', strtotime($phase['start_date']) + ($phase['length_days'] - 1) * 86400);
            if ($yesterday >= $phase_end && $user['stage'] === 'test') {
                _settle_complete_test($db, $user, $phase);
            }
        }

        // Foundation exit check
        if ($phase['type'] === 'foundation' && $user['stage'] === 'foundation') {
            foundation_check_exit($db, $user, $phase);
        }

        $db->prepare('UPDATE users SET settled_through=?, rev=rev+1 WHERE id=?')
           ->execute([$yesterday, $user['id']]);
        $user['settled_through'] = $yesterday;
        $user['rev']++;

        $db->commit();
    } catch (Throwable $e) {
        $db->rollBack();
        throw $e;
    }
}

function _settle_active_phase(PDO $db, int $uid): ?array {
    $st = $db->prepare("SELECT * FROM phases WHERE user_id=? AND status='active' ORDER BY id DESC LIMIT 1");
    $st->execute([$uid]);
    return $st->fetch() ?: null;
}

function _settle_milestones(PDO $db, int $phase_id): array {
    $st = $db->prepare('SELECT * FROM milestones WHERE phase_id=? AND active=1 ORDER BY sort');
    $st->execute([$phase_id]);
    return $st->fetchAll();
}

function _settle_complete_test(PDO $db, array &$user, array $phase): void {
    // Build assessment
    assessment_build($db, $user, $phase);
    $db->prepare("UPDATE users SET stage='assessment', rev=rev+1 WHERE id=?")->execute([$user['id']]);
    $user['stage'] = 'assessment';
}
