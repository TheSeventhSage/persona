<?php
declare(strict_types=1);

// Pure: proof quality checks.

$STOCK_WORDS = ['done', 'yes', 'ok', 'completed', 'finished', 'did it', 'yep', 'yup', 'sure', 'fine'];

function proof_check(array $milestone, array $proof_data, array $past_entries): string {
    // Returns 'specific', 'vague', or 'contradicted'
    $fields = $milestone['detail_fields'] ?? [];

    // Check required fields
    foreach ($fields as $f) {
        if (!($f['required'] ?? false)) continue;
        $val = trim((string)($proof_data[$f['key']] ?? ''));
        if ($val === '') return 'vague';
        if (_is_stock($val)) return 'vague';
        if (strlen($val) < 3) return 'vague';
    }

    // Free text under 15 chars counts as vague
    $main_text = _main_text($proof_data, $fields);
    if ($main_text !== '' && strlen($main_text) < 15) return 'vague';
    if ($main_text !== '' && _is_stock($main_text))   return 'vague';

    // History checks for reading (page numbers must advance)
    if ($milestone['catalog_key'] === 'reading') {
        $from = (int)($proof_data['page_from'] ?? 0);
        $to   = (int)($proof_data['page_to']   ?? 0);
        if ($to < $from) return 'contradicted';
        foreach ($past_entries as $e) {
            $old = is_string($e['proof']) ? json_decode($e['proof'], true) : ($e['proof'] ?? []);
            if (!is_array($old)) continue;
            $old_to = (int)($old['page_to'] ?? 0);
            if ($old_to > 0 && $from < $old_to && $e['level'] !== 'missed') return 'contradicted';
        }
    }

    // Duplicate free-text check
    if ($main_text !== '') {
        foreach ($past_entries as $e) {
            $old = is_string($e['proof']) ? json_decode($e['proof'], true) : ($e['proof'] ?? []);
            if (!is_array($old)) continue;
            $old_text = _main_text($old, $fields);
            if ($old_text !== '' && strtolower($old_text) === strtolower($main_text)) return 'contradicted';
        }
    }

    return 'specific';
}

function _main_text(array $proof, array $fields): string {
    // Pick the first long text field as the main text for dup checks
    foreach ($fields as $f) {
        $val = trim((string)($proof[$f['key']] ?? ''));
        if (strlen($val) >= 15) return $val;
    }
    return trim((string)($proof['text'] ?? ''));
}

function _is_stock(string $val): bool {
    global $STOCK_WORDS;
    return in_array(strtolower($val), $STOCK_WORDS, true);
}

function proof_quality_to_score_multiplier(string $quality): float {
    return match($quality) {
        'specific'      => 1.0,
        'vague'         => 0.5,
        'contradicted'  => 0.0,
        default         => 1.0,
    };
}
