<?php
declare(strict_types=1);

require_once __DIR__ . '/../engine/clock.php';

function handle_demo_seed(): void
{
    if (!DEMO_MODE)
        json_err('Demo mode is off.', 404);
    $b = request_body();
    $stage = $b['stage'] ?? 'test';

    $valid = ['pledge', 'intake', 'test', 'assessment', 'foundation', 'gate', 'main'];
    if (!in_array($stage, $valid, true))
        json_err('Unknown stage.');

    $db = db_write();
    $ts = time();
    $email = "demo_$stage" . "_$ts@persona.demo";
    $hash = password_hash('demopass123', PASSWORD_BCRYPT, ['cost' => 4]);

    $db->prepare('INSERT INTO users (name,email,password_hash,timezone,stage) VALUES (?,?,?,?,?)')
        ->execute(["Demo ($stage)", $email, $hash, 'Africa/Lagos', $stage]);
    $uid = (int) $db->lastInsertId();

    // Create session
    $token = bin2hex(random_bytes(32));
    $thash = hash('sha256', $token);
    $exp = gmdate('Y-m-d H:i:s', time() + 86400);
    $db->prepare('INSERT INTO sessions (user_id,token_hash,expires_at) VALUES (?,?,?)')->execute([$uid, $thash, $exp]);

    if ($stage === 'pledge') {
        json_out(['token' => $token, 'stage' => $stage]);
        return;
    }

    // Pledge and intake for all stages past pledge
    $db->prepare("UPDATE users SET pledged_at=UTC_TIMESTAMP(),stage='intake' WHERE id=?")->execute([$uid]);

    // Insert intake
    $areas = ['mind', 'skill'];
    $db->prepare(
        'INSERT INTO intake (user_id,areas,claims,triggers,locked_at) VALUES (?,?,?,?,UTC_TIMESTAMP())'
    )->execute([
                $uid,
                json_encode($areas),
                json_encode(['reading' => 3, 'deep_work' => 2]),
                json_encode(['stress', 'tiredness']),
            ]);

    // Window
    $db->prepare("UPDATE users SET window_start='20:00:00',window_end='23:00:00',life_facts=? WHERE id=?")
        ->execute([json_encode(['free_hours' => 15, 'work_status' => 'employed', 'dependants' => 0, 'best_time' => 'evening']), $uid]);

    if ($stage === 'intake') {
        json_out(['token' => $token, 'stage' => $stage]);
        return;
    }

    // Create test phase
    $start = date('Y-m-d', time() - 15 * 86400);
    $db->prepare("INSERT INTO phases (user_id,type,start_date,length_days,status) VALUES (?,'test',?,21,'active')")
        ->execute([$uid, $start]);
    $phase_id = (int) $db->lastInsertId();
    $db->prepare('INSERT INTO phase_stats (phase_id,days_closed,score_sum) VALUES (?,0,0)')->execute([$phase_id]);

    // Add milestones
    require_once __DIR__ . '/../catalog.php';
    $cat = catalog_milestones();
    $keys = ['reading', 'deep_work'];
    foreach ($keys as $sort => $ck) {
        $m = $cat[$ck];
        $db->prepare(
            'INSERT INTO milestones (user_id,phase_id,catalog_key,title,area,type,target,unit,proof_type,detail_fields,min_target,min_unit,planned_time,is_minimum,sort,active)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,0,?,1)'
        )->execute([
                    $uid,
                    $phase_id,
                    $ck,
                    $m['title'],
                    $m['area'],
                    $m['type'],
                    $m['target'],
                    $m['unit'],
                    $m['proof_type'],
                    json_encode($m['detail_fields']),
                    $m['min_target'],
                    $m['min_unit'],
                    $ck === 'deep_work' ? '20:30:00' : null,
                    $sort,
                ]);
    }

    $db->prepare("UPDATE users SET stage='test',settled_through=? WHERE id=?")->execute([$start, $uid]);

    if ($stage === 'test') {
        json_out(['token' => $token, 'stage' => $stage, 'phase_id' => $phase_id]);
        return;
    }

    // Seed days for assessment/foundation/gate/main
    /* 21 closed days, ending yesterday */
    $start = date('Y-m-d', time() - 21 * 86400);
    $db->prepare('UPDATE phases SET start_date=? WHERE id=?')->execute([$start, $phase_id]);
    _demo_seed_days($db, $uid, $phase_id, $start, 21, $stage === 'foundation');
    require_once __DIR__ . '/../engine/assessment.php';
    $user_row = $db->query("SELECT * FROM users WHERE id=$uid")->fetch();
    $phase_row = $db->query("SELECT * FROM phases WHERE id=$phase_id")->fetch();
    assessment_build($db, $user_row, $phase_row);
    $db->prepare("UPDATE users SET stage='assessment' WHERE id=?")->execute([$uid]);

    if ($stage === 'assessment') {
        json_out(['token' => $token, 'stage' => $stage]);
        return;
    }

    // Foundation
    require_once __DIR__ . '/../engine/foundation.php';
    $asmt = $db->query("SELECT report FROM assessments WHERE user_id=$uid ORDER BY id DESC LIMIT 1")->fetch();
    $report = json_decode($asmt['report'], true);
    $ms = $db->query("SELECT * FROM milestones WHERE phase_id=$phase_id AND active=1")->fetchAll();
    $user_row = $db->query("SELECT * FROM users WHERE id=$uid")->fetch();
    foundation_start($db, $user_row, $report, $ms);

    if ($stage === 'foundation') {
        json_out(['token' => $token, 'stage' => $stage]);
        return;
    }

    // Open gate
    _open_gate($db, $uid, $user_row);
    if ($stage === 'gate') {
        json_out(['token' => $token, 'stage' => $stage]);
        return;
    }

    // Main plan
    require_once __DIR__ . '/gate.php';
    foreach (json_decode(file_get_contents(__DIR__ . '/../data/role_models.json'), true) as $rm) {
        if ($rm['key'] === 'self_taught_builder') break;
    }
    gate_start_main($db, $uid, $rm);
    json_out(['token' => $token, 'stage' => $stage]);
}

function handle_demo_next_day(): void
{
    if (!DEMO_MODE)
        json_err('Demo mode is off.', 404);
    $user = auth_user();
    $uid = (int) $user['id'];
    // Advance settled_through by 1 day
    $cur = $user['settled_through'] ?? gmdate('Y-m-d');
    $next = date('Y-m-d', strtotime($cur) + 86400);
    db_write()->prepare('UPDATE users SET settled_through=?,rev=rev+1 WHERE id=?')->execute([$next, $uid]);
    json_out(['ok' => true, 'settled_through' => $next]);
}

function _demo_seed_days(PDO $db, int $uid, int $phase_id, string $start, int $n, bool $crashes = false): void
{
    $ms = $db->query("SELECT * FROM milestones WHERE phase_id=$phase_id AND active=1")->fetchAll();
    for ($i = 0; $i < $n; $i++) {
        $day = date('Y-m-d', strtotime($start) + $i * 86400);
        $score = $i < 7 ? 0.6 : ($i < 14 ? 0.75 : 0.85);
        /* strong weeks, then crashes */
        if ($crashes)
            $score = in_array($i, [4, 11, 12, 18], true) ? 0.0 : 0.9;
        $verdict = $score >= 0.75 ? 'complete' : ($score > 0 ? 'partial' : 'missed');
        foreach ($ms as $m) {
            $cid = "demo-$uid-$day-{$m['id']}";
            $dup = $db->prepare('SELECT id FROM entries WHERE user_id=? AND client_id=?');
            $dup->execute([$uid, $cid]);
            if (!$dup->fetch()) {
                $db->prepare(
                    'INSERT INTO entries (user_id,day,item_key,amount,level,score,proof,proof_quality,trust,auto,client_id,logged_at)
                     VALUES (?,?,?,?,?,?,?,?,?,0,?,?)'
                )->execute([
                            $uid,
                            $day,
                            'm:' . $m['id'],
                            json_encode(['value' => $m['target']]),
                            $score >= 1 ? 'done' : ($score > 0 ? 'partly' : 'missed'),
                            $score,
                            json_encode(['text' => 'Demo entry for day ' . ($i + 1)]),
                            'self_reported',
                            'self_reported',
                            $cid,
                            $day . ' 21:00:00',
                        ]);
            }
        }
        if ($score == 0 && $ms) {
            $db->prepare('INSERT INTO excuses (user_id,day,item_key,trigger_key) VALUES (?,?,?,?)')
                ->execute([$uid, $day, 'm:' . $ms[0]['id'], 'tiredness']);
        }
        $db->prepare(
            'INSERT INTO days (user_id,day,verdict,score,trust_verified,trust_self,trust_flagged,auto,closed_at)
             VALUES (?,?,?,?,0,1,0,0,?)
             ON DUPLICATE KEY UPDATE verdict=VALUES(verdict),score=VALUES(score),closed_at=VALUES(closed_at)'
        )->execute([$uid, $day, $verdict, $score, $day . ' 23:30:00']);

        // Update phase_stats
        $ps = $db->prepare('SELECT * FROM phase_stats WHERE phase_id=?');
        $ps->execute([$phase_id]);
        $psr = $ps->fetch();
        $dc = (int) ($psr['days_closed'] ?? 0) + 1;
        $ss = (float) ($psr['score_sum'] ?? 0) + $score;
        $db->prepare(
            'INSERT INTO phase_stats (phase_id,days_closed,score_sum) VALUES (?,?,?)
             ON DUPLICATE KEY UPDATE days_closed=VALUES(days_closed),score_sum=VALUES(score_sum)'
        )->execute([$phase_id, $dc, $ss]);
    }
    $db->prepare('UPDATE users SET settled_through=? WHERE id=?')
        ->execute([date('Y-m-d', strtotime($start) + ($n - 1) * 86400), $uid]);
}
