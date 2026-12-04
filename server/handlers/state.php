<?php
declare(strict_types=1);

require_once __DIR__ . '/../engine/clock.php';
require_once __DIR__ . '/../engine/settle.php';
require_once __DIR__ . '/../catalog.php';

function handle_state(): void {
    $user = auth_user();

    // Run settle
    settle($user);

    // ETag check
    $etag = '"' . $user['rev'] . '"';
    header('ETag: ' . $etag);
    $if_none = $_SERVER['HTTP_IF_NONE_MATCH'] ?? '';
    if ($if_none === $etag) {
        http_response_code(304);
        exit;
    }

    $uid = (int)$user['id'];
    $db  = db_read();
    $today = clock_today($user);
    $window = clock_window($user, $today);

    // Active phase
    $phase = $db->prepare("SELECT * FROM phases WHERE user_id=? AND status='active' ORDER BY id DESC LIMIT 1");
    $phase->execute([$uid]);
    $phase_row = $phase->fetch() ?: null;

    // Phase stats
    $ps = null;
    if ($phase_row) {
        $pss = $db->prepare('SELECT * FROM phase_stats WHERE phase_id=?');
        $pss->execute([$phase_row['id']]);
        $ps = $pss->fetch() ?: null;
    }

    // Milestones
    $ms = [];
    if ($phase_row) {
        $mst = $db->prepare('SELECT * FROM milestones WHERE phase_id=? AND active=1 ORDER BY sort');
        $mst->execute([$phase_row['id']]);
        $ms = $mst->fetchAll();
        foreach ($ms as &$m) {
            $m['detail_fields'] = json_decode($m['detail_fields'] ?? '[]', true);
        }
    }

    // If-then plans
    $plans = $db->prepare('SELECT * FROM if_then_plans WHERE user_id=?');
    $plans->execute([$uid]);
    $if_then = $plans->fetchAll();

    // Today's predictions
    $preds = $db->prepare('SELECT * FROM predictions WHERE user_id=? AND day=?');
    $preds->execute([$uid, $today]);
    $predictions = $preds->fetchAll();

    // Last 21 days of day rows
    $days21 = $db->prepare(
        'SELECT * FROM days WHERE user_id=? ORDER BY day DESC LIMIT 21'
    );
    $days21->execute([$uid]);
    $days = array_reverse($days21->fetchAll());

    // Entries for last 21 days
    $entries21 = $db->prepare(
        'SELECT * FROM entries WHERE user_id=? AND day >= DATE_SUB(?, INTERVAL 21 DAY) ORDER BY day, logged_at'
    );
    $entries21->execute([$uid, $today]);
    $entries = $entries21->fetchAll();
    foreach ($entries as &$e) {
        $e['proof'] = json_decode($e['proof'] ?? '{}', true);
        $e['amount'] = json_decode($e['amount'] ?? '{}', true);
    }

    // Open proposals
    $props = $db->prepare("SELECT * FROM proposals WHERE user_id=? AND status='open' ORDER BY created_at DESC");
    $props->execute([$uid]);
    $proposals = $props->fetchAll();
    foreach ($proposals as &$pr) {
        $pr['details'] = json_decode($pr['details'] ?? '{}', true);
    }

    // Latest assessment
    $asmt = $db->prepare('SELECT * FROM assessments WHERE user_id=? ORDER BY id DESC LIMIT 1');
    $asmt->execute([$uid]);
    $assessment = $asmt->fetch() ?: null;
    if ($assessment) $assessment['report'] = json_decode($assessment['report'], true);

    // Protocol
    $proto = $db->prepare('SELECT * FROM protocols WHERE user_id=? ORDER BY id DESC LIMIT 1');
    $proto->execute([$uid]);
    $protocol = $proto->fetch() ?: null;
    if ($protocol) $protocol['min_versions'] = json_decode($protocol['min_versions'], true);

    // Push subscription
    $push = $db->prepare('SELECT id FROM push_subscriptions WHERE user_id=? LIMIT 1');
    $push->execute([$uid]);
    $has_push = (bool)$push->fetch();

    // Pending excuses (closed days with no excuse logged)
    $pending_excuses = _pending_excuses($db, $uid, $today, $ms);

    // Role model for gate+ stages
    $role_model = null;
    if ($user['role_model_key'] && in_array($user['stage'], ['gate', 'main'], true)) {
        $rm_data = json_decode(file_get_contents(__DIR__ . '/../data/role_models.json'), true);
        foreach ($rm_data as $rm) {
            if ($rm['key'] === $user['role_model_key']) { $role_model = $rm; break; }
        }
    }

    // Active program
    $program = null;
    $prog_st = $db->prepare("SELECT * FROM programs WHERE user_id=? AND status='active' LIMIT 1");
    $prog_st->execute([$uid]);
    $program = $prog_st->fetch() ?: null;

    $safe_user = $user;
    unset($safe_user['password_hash']);

    $ft = $db->prepare(
        'SELECT milestone_id, SUM(active_seconds) AS secs FROM focus_sessions
         WHERE user_id=? AND day=? AND ended_at IS NOT NULL GROUP BY milestone_id'
    );
    $ft->execute([$uid, $today]);
    $focus_today = [];
    foreach ($ft->fetchAll() as $r) $focus_today[(string)$r['milestone_id']] = (int)$r['secs'];

    json_out([
        'user'           => $safe_user,
        'today'          => $today,
        'tomorrow'       => date('Y-m-d', strtotime($today) + 86400),
        'window'         => [
            'open'       => $window['open'],
            'start'      => $window['start'] ? $window['start']->format('H:i') : null,
            'end'        => $window['end']   ? $window['end']->format('H:i')   : null,
            'closes_in'  => $window['closes_in'],
        ],
        'phase'          => $phase_row,
        'phase_stats'    => $ps ? [
            'days_closed'    => (int)$ps['days_closed'],
            'score_avg'      => $ps['days_closed'] > 0 ? round($ps['score_sum'] / $ps['days_closed'], 3) : 0,
            'per_milestone'  => json_decode($ps['per_milestone'] ?? '{}', true),
            'trust_counts'   => json_decode($ps['trust_counts']  ?? '{}', true),
            'calibration'    => $ps['predictions_yes'] > 0
                ? round($ps['predictions_yes_kept'] / $ps['predictions_yes'], 3) : null,
        ] : null,
        'milestones'     => $ms,
        'if_then_plans'  => $if_then,
        'predictions'    => $predictions,
        'days'           => $days,
        'entries'        => $entries,
        'proposals'      => $proposals,
        'assessment'     => $assessment,
        'protocol'       => $protocol,
        'push_enabled'   => $has_push,
        'push_available' => !empty(CFG['vapid_public_key'] ?? ''),
        'focus_today'    => (object)$focus_today,
        'pending_excuses' => $pending_excuses,
        'role_model'     => $role_model,
        'program'        => $program,
        'catalog_version' => '1',
        'demo'           => DEMO_MODE,
    ]);
}

function handle_history(): void {
    $user = auth_user();
    $uid  = (int)$user['id'];
    $before = $_GET['before'] ?? null;
    $limit  = min(30, (int)($_GET['limit'] ?? 30));

    $db = db_read();
    if ($before) {
        $st = $db->prepare('SELECT * FROM days WHERE user_id=? AND day<? ORDER BY day DESC LIMIT ?');
        $st->execute([$uid, $before, $limit]);
    } else {
        $st = $db->prepare('SELECT * FROM days WHERE user_id=? ORDER BY day DESC LIMIT ?');
        $st->execute([$uid, $limit]);
    }
    $days = array_reverse($st->fetchAll());

    $entries = [];
    if ($days) {
        $first = $days[0]['day'];
        $last  = $days[count($days) - 1]['day'];
        $est   = $db->prepare('SELECT * FROM entries WHERE user_id=? AND day BETWEEN ? AND ? ORDER BY day, logged_at');
        $est->execute([$uid, $first, $last]);
        foreach ($est->fetchAll() as $e) {
            $e['proof']  = json_decode($e['proof']  ?? '{}', true);
            $e['amount'] = json_decode($e['amount'] ?? '{}', true);
            $entries[] = $e;
        }
    }

    json_out(['days' => $days, 'entries' => $entries]);
}

function _pending_excuses(PDO $db, int $uid, string $today, array $milestones): array {
    if (!$milestones) return [];
    $yesterday = date('Y-m-d', strtotime($today) - 86400);
    $result = [];
    foreach ($milestones as $m) {
        $key = 'm:' . $m['id'];
        // Find missed/partly entries in last 2 days with no excuse
        $st = $db->prepare(
            'SELECT e.day, e.level FROM entries e
             LEFT JOIN excuses ex ON ex.user_id=e.user_id AND ex.day=e.day AND ex.item_key=e.item_key
             WHERE e.user_id=? AND e.item_key=? AND e.day>=? AND e.level IN ("missed","partly")
               AND ex.id IS NULL'
        );
        $st->execute([$uid, $key, $yesterday]);
        foreach ($st->fetchAll() as $r) {
            $result[] = ['day' => $r['day'], 'item_key' => $key, 'milestone_title' => $m['title']];
        }
    }
    return $result;
}
