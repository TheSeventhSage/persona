<?php
declare(strict_types=1);

function proposal_store(PDO $db, int $uid, array $proposal, string $source = 'agent'): int {
    $valid_kinds = ['minimum_version', 'target_change', 'new_stream', 'rejuvenation'];
    $kind = $proposal['kind'] ?? '';
    if (!in_array($kind, $valid_kinds, true)) return 0;

    $db->prepare(
        'INSERT INTO proposals (user_id,source,kind,details,reason,status)
         VALUES (?,?,?,?,?,"open")'
    )->execute([
        $uid, $source, $kind,
        json_encode($proposal['details'] ?? []),
        $proposal['reason'] ?? '',
    ]);
    return (int)$db->lastInsertId();
}

function proposal_decide(PDO $db, array $user, int $proposal_id, string $decision): array {
    $uid = (int)$user['id'];
    $st  = $db->prepare("SELECT * FROM proposals WHERE id=? AND user_id=? AND status='open'");
    $st->execute([$proposal_id, $uid]);
    $prop = $st->fetch();
    if (!$prop) return ['error' => 'Proposal not found or already decided.'];

    $db->prepare(
        "UPDATE proposals SET status=?, decided_at=UTC_TIMESTAMP() WHERE id=?"
    )->execute([$decision === 'accepted' ? 'accepted' : 'declined', $proposal_id]);

    if ($decision === 'accepted') {
        _apply_proposal($db, $uid, $prop);
    }

    $db->prepare('UPDATE users SET rev=rev+1 WHERE id=?')->execute([$uid]);
    return ['ok' => true, 'decision' => $decision];
}

function _apply_proposal(PDO $db, int $uid, array $prop): void {
    $kind    = $prop['kind'];
    $details = json_decode($prop['details'], true) ?? [];

    if ($kind === 'minimum_version') {
        $mid = (int)($details['milestone_id'] ?? 0);
        if ($mid) {
            $db->prepare('UPDATE milestones SET is_minimum=1 WHERE id=? AND user_id=?')->execute([$mid, $uid]);
        }
    }
    if ($kind === 'target_change') {
        $mid    = (int)($details['milestone_id'] ?? 0);
        $target = (float)($details['new_target'] ?? 0);
        if ($mid && $target > 0) {
            $db->prepare('UPDATE milestones SET target=? WHERE id=? AND user_id=?')->execute([$target, $mid, $uid]);
        }
    }
    if ($kind === 'rejuvenation') {
        $start = gmdate('Y-m-d');
        $dup   = $db->prepare("SELECT id FROM programs WHERE user_id=? AND kind='rejuvenation' AND status='active'");
        $dup->execute([$uid]);
        if (!$dup->fetch()) {
            $db->prepare(
                'INSERT INTO programs (user_id,kind,start_date,length_days,logged_days,status)
                 VALUES (?,?,?,7,0,"active")'
            )->execute([$uid, 'rejuvenation', $start]);
        }
    }
}
