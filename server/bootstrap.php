<?php
declare(strict_types=1);

// Locate config: check two levels up (cPanel layout) then one level up, then same dir
$config_paths = [
    __DIR__ . '/../../server/config.php',
    __DIR__ . '/../server/config.php',
    __DIR__ . '/config.php',
];
$cfg = null;
foreach ($config_paths as $p) {
    if (file_exists($p)) {
        $cfg = require $p;
        break;
    }
}
if (!$cfg) {
    // Fallback defaults for dev when config.php doesn't exist yet
    $cfg = require __DIR__ . '/config.sample.php';
}

define('CFG', $cfg);
define('DEMO_MODE', (bool) ($cfg['demo_mode'] ?? false));
define('WINDOW_ALWAYS_OPEN', (bool) ($cfg['window_always_open'] ?? false));
define('DAY_OFFSET', (int) ($cfg['day_offset'] ?? 0));

// Request id
$request_id = bin2hex(random_bytes(8));
define('REQUEST_ID', $request_id);

// PDO helpers
function db_write(): PDO
{
    static $w;
    if (!$w)
        $w = _make_pdo();
    return $w;
}
function db_read(): PDO
{
    static $r;
    if (!$r)
        $r = _make_pdo();
    return $r;
}
function _make_pdo(): PDO
{
    $c = CFG;
    $dsn = "mysql:host={$c['db_host']};port={$c['db_port']};dbname={$c['db_name']};charset=utf8mb4";
    try {
        $pdo = new PDO($dsn, $c['db_user'], $c['db_pass'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::MYSQL_ATTR_INIT_COMMAND => "SET time_zone='+00:00'",
        ]);
    } catch (PDOException $e) {
        error_log('[PERSONA][' . REQUEST_ID . '] DB connect failed: ' . $e->getMessage());
        http_response_code(503);
        header('Content-Type: application/json');
        echo json_encode(['error' => 'The database is offline. Start MySQL and try again.']);
        exit;
    }
    return $pdo;
}

// JSON response
function json_out(mixed $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json');
    header('X-Request-Id: ' . REQUEST_ID);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function json_err(string $msg, int $status = 400): never
{
    json_out(['error' => $msg], $status);
}

// Auth
function auth_user(): array
{
    $token = $_SERVER['HTTP_X_AUTH_TOKEN'] ?? '';
    if (!$token)
        json_err('Send your token in X-Auth-Token.', 401);
    $hash = hash('sha256', $token);
    $st = db_read()->prepare(
        'SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id
         WHERE s.token_hash=? AND s.expires_at > UTC_TIMESTAMP() LIMIT 1'
    );
    $st->execute([$hash]);
    $user = $st->fetch();
    if (!$user)
        json_err('Session expired. Please log in again.', 401);
    return $user;
}

// Rate limit: returns true if allowed
function rate_check(string $key, int $limit, int $window_seconds = 60): bool
{
    $db = db_write();
    $now = gmdate('Y-m-d H:i:s');
    $window_start = gmdate('Y-m-d H:i:s', time() - $window_seconds);
    $db->prepare(
        'INSERT INTO rate_limits (`key`, window_start, count) VALUES (?,?,1)
         ON DUPLICATE KEY UPDATE
           count = IF(window_start < ?, 1, count + 1),
           window_start = IF(window_start < ?, ?, window_start)'
    )->execute([$key, $now, $window_start, $window_start, $now]);
    $row = $db->prepare('SELECT count, window_start FROM rate_limits WHERE `key`=?');
    $row->execute([$key]);
    $r = $row->fetch();
    return $r && $r['count'] <= $limit;
}

// Body parser (capped at 32 KB)
function request_body(): array
{
    $raw = file_get_contents('php://input', length: 32768);
    if (!$raw)
        return [];
    $d = json_decode($raw, true);
    return is_array($d) ? $d : [];
}

// Logging
function log_slow(string $msg): void
{
    error_log('[PERSONA][' . REQUEST_ID . '] ' . $msg);
}
