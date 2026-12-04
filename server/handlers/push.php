<?php
declare(strict_types=1);

function handle_push_subscribe(): void {
    $user = auth_user();
    $b    = request_body();
    $uid  = (int)$user['id'];

    $endpoint = $b['endpoint'] ?? '';
    $p256dh   = $b['keys']['p256dh'] ?? '';
    $auth     = $b['keys']['auth']   ?? '';
    if (!$endpoint || !$p256dh || !$auth) json_err('Invalid push subscription.');

    $hash = hash('sha256', $endpoint);
    db_write()->prepare(
        'INSERT INTO push_subscriptions (user_id,endpoint_hash,endpoint,p256dh,auth,last_ok_at)
         VALUES (?,?,?,?,?,UTC_TIMESTAMP())
         ON DUPLICATE KEY UPDATE p256dh=VALUES(p256dh),auth=VALUES(auth),last_ok_at=UTC_TIMESTAMP()'
    )->execute([$uid, $hash, $endpoint, $p256dh, $auth]);

    db_write()->prepare('UPDATE users SET rev=rev+1 WHERE id=?')->execute([$uid]);
    json_out(['ok' => true]);
}

function handle_push_unsubscribe(): void {
    $user = auth_user();
    $b    = request_body();
    $uid  = (int)$user['id'];
    $endpoint = $b['endpoint'] ?? '';
    if ($endpoint) {
        $hash = hash('sha256', $endpoint);
        db_write()->prepare('DELETE FROM push_subscriptions WHERE user_id=? AND endpoint_hash=?')
            ->execute([$uid, $hash]);
    }
    db_write()->prepare('UPDATE users SET rev=rev+1 WHERE id=?')->execute([$uid]);
    json_out(['ok' => true]);
}

function handle_push_test(): void {
    $user = auth_user();
    require_once __DIR__ . '/../push.php';
    push_send_to_user((int)$user['id'], 'PERSONA test', 'Push notifications are working.');
    json_out(['ok' => true]);
}

function handle_vapid_public_key(): void {
    $key = CFG['vapid_public_key'] ?? '';
    json_out(['publicKey' => $key]);
}
