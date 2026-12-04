<?php
declare(strict_types=1);

require_once __DIR__ . '/../agent/client.php';
require_once __DIR__ . '/../agent/summary.php';
require_once __DIR__ . '/../agent/prompt.php';
require_once __DIR__ . '/../agent/proposals.php';

function handle_agent_send(): void {
    $user = auth_user();
    if (in_array($user['stage'], ['pledge', 'intake'], true)) {
        json_err('Chat is available from the test stage onward.');
    }
    $b   = request_body();
    $uid = (int)$user['id'];
    $db  = db_write();

    $message = trim($b['message'] ?? '');
    if (!$message) json_err('Message is required.');
    if (strlen($message) > 2000) json_err('Message too long.');

    // Turn limit
    $limit = (int)(CFG['agent_turns_per_day'] ?? 20);
    $today = gmdate('Y-m-d');
    $count = $db->prepare(
        'SELECT COUNT(*) FROM agent_messages WHERE user_id=? AND role="user" AND DATE(created_at)=?'
    );
    $count->execute([$uid, $today]);
    if ((int)$count->fetchColumn() >= $limit) {
        json_err("You've reached today's chat limit. It resets tomorrow.");
    }

    // Save user message
    $db->prepare('INSERT INTO agent_messages (user_id,role,body) VALUES (?,?,?)')
       ->execute([$uid, 'user', $message]);

    // Load recent conversation (last 10 turns)
    $hist = $db->prepare(
        'SELECT role, body FROM agent_messages WHERE user_id=? ORDER BY id DESC LIMIT 20'
    );
    $hist->execute([$uid]);
    $messages = array_reverse($hist->fetchAll());

    // Build summary and prompt
    $summary = agent_summary($db, $user);
    $system  = agent_system_prompt($summary);

    // Call LLM
    $result = agent_call($system, $messages);

    if ($result['error'] === 'connection' || $result['message'] === null) {
        $reply = "PERSONA couldn't answer just now. Your message is saved. Try again.";
        $proposal_id = null;
    } else {
        $reply = $result['message'];
        $proposal_id = null;
        if ($result['proposal']) {
            $proposal_id = proposal_store($db, $uid, $result['proposal'], 'agent');
        }
    }

    // Save agent reply
    $db->prepare('INSERT INTO agent_messages (user_id,role,body) VALUES (?,?,?)')
       ->execute([$uid, 'agent', $reply]);

    $db->prepare('UPDATE users SET rev=rev+1 WHERE id=?')->execute([$uid]);

    json_out([
        'message'     => $reply,
        'proposal_id' => $proposal_id,
        'turns_left'  => max(0, $limit - (int)$count->fetchColumn() - 1),
    ]);
}

function handle_agent_history(): void {
    $user   = auth_user();
    $uid    = (int)$user['id'];
    $before = $_GET['before'] ?? null;
    $limit  = min(50, (int)($_GET['limit'] ?? 50));
    $db     = db_read();

    if ($before) {
        $st = $db->prepare('SELECT * FROM agent_messages WHERE user_id=? AND id<? ORDER BY id DESC LIMIT ?');
        $st->execute([$uid, $before, $limit]);
    } else {
        $st = $db->prepare('SELECT * FROM agent_messages WHERE user_id=? ORDER BY id DESC LIMIT ?');
        $st->execute([$uid, $limit]);
    }
    json_out(['messages' => array_reverse($st->fetchAll())]);
}

function handle_proposal_decide(): void {
    $user = auth_user();
    $b    = request_body();
    $db   = db_write();

    $proposal_id = (int)($b['proposal_id'] ?? 0);
    $decision    = $b['decision'] ?? '';
    if (!in_array($decision, ['accepted', 'declined'], true)) json_err('decision must be accepted or declined.');
    if (!$proposal_id) json_err('proposal_id is required.');

    $result = proposal_decide($db, $user, $proposal_id, $decision);
    if (isset($result['error'])) json_err($result['error']);
    json_out($result);
}
