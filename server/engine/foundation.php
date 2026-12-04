<?php
declare(strict_types=1);

// Foundation path creation and exit rules.

function foundation_start(PDO $db, array $user, array $assessment_report, array $milestones): void
{
    $uid = (int) $user['id'];
    $profile = $assessment_report['profile'];
    $today = gmdate('Y-m-d');

    if ($profile === 'consistently_growing') {
        // Skip foundation, go to gate
        $db->prepare("UPDATE users SET stage='gate', rev=rev+1 WHERE id=?")->execute([$uid]);
        return;
    }

    if ($profile === 'unstable') {
        $length = 14;
        $exit = ['type' => 'unstable', 'no_two_miss_in_row' => true, 'weekly_swing_under' => 15];
    } else {
        // struggling
        $length = 21;
        $exit = ['type' => 'struggling', 'min_80_over_14' => true];
    }

    // Create foundation phase
    $db->prepare(
        'INSERT INTO phases (user_id, type, start_date, length_days, profile, exit_rule, status)
         VALUES (?, "foundation", ?, ?, ?, ?, "active")'
    )->execute([$uid, $today, $length, $profile, json_encode($exit)]);
    $phase_id = (int) $db->lastInsertId();

    // Create phase_stats row
    $db->prepare(
        'INSERT IGNORE INTO phase_stats (phase_id, days_closed, score_sum) VALUES (?,0,0)'
    )->execute([$phase_id]);

    if ($profile === 'struggling') {
        $anchor = $milestones[0] ?? null;
        if ($anchor) {
            $db->prepare(
                'INSERT INTO milestones (user_id,phase_id,catalog_key,title,area,type,target,unit,proof_type,detail_fields,min_target,min_unit,planned_time,is_minimum,sort,active)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,0,0,1)'
            )->execute([
                        $uid,
                        $phase_id,
                        $anchor['catalog_key'],
                        $anchor['title'],
                        $anchor['area'],
                        $anchor['type'],
                        $anchor['min_target'] ?? $anchor['target'],
                        $anchor['unit'],
                        $anchor['proof_type'],
                        is_string($anchor['detail_fields']) ? $anchor['detail_fields'] : json_encode($anchor['detail_fields']),
                        $anchor['min_target'],
                        $anchor['min_unit'],
                        $anchor['planned_time'] ?? null,
                    ]);
        }
    } else {
        foreach ($milestones as $sort => $m) {
            $db->prepare(
                'INSERT INTO milestones (user_id,phase_id,catalog_key,title,area,type,target,unit,proof_type,detail_fields,min_target,min_unit,planned_time,is_minimum,sort,active)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,0,?,1)'
            )->execute([
                        $uid,
                        $phase_id,
                        $m['catalog_key'] ?? null,
                        $m['title'],
                        $m['area'],
                        $m['type'],
                        $m['target'],
                        $m['unit'],
                        $m['proof_type'],
                        is_string($m['detail_fields']) ? $m['detail_fields'] : json_encode($m['detail_fields']),
                        $m['min_target'],
                        $m['min_unit'],
                        $m['planned_time'] ?? null,
                        $sort,
                    ]);
        }
    }

    $db->prepare("UPDATE users SET stage='foundation', rev=rev+1 WHERE id=?")->execute([$uid]);
}

function foundation_check_exit(PDO $db, array &$user, array $phase): void
{
    $uid = (int) $user['id'];
    $exit = json_decode($phase['exit_rule'], true) ?? [];
    $type = $exit['type'] ?? '';

    if ($type === 'unstable') {
        _check_unstable_exit($db, $uid, $user, $phase, $exit);
    } elseif ($type === 'struggling') {
        _check_struggling_exit($db, $uid, $user, $phase);
    }
}

function _check_unstable_exit(PDO $db, int $uid, array &$user, array $phase, array $exit): void
{
    // No two missed days in a row AND weekly swing < 15 points
    $days = $db->prepare(
        'SELECT day, score FROM days WHERE user_id=? AND day>=? ORDER BY day DESC LIMIT 14'
    );
    $days->execute([$uid, $phase['start_date']]);
    $rows = $days->fetchAll();
    if (count($rows) < 7)
        return;

    // Check two in a row
    $prev_missed = false;
    foreach (array_reverse($rows) as $d) {
        if ($d['score'] == 0) {
            if ($prev_missed)
                return;
            $prev_missed = true;
        } else {
            $prev_missed = false;
        }
    }

    // Weekly swing
    $w1 = array_slice($rows, 0, 7);
    $w2 = array_slice($rows, 7, 7);
    if (!$w2)
        return;
    $avg1 = array_sum(array_column($w1, 'score')) / 7;
    $avg2 = array_sum(array_column($w2, 'score')) / 7;
    $swing = abs($avg1 - $avg2) * 100;
    if ($swing >= 15)
        return;

    _open_gate($db, $uid, $user);
}

function _check_struggling_exit(PDO $db, int $uid, array &$user, array $phase): void
{
    // 80%+ on min versions over last 14 days
    $days = $db->prepare(
        'SELECT score FROM days WHERE user_id=? AND day>=? ORDER BY day DESC LIMIT 14'
    );
    $days->execute([$uid, $phase['start_date']]);
    $rows = $days->fetchAll();
    if (count($rows) < 14)
        return;

    $avg = array_sum(array_column($rows, 'score')) / 14;
    if ($avg < 0.8)
        return;

    _open_gate($db, $uid, $user);
}

function _open_gate(PDO $db, int $uid, array &$user): void
{
    $db->prepare("UPDATE phases SET status='complete', updated_at=UTC_TIMESTAMP() WHERE user_id=? AND type='foundation' AND status='active'")
        ->execute([$uid]);
    $db->prepare("UPDATE users SET stage='gate', rev=rev+1 WHERE id=?")->execute([$uid]);
    $user['stage'] = 'gate';
}
