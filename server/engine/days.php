<?php
declare(strict_types=1);

require_once __DIR__ . '/../bootstrap.php';
require_once __DIR__ . '/levels.php';
require_once __DIR__ . '/trust.php';

// Close a single day: fill missed entries, compute verdict, update phase_stats.
// Returns the day row. Must be called inside a transaction.
function days_close(array $user, string $day, int $phase_id, array $milestones): array {
    $db    = db_write();
    $uid   = $user['id'];

    // Load existing entries for this day
    $st = $db->prepare('SELECT * FROM entries WHERE user_id=? AND day=?');
    $st->execute([$uid, $day]);
    $existing = [];
    foreach ($st->fetchAll() as $e) {
        $key = $e['item_key'];
        $existing[$key] = $e;
    }

    $scores = [];
    $trust_v = $trust_s = $trust_f = 0;
    $all_done = true;
    $any_stretch = false;
    $any_proof_specific = true;

    foreach ($milestones as $m) {
        if (!$m['active']) continue;
        $key = 'm:' . $m['id'];
        if (isset($existing[$key])) {
            $e = $existing[$key];
        } else {
            // Auto-close as missed
            $client_id = 'auto-' . $uid . '-' . $day . '-' . $m['id'];
            $exists_check = $db->prepare('SELECT id FROM entries WHERE user_id=? AND client_id=?');
            $exists_check->execute([$uid, $client_id]);
            if (!$exists_check->fetch()) {
                $db->prepare(
                    'INSERT INTO entries (user_id,day,item_key,amount,level,score,proof,proof_quality,trust,auto,client_id,logged_at)
                     VALUES (?,?,?,?,?,?,?,?,?,1,?,UTC_TIMESTAMP())'
                )->execute([$uid, $day, $key, '{}', 'missed', 0, '{}', 'flagged', 'flagged', $client_id]);
            }
            $e = ['level' => 'missed', 'score' => 0.0, 'trust' => 'flagged', 'proof_quality' => 'flagged', 'auto' => 1];
        }

        $score = (float)($e['score'] ?? 0.0);
        $scores[] = $score;
        $trust = $e['trust'] ?? 'flagged';
        if ($trust === 'verified')     $trust_v++;
        elseif ($trust === 'self_reported') $trust_s++;
        else                           $trust_f++;

        if ($e['level'] === 'did_more') $any_stretch = true;
        if (!in_array($e['level'] ?? 'missed', ['done', 'did_more'], true)) $all_done = false;
        if (($e['proof_quality'] ?? 'flagged') !== 'specific') $any_proof_specific = false;
    }

    if (!$scores) {
        $verdict = 'missed';
        $avg     = 0.0;
    } else {
        $avg = array_sum($scores) / count($scores);
        $verdict = _day_verdict($avg, $all_done, $any_stretch, $any_proof_specific, $scores);
    }

    $total = max(1, $trust_v + $trust_s + $trust_f);
    $row = [
        'user_id'        => $uid,
        'day'            => $day,
        'verdict'        => $verdict,
        'score'          => round($avg, 4),
        'trust_verified' => round($trust_v / $total, 4),
        'trust_self'     => round($trust_s / $total, 4),
        'trust_flagged'  => round($trust_f / $total, 4),
        'auto'           => 0,
        'closed_at'      => gmdate('Y-m-d H:i:s'),
    ];

    $db->prepare(
        'INSERT INTO days (user_id,day,verdict,score,trust_verified,trust_self,trust_flagged,auto,closed_at)
         VALUES (?,?,?,?,?,?,?,?,?)
         ON DUPLICATE KEY UPDATE verdict=VALUES(verdict),score=VALUES(score),
           trust_verified=VALUES(trust_verified),trust_self=VALUES(trust_self),
           trust_flagged=VALUES(trust_flagged),auto=VALUES(auto),closed_at=VALUES(closed_at)'
    )->execute(array_values($row));

    // Update phase_stats
    _phase_stats_update($db, $phase_id, $uid, $day, $row, $milestones, $existing);

    return $row;
}

function _day_verdict(float $avg, bool $all_done, bool $stretch, bool $all_specific, array $scores): string {
    if ($avg <= 0)     return 'missed';
    if ($avg < 0.45)   return 'weak';
    if (!$all_done)    return 'partial';
    if ($stretch && $all_specific) return 'exceeded';
    return 'complete';
}

function _phase_stats_update(PDO $db, int $phase_id, int $uid, string $day, array $day_row, array $milestones, array $existing): void {
    $st = $db->prepare('SELECT * FROM phase_stats WHERE phase_id=?');
    $st->execute([$phase_id]);
    $ps = $st->fetch();
    $per = $ps ? (json_decode($ps['per_milestone'] ?? '{}', true) ?? []) : [];
    $trust = $ps ? (json_decode($ps['trust_counts'] ?? '{}', true) ?? []) : [];
    $excuses = $ps ? (json_decode($ps['excuse_counts'] ?? '{}', true) ?? []) : [];

    foreach ($milestones as $m) {
        if (!$m['active']) continue;
        $key = 'm:' . $m['id'];
        $e   = $existing[$key] ?? null;
        $mid = (string)$m['id'];
        if (!isset($per[$mid])) $per[$mid] = ['score_sum' => 0, 'days' => 0];
        $per[$mid]['score_sum'] += (float)($e['score'] ?? 0.0);
        $per[$mid]['days']++;
    }

    $trust_v = (int)($trust['verified'] ?? 0) + (int)round($day_row['trust_verified'] > 0 ? 1 : 0);
    $trust_s = (int)($trust['self_reported'] ?? 0);
    $trust_f = (int)($trust['flagged'] ?? 0);
    if ($day_row['trust_verified'] > 0) $trust['verified'] = ($trust['verified'] ?? 0) + 1;
    if ($day_row['trust_self'] > 0)     $trust['self_reported'] = ($trust['self_reported'] ?? 0) + 1;
    if ($day_row['trust_flagged'] > 0)  $trust['flagged'] = ($trust['flagged'] ?? 0) + 1;

    // Predictions for this day
    $preds = $db->prepare(
        'SELECT p.milestone_id, p.prediction, e.level FROM predictions p
         LEFT JOIN entries e ON e.user_id=p.user_id AND e.day=p.day AND e.item_key=CONCAT("m:",p.milestone_id)
         WHERE p.user_id=? AND p.day=?'
    );
    $preds->execute([$uid, $day]);
    $yes = $yes_kept = 0;
    foreach ($preds->fetchAll() as $pr) {
        if ($pr['prediction'] === 'yes') {
            $yes++;
            if (in_array($pr['level'] ?? 'missed', ['done', 'did_more'], true)) $yes_kept++;
        }
    }

    $days_closed = (int)($ps['days_closed'] ?? 0) + 1;
    $score_sum   = (float)($ps['score_sum']   ?? 0) + $day_row['score'];
    $py          = (int)($ps['predictions_yes']      ?? 0) + $yes;
    $pyk         = (int)($ps['predictions_yes_kept'] ?? 0) + $yes_kept;

    $db->prepare(
        'INSERT INTO phase_stats (phase_id,days_closed,score_sum,per_milestone,trust_counts,excuse_counts,predictions_yes,predictions_yes_kept)
         VALUES (?,?,?,?,?,?,?,?)
         ON DUPLICATE KEY UPDATE days_closed=VALUES(days_closed),score_sum=VALUES(score_sum),
           per_milestone=VALUES(per_milestone),trust_counts=VALUES(trust_counts),
           predictions_yes=VALUES(predictions_yes),predictions_yes_kept=VALUES(predictions_yes_kept)'
    )->execute([
        $phase_id, $days_closed, round($score_sum, 4),
        json_encode($per), json_encode($trust), json_encode($excuses),
        $py, $pyk,
    ]);
}
