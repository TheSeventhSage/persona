<?php
declare(strict_types=1);

require_once __DIR__ . '/../engine/assessment.php';
require_once __DIR__ . '/../engine/foundation.php';

function handle_assessment_accept(): void {
    $user = auth_user();
    if ($user['stage'] !== 'assessment') json_err('No assessment to accept.');
    $b    = request_body();
    $uid  = (int)$user['id'];
    $db   = db_write();

    // Load latest assessment
    $st = $db->prepare('SELECT * FROM assessments WHERE user_id=? ORDER BY id DESC LIMIT 1');
    $st->execute([$uid]);
    $asmt = $st->fetch();
    if (!$asmt) json_err('Assessment not found.');

    $report = json_decode($asmt['report'], true);

    // Load phase milestones
    $phase = $db->prepare("SELECT * FROM phases WHERE user_id=? AND type='test' ORDER BY id DESC LIMIT 1");
    $phase->execute([$uid]);
    $p = $phase->fetch();
    $ms = [];
    if ($p) {
        $mst = $db->prepare('SELECT * FROM milestones WHERE phase_id=? AND active=1 ORDER BY sort');
        $mst->execute([$p['id']]);
        $ms = $mst->fetchAll();
        foreach ($ms as &$m) $m['detail_fields'] = json_decode($m['detail_fields'] ?? '[]', true);
    }

    $db->beginTransaction();
    foundation_start($db, $user, $report, $ms);
    $db->commit();

    json_out(['ok' => true, 'profile' => $report['profile'], 'stage' => $db->query("SELECT stage FROM users WHERE id=$uid")->fetchColumn()]);
}

function handle_protocol_accept(): void {
    $user = auth_user();
    $b    = request_body();
    $uid  = (int)$user['id'];
    $db   = db_write();

    $min_versions   = $b['min_versions']   ?? [];
    $trigger_change = $b['trigger_change'] ?? null;

    $db->prepare(
        'INSERT INTO protocols (user_id, min_versions, trigger_change, accepted_at)
         VALUES (?,?,?,UTC_TIMESTAMP())'
    )->execute([$uid, json_encode($min_versions), $trigger_change]);

    $db->prepare('UPDATE users SET rev=rev+1 WHERE id=?')->execute([$uid]);
    json_out(['ok' => true]);
}
