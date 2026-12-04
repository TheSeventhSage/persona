<?php
declare(strict_types=1);

// Build compact record summary for the LLM. No email or password data.
function agent_summary(PDO $db, array $user): array {
    $uid = (int)$user['id'];

    $phase = $db->prepare("SELECT * FROM phases WHERE user_id=? AND status='active' ORDER BY id DESC LIMIT 1");
    $phase->execute([$uid]);
    $p = $phase->fetch();

    $ps_row = null;
    if ($p) {
        $pss = $db->prepare('SELECT * FROM phase_stats WHERE phase_id=?');
        $pss->execute([$p['id']]);
        $ps_row = $pss->fetch();
    }

    // Last 14 day verdicts
    $days = $db->prepare('SELECT day, verdict, score FROM days WHERE user_id=? ORDER BY day DESC LIMIT 14');
    $days->execute([$uid]);
    $last14 = $days->fetchAll();

    // Misses in a row
    $misses = 0;
    foreach ($last14 as $d) {
        if ($d['verdict'] === 'missed') $misses++;
        else break;
    }

    // Top excuse
    $ex = $db->prepare('SELECT trigger_key, COUNT(*) cnt FROM excuses WHERE user_id=? GROUP BY trigger_key ORDER BY cnt DESC LIMIT 1');
    $ex->execute([$uid]);
    $top_ex = $ex->fetch();

    // Protocol
    $proto = $db->prepare('SELECT min_versions FROM protocols WHERE user_id=? ORDER BY id DESC LIMIT 1');
    $proto->execute([$uid]);
    $pr = $proto->fetch();

    // Milestones
    $ms = [];
    if ($p) {
        $mst = $db->prepare('SELECT title, type, target, unit, is_minimum FROM milestones WHERE phase_id=? AND active=1');
        $mst->execute([$p['id']]);
        $ms = $mst->fetchAll();
    }

    // Assessment profile
    $asmt = $db->prepare('SELECT profile FROM assessments WHERE user_id=? ORDER BY id DESC LIMIT 1');
    $asmt->execute([$uid]);
    $ap = $asmt->fetch();

    return [
        'name'          => $user['name'],
        'stage'         => $user['stage'],
        'profile'       => $ap['profile'] ?? null,
        'phase_type'    => $p['type'] ?? null,
        'consistency'   => $ps_row && $ps_row['days_closed'] > 0
            ? round($ps_row['score_sum'] / $ps_row['days_closed'], 2) : null,
        'last14'        => array_map(fn($d) => $d['verdict'][0], array_reverse($last14)),
        'misses_in_row' => $misses,
        'top_excuse'    => $top_ex ? $top_ex['trigger_key'] : null,
        'milestones'    => array_map(fn($m) => $m['title'] . ' (' . $m['target'] . ' ' . $m['unit'] . ')', $ms),
        'protocol'      => $pr ? 'has bad-day protocol' : 'no protocol',
    ];
}
