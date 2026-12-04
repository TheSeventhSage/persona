<?php
// Copy to config.php and fill in real values. Never commit config.php.

return [
    'db_host'     => '127.0.0.1',
    'db_port'     => 3306,
    'db_name'     => 'persona',
    'db_user'     => 'root',
    'db_pass'     => '',

    // Set to true only in development or demo
    'demo_mode'        => false,
    'window_always_open' => false,
    'day_offset'       => 0, // shift today by N days for demo

    // AI agent
    'llm_provider' => 'openai',  // openai | anthropic | openrouter
    'llm_model'    => 'gpt-4o-mini',
    'llm_key'      => '',
    'llm_timeout'  => 30,
    'agent_turns_per_day' => 20,

    // Web Push VAPID - generate with: php server/push.php gen-keys
    'vapid_subject'    => 'mailto:admin@persona.app',
    'vapid_public_key' => '',
    'vapid_private_key' => '',

    // Rate limits
    'rate_general'  => 60,  // per minute
    'rate_login'    => 5,   // per minute
];
