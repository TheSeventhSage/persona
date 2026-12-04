<?php
declare(strict_types=1);

// One HTTP call to the configured LLM provider.
function agent_call(string $system_prompt, array $messages): array {
    $cfg     = CFG;
    $provider = $cfg['llm_provider'] ?? 'openai';
    $model    = $cfg['llm_model']    ?? 'gpt-4o-mini';
    $key      = $cfg['llm_key']      ?? '';
    $timeout  = (int)($cfg['llm_timeout'] ?? 30);

    $payload = match($provider) {
        'anthropic' => _anthropic_payload($system_prompt, $messages, $model),
        default     => _openai_payload($system_prompt, $messages, $model),
    };

    $url = match($provider) {
        'anthropic'  => 'https://api.anthropic.com/v1/messages',
        'openrouter' => 'https://openrouter.ai/api/v1/chat/completions',
        default      => 'https://api.openai.com/v1/chat/completions',
    };

    $headers = ["Content-Type: application/json"];
    if ($provider === 'anthropic') {
        $headers[] = "x-api-key: $key";
        $headers[] = "anthropic-version: 2023-06-01";
    } else {
        $headers[] = "Authorization: Bearer $key";
    }

    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => json_encode($payload),
        CURLOPT_HTTPHEADER     => $headers,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => $timeout,
        CURLOPT_CONNECTTIMEOUT => 10,
    ]);
    $raw  = curl_exec($ch);
    $err  = curl_error($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($err || !$raw) {
        return ['error' => 'connection', 'message' => null];
    }
    $data = json_decode($raw, true);
    if ($code >= 400) {
        return ['error' => 'api', 'message' => null];
    }

    $text = match($provider) {
        'anthropic' => $data['content'][0]['text'] ?? '',
        default     => $data['choices'][0]['message']['content'] ?? '',
    };

    // Parse JSON reply
    $parsed = json_decode($text, true);
    if (is_array($parsed) && isset($parsed['message'])) {
        return ['message' => $parsed['message'], 'proposal' => $parsed['proposal'] ?? null, 'error' => null];
    }
    return ['message' => $text, 'proposal' => null, 'error' => null];
}

function _openai_payload(string $system, array $messages, string $model): array {
    $msgs = [['role' => 'system', 'content' => $system]];
    foreach ($messages as $m) {
        $msgs[] = ['role' => $m['role'] === 'agent' ? 'assistant' : 'user', 'content' => $m['body']];
    }
    return ['model' => $model, 'messages' => $msgs, 'max_tokens' => 300, 'temperature' => 0.7,
            'response_format' => ['type' => 'json_object']];
}

function _anthropic_payload(string $system, array $messages, string $model): array {
    $msgs = [];
    foreach ($messages as $m) {
        $msgs[] = ['role' => $m['role'] === 'agent' ? 'assistant' : 'user', 'content' => $m['body']];
    }
    return ['model' => $model, 'max_tokens' => 300, 'system' => $system, 'messages' => $msgs];
}
