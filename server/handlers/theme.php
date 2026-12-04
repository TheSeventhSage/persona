<?php
declare(strict_types=1);

function handle_theme(): void {
    $user  = auth_user();
    $b     = request_body();
    $uid   = (int)$user['id'];
    $theme = $b['theme'] ?? 'premium';
    $mode  = $b['mode']  ?? 'auto';
    $valid_themes = ['premium', 'calm', 'mirror'];
    $valid_modes  = ['auto', 'light', 'dark'];
    if (!in_array($theme, $valid_themes, true)) $theme = 'premium';
    if (!in_array($mode,  $valid_modes,  true)) $mode  = 'auto';
    db_write()->prepare('UPDATE users SET theme=?,mode=?,rev=rev+1 WHERE id=?')->execute([$theme, $mode, $uid]);
    json_out(['ok' => true, 'theme' => $theme, 'mode' => $mode]);
}
