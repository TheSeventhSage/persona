<?php
declare(strict_types=1);

function handle_register(): void {
    $ip   = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
    if (!rate_check("reg:$ip", 5, 300)) json_err('Too many sign-up attempts. Try again later.', 429);

    $b = request_body();
    $name  = trim($b['name']  ?? '');
    $email = strtolower(trim($b['email']  ?? ''));
    $pass  = $b['password'] ?? '';
    $tz    = $b['timezone'] ?? 'UTC';

    if (!$name)                      json_err('Name is required.');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) json_err('Enter a valid email address.');
    if (strlen($pass) < 8)           json_err('Password must be at least 8 characters.');

    $db = db_write();
    $check = $db->prepare('SELECT id FROM users WHERE email=?');
    $check->execute([$email]);
    if ($check->fetch()) json_err('That email is registered. Please log in.');

    $hash = password_hash($pass, PASSWORD_BCRYPT, ['cost' => 11]);
    $db->prepare(
        'INSERT INTO users (name, email, password_hash, timezone) VALUES (?,?,?,?)'
    )->execute([$name, $email, $hash, $tz]);
    $uid = (int)$db->lastInsertId();

    $token = _make_session($db, $uid);
    $user  = _fetch_user($db, $uid);
    json_out(['token' => $token, 'user' => _safe_user($user)]);
}

function handle_login(): void {
    $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
    if (!rate_check("login:$ip", (int)(CFG['rate_login'] ?? 5))) json_err('Too many login attempts. Wait a minute.', 429);

    $b = request_body();
    $email = strtolower(trim($b['email'] ?? ''));
    $pass  = $b['password'] ?? '';

    $db = db_read();
    $st = $db->prepare('SELECT * FROM users WHERE email=? LIMIT 1');
    $st->execute([$email]);
    $user = $st->fetch();

    if (!$user || !password_verify($pass, $user['password_hash'])) {
        json_err('Email or password is wrong.', 401);
    }

    $token = _make_session(db_write(), (int)$user['id']);
    json_out(['token' => $token, 'user' => _safe_user($user)]);
}

function handle_logout(): void {
    $token = $_SERVER['HTTP_X_AUTH_TOKEN'] ?? '';
    if ($token) {
        $hash = hash('sha256', $token);
        db_write()->prepare('DELETE FROM sessions WHERE token_hash=?')->execute([$hash]);
    }
    json_out(['ok' => true]);
}

function handle_pledge(): void {
    $user = auth_user();
    if ($user['pledged_at']) json_err('Pledge already accepted.');
    db_write()->prepare('UPDATE users SET pledged_at=UTC_TIMESTAMP(), stage="intake", rev=rev+1 WHERE id=?')
        ->execute([$user['id']]);
    json_out(['ok' => true, 'stage' => 'intake']);
}

function _make_session(PDO $db, int $uid): string {
    $token = bin2hex(random_bytes(32));
    $hash  = hash('sha256', $token);
    $exp   = gmdate('Y-m-d H:i:s', time() + 90 * 86400);
    $db->prepare('INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?,?,?)')->execute([$uid, $hash, $exp]);
    return $token;
}

function _fetch_user(PDO $db, int $uid): array {
    $st = $db->prepare('SELECT * FROM users WHERE id=?');
    $st->execute([$uid]);
    return $st->fetch();
}

function _safe_user(array $u): array {
    unset($u['password_hash']);
    return $u;
}
