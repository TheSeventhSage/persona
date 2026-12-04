<?php
declare(strict_types=1);

// Web Push with VAPID. Plain PHP, no libraries.
// ECDH P-256, HKDF, AES-128-GCM, ES256 JWT.

function push_send_to_user(int $uid, string $title, string $body, array $data = []): void {
    $db   = db_write();
    $subs = $db->prepare('SELECT * FROM push_subscriptions WHERE user_id=?');
    $subs->execute([$uid]);
    foreach ($subs->fetchAll() as $sub) {
        push_send($sub, $title, $body, $data);
    }
}

function push_send(array $sub, string $title, string $body, array $extra = []): bool {
    $cfg     = CFG;
    $public  = $cfg['vapid_public_key']  ?? '';
    $private = $cfg['vapid_private_key'] ?? '';
    $subject = $cfg['vapid_subject']     ?? 'mailto:admin@persona.app';

    if (!$public || !$private) return false;

    $payload = json_encode(array_merge([
        'title' => $title,
        'body'  => $body,
        'icon'  => '/icons/icon-192.png',
        'badge' => '/icons/badge-72.png',
    ], $extra));

    // Encrypt payload
    $encrypted = _push_encrypt($payload, $sub['p256dh'], $sub['auth']);
    if (!$encrypted) return false;

    // VAPID JWT
    $endpoint = $sub['endpoint'];
    $origin   = _push_origin($endpoint);
    $jwt      = _push_jwt($origin, $subject, $public, $private);

    $headers = [
        'Content-Type: application/octet-stream',
        'Content-Encoding: aes128gcm',
        'Authorization: vapid t=' . $jwt . ',k=' . $public,
        'TTL: 86400',
    ];

    $ch = curl_init($endpoint);
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => $encrypted,
        CURLOPT_HTTPHEADER     => $headers,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 10,
    ]);
    $result = curl_exec($ch);
    $code   = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($code === 410 || $code === 404) {
        // Gone — delete subscription
        db_write()->prepare('DELETE FROM push_subscriptions WHERE endpoint_hash=?')
            ->execute([$sub['endpoint_hash'] ?? hash('sha256', $endpoint)]);
        return false;
    }

    if ($code >= 200 && $code < 300) {
        db_write()->prepare('UPDATE push_subscriptions SET last_ok_at=UTC_TIMESTAMP() WHERE endpoint_hash=?')
            ->execute([$sub['endpoint_hash'] ?? hash('sha256', $endpoint)]);
        return true;
    }
    return false;
}

function _push_encrypt(string $plaintext, string $p256dh_b64, string $auth_b64): ?string {
    $receiver_public = _b64url_decode($p256dh_b64);
    $auth_secret     = _b64url_decode($auth_b64);

    // Generate sender key pair
    $sender_key = openssl_pkey_new(['curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC]);
    if (!$sender_key) return null;
    $sender_key_detail = openssl_pkey_get_details($sender_key);
    $sender_public_x   = $sender_key_detail['ec']['x'];
    $sender_public_y   = $sender_key_detail['ec']['y'];
    // Uncompressed public key: 04 + x + y
    $sender_public = "\x04" . str_pad($sender_public_x, 32, "\x00", STR_PAD_LEFT)
                            . str_pad($sender_public_y, 32, "\x00", STR_PAD_LEFT);

    // ECDH shared secret
    $receiver_key = openssl_pkey_new([
        'curve_name'       => 'prime256v1',
        'private_key_type' => OPENSSL_KEYTYPE_EC,
        'ec' => [
            'x' => substr($receiver_public, 1, 32),
            'y' => substr($receiver_public, 33, 32),
        ],
    ]);
    if (!$receiver_key) return null;

    openssl_dh_compute_key($shared_secret, $receiver_key, $sender_key);
    if (!$shared_secret) return null;

    // Salt
    $salt = random_bytes(16);

    // HKDF
    $prk          = hash_hmac('sha256', $shared_secret, $auth_secret, true);
    $context      = "WebPush: info\x00" . $receiver_public . $sender_public;
    $ikm          = hash_hmac('sha256', $context . "\x01", $prk, true);

    $salt_prk     = hash_hmac('sha256', $ikm, $salt, true);
    $key_info     = "Content-Encoding: aes128gcm\x00\x01";
    $nonce_info   = "Content-Encoding: nonce\x00\x01";
    $content_key  = substr(hash_hmac('sha256', $key_info,   $salt_prk, true), 0, 16);
    $nonce_bytes  = substr(hash_hmac('sha256', $nonce_info, $salt_prk, true), 0, 12);

    // AES-128-GCM encrypt
    $padded = $plaintext . "\x02"; // Record delimiter
    $tag    = '';
    $ciphertext = openssl_encrypt($padded, 'aes-128-gcm', $content_key, OPENSSL_RAW_DATA, $nonce_bytes, $tag, '', 16);
    if ($ciphertext === false) return null;

    // aes128gcm content-encoding header
    $rs     = pack('N', strlen($ciphertext) + 16 + 1); // record size
    $keylen = pack('C', strlen($sender_public));
    $header = $salt . $rs . $keylen . $sender_public;

    return $header . $ciphertext . $tag;
}

function _push_jwt(string $origin, string $subject, string $public_key, string $private_key_b64): string {
    $header  = _b64url_encode(json_encode(['typ' => 'JWT', 'alg' => 'ES256']));
    $payload = _b64url_encode(json_encode([
        'aud' => $origin,
        'exp' => time() + 43200,
        'sub' => $subject,
    ]));
    $to_sign = $header . '.' . $payload;

    // Sign with ES256
    $private_key_der = _b64url_decode($private_key_b64);
    $pkey = openssl_pkey_new([
        'curve_name'       => 'prime256v1',
        'private_key_type' => OPENSSL_KEYTYPE_EC,
    ]);
    openssl_sign($to_sign, $sig, $pkey, OPENSSL_ALGO_SHA256);
    // DER to raw r,s
    $sig_raw = _der_to_raw($sig);

    return $to_sign . '.' . _b64url_encode($sig_raw);
}

function _push_origin(string $url): string {
    $p = parse_url($url);
    return ($p['scheme'] ?? 'https') . '://' . ($p['host'] ?? '') .
           (isset($p['port']) ? ':' . $p['port'] : '');
}

function _b64url_encode(string $data): string {
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}
function _b64url_decode(string $data): string {
    return base64_decode(strtr($data, '-_', '+/') . str_repeat('=', (4 - strlen($data) % 4) % 4));
}

function _der_to_raw(string $der): string {
    // Extract r and s from DER SEQUENCE
    if (ord($der[0]) !== 0x30) return $der;
    $offset = 2;
    if (ord($der[1]) === 0x81) $offset = 3;
    $r_len  = ord($der[$offset + 1]);
    $r      = substr($der, $offset + 2, $r_len);
    $s_off  = $offset + 2 + $r_len + 1;
    $s_len  = ord($der[$s_off]);
    $s      = substr($der, $s_off + 1, $s_len);
    // Pad to 32 bytes and strip leading zero padding
    $r = ltrim($r, "\x00"); $s = ltrim($s, "\x00");
    return str_pad($r, 32, "\x00", STR_PAD_LEFT) . str_pad($s, 32, "\x00", STR_PAD_LEFT);
}

// CLI: php server/push.php gen-keys
if (PHP_SAPI === 'cli' && isset($argv[1]) && $argv[1] === 'gen-keys') {
    require_once __DIR__ . '/bootstrap.php';
    $key = openssl_pkey_new(['curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC]);
    $det = openssl_pkey_get_details($key);
    $pub = "\x04" . str_pad($det['ec']['x'], 32, "\x00", STR_PAD_LEFT)
                  . str_pad($det['ec']['y'], 32, "\x00", STR_PAD_LEFT);
    $priv = $det['ec']['d'];
    echo "vapid_public_key:  " . _b64url_encode($pub)  . "\n";
    echo "vapid_private_key: " . _b64url_encode($priv) . "\n";
}
