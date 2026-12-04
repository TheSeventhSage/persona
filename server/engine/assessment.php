<?php
declare(strict_types=1);

// Build test assessment: profile, bad-day analysis, calibration.

function assessment_build(PDO $db, array $user, array $phase): array
{
    $uid = (int) $user['id'];
    $pid = (int) $phase['id'];

    // Load all closed days for this phase
    $st = $db->prepare(
        'SELECT d.day, d.verdict, d.score FROM days d
         WHERE d.user_id=? AND d.day >= ? ORDER BY d.day'
    );
    $st->execute([$uid, $phase['start_date']]);
    $day_rows = $st->fetchAll();

    // Milestones
    $ms = $db->prepare('SELECT * FROM milestones WHERE phase_id=? AND active=1 ORDER BY sort');
    $ms->execute([$pid]);
    $milestones = $ms->fetchAll();

    // Phase stats
    $ps = $db->prepare('SELECT * FROM phase_stats WHERE phase_id=?');
    $ps->execute([$pid]);
    $stats = $ps->fetch();

    $days_closed = count($day_rows);
    if (!$days_closed)
        return [];

    $overall_score = $stats ? (float) $stats['score_sum'] / max(1, (int) $stats['days_closed']) : 0.0;

    // Weekly scores (3 weeks)
    $weeks = [[], [], []];
    foreach ($day_rows as $i => $d) {
        $wk = min(2, (int) floor($i / 7));
        $weeks[$wk][] = (float) $d['score'];
    }
    $week_avgs = array_map(fn($w) => $w ? array_sum($w) / count($w) : 0.0, $weeks);

    // Count no check-in days (auto-closed)
    $no_checkin = $db->prepare(
        'SELECT COUNT(*) FROM days WHERE user_id=? AND day>=? AND auto=1'
    );
    $no_checkin->execute([$uid, $phase['start_date']]);
    $auto_days = (int) $no_checkin->fetchColumn();

    // Count bad days (< half average)
    $half_avg = $overall_score / 2.0;
    $bad_days = array_values(array_filter($day_rows, fn($d) => (float) $d['score'] < $half_avg));
    $bad_count = count($bad_days);

    // Consistency = days complete or better / days closed
    $good_days = array_filter($day_rows, fn($d) => in_array($d['verdict'], ['complete', 'exceeded', 'partial']));
    $consistency = $days_closed > 0 ? count($good_days) / $days_closed : 0.0;

    // Per-milestone said vs did
    $per_m = $stats ? (json_decode($stats['per_milestone'] ?? '{}', true) ?? []) : [];
    $intake = $db->prepare('SELECT * FROM intake WHERE user_id=?');
    $intake->execute([$uid]);
    $intake_row = $intake->fetch();
    $claims = $intake_row ? (json_decode($intake_row['claims'], true) ?? []) : [];

    $said_vs_did = [];
    foreach ($milestones as $m) {
        $mid = (string) $m['id'];
        $ck = $m['catalog_key'] ?? $mid;
        $claim = $claims[$ck] ?? null;
        $mp = $per_m[$mid] ?? null;
        $avg_m = $mp ? (float) $mp['score_sum'] / max(1, (int) $mp['days']) : 0.0;
        $said_vs_did[] = [
            'milestone_id' => $m['id'],
            'title' => $m['title'],
            'claim' => $claim,
            'avg_score' => round($avg_m, 3),
            'gap' => $claim !== null ? round($claim - $avg_m * 7, 1) : null,
        ];
    }

    // Top excuse
    $top_excuse = $db->prepare(
        'SELECT trigger_key, COUNT(*) cnt FROM excuses WHERE user_id=? GROUP BY trigger_key ORDER BY cnt DESC LIMIT 1'
    );
    $top_excuse->execute([$uid]);
    $excuse_row = $top_excuse->fetch();

    // Calibration
    $cal_yes = (int) ($stats['predictions_yes'] ?? 0);
    $cal_kept = (int) ($stats['predictions_yes_kept'] ?? 0);
    $cal_score = $cal_yes > 0 ? round($cal_kept / $cal_yes, 3) : null;

    // Trust share
    $trust = $stats ? (json_decode($stats['trust_counts'] ?? '{}', true) ?? []) : [];
    $trust_total = max(1, array_sum($trust ?? []));
    $trust_share = [
        'verified' => isset($trust['verified']) ? round($trust['verified'] / $trust_total, 3) : 0.0,
        'self_reported' => isset($trust['self_reported']) ? round($trust['self_reported'] / $trust_total, 3) : 0.0,
        'flagged' => isset($trust['flagged']) ? round($trust['flagged'] / $trust_total, 3) : 0.0,
    ];

    // Profile assignment (order: struggling, consistently_growing, unstable)
    $profile = _assess_profile($consistency, $week_avgs, $bad_count, $auto_days, $said_vs_did);

    // Bad-day analysis
    $bad_analysis = _bad_day_analysis($db, $uid, $bad_days, $milestones, $phase);

    $report = [
        'days_closed' => $days_closed,
        'overall_score' => round($overall_score, 3),
        'consistency' => round($consistency, 3),
        'week_avgs' => array_map(fn($a) => round($a, 3), $week_avgs),
        'bad_count' => $bad_count,
        'auto_days' => $auto_days,
        'said_vs_did' => $said_vs_did,
        'calibration' => $cal_score,
        'trust_share' => $trust_share,
        'top_excuse' => $excuse_row ? $excuse_row['trigger_key'] : null,
        'bad_analysis' => $bad_analysis,
        'profile' => $profile,
        'predictions_yes' => (int) ($stats['predictions_yes'] ?? 0),
        'predictions_yes_kept' => (int) ($stats['predictions_yes_kept'] ?? 0),
    ];

    // Write to assessments table
    $ins = $db->prepare(
        'INSERT INTO assessments (user_id, phase_id, report, profile, created_at)
         VALUES (?, ?, ?, ?, UTC_TIMESTAMP())'
    );
    $ins->execute([$uid, $pid, json_encode($report), $profile]);

    return $report;
}

function _assess_profile(float $consistency, array $week_avgs, int $bad_count, int $auto_days, array $said_vs_did): string
{
    // Struggling first
    if ($consistency < 0.4)
        return 'struggling';
    if (_weeks_falling_every($week_avgs))
        return 'struggling';
    if ($auto_days >= 5)
        return 'struggling';

    // Check any milestone 25+ pts below claim
    foreach ($said_vs_did as $m) {
        if ($m['gap'] !== null && $m['gap'] >= 25)
            return 'struggling';
    }

    // Consistently growing
    $w3_no_lower = !isset($week_avgs[2], $week_avgs[0]) || $week_avgs[2] >= $week_avgs[0];
    if ($consistency >= 0.7 && $w3_no_lower && $bad_count <= 2)
        return 'consistently_growing';

    return 'unstable';
}

function _weeks_falling_every(array $avgs): bool
{
    for ($i = 1; $i < count($avgs); $i++) {
        if ($avgs[$i] >= $avgs[$i - 1])
            return false;
    }
    return count($avgs) >= 2;
}

function _bad_day_analysis(PDO $db, int $uid, array $bad_days, array $milestones, array $phase): array
{
    if (!$bad_days)
        return ['count' => 0, 'pattern' => [], 'first_fail' => null, 'survivor' => null, 'proposed_protocol' => []];

    // Day-of-week pattern
    $dow_count = [];
    foreach ($bad_days as $d) {
        $dow = date('l', strtotime($d['day']));
        $dow_count[$dow] = ($dow_count[$dow] ?? 0) + 1;
    }
    arsort($dow_count);
    $top_dow = array_slice($dow_count, 0, 2, true);

    // Per-milestone scores on bad days
    $m_scores = [];
    foreach ($milestones as $m) {
        $m_scores[$m['id']] = ['total' => 0, 'count' => 0, 'title' => $m['title'], 'min_target' => $m['min_target']];
    }
    foreach ($bad_days as $d) {
        $st = $db->prepare('SELECT item_key, level, score FROM entries WHERE user_id=? AND day=?');
        $st->execute([$uid, $d['day']]);
        foreach ($st->fetchAll() as $e) {
            if (!str_starts_with($e['item_key'], 'm:'))
                continue;
            $mid = (int) substr($e['item_key'], 2);
            if (isset($m_scores[$mid])) {
                $m_scores[$mid]['total'] += (float) $e['score'];
                $m_scores[$mid]['count']++;
            }
        }
    }

    $avgs = [];
    foreach ($m_scores as $mid => $ms) {
        $avgs[$mid] = $ms['count'] > 0 ? $ms['total'] / $ms['count'] : 0.0;
    }
    asort($avgs);
    $first_fail_id = array_key_first($avgs);
    $survivor_id = array_key_last($avgs);

    // Proposed minimum versions
    $protocol = [];
    foreach ($milestones as $m) {
        if ($m['min_target']) {
            $protocol[] = [
                'milestone_id' => $m['id'],
                'title' => $m['title'],
                'min_target' => $m['min_target'],
                'min_unit' => $m['min_unit'],
            ];
        }
    }

    return [
        'count' => count($bad_days),
        'pattern' => array_keys($top_dow),
        'first_fail' => $first_fail_id ? ($m_scores[$first_fail_id]['title'] ?? null) : null,
        'survivor' => $survivor_id ? ($m_scores[$survivor_id]['title'] ?? null) : null,
        'proposed_protocol' => $protocol,
    ];
}
