<?php
declare(strict_types=1);

// Pure: level + score from milestone type, target, amount.

function level_compute(array $milestone, mixed $amount): array {
    $type   = $milestone['type'];
    $target = (float)$milestone['target'];
    $amt    = is_numeric($amount) ? (float)$amount : 0.0;

    if ($type === 'quantity') {
        return _level_quantity($target, $amt);
    }
    if ($type === 'time') {
        return _level_time($target, $amt);
    }
    if ($type === 'yesno') {
        return _level_yesno($amt);
    }
    if ($type === 'linecount') {
        return _level_linecount($target, $amt);
    }
    return ['level' => 'missed', 'score' => 0.0, 'stretch' => false];
}

function _level_quantity(float $target, float $amount): array {
    if ($target <= 0) {
        return ['level' => 'done', 'score' => 1.0, 'stretch' => false];
    }
    $ratio = $amount / $target;
    if ($ratio <= 0)    return ['level' => 'missed',   'score' => 0.0,              'stretch' => false];
    if ($ratio < 1.0)   return ['level' => 'partly',   'score' => min($ratio, 1.0), 'stretch' => false];
    if ($ratio < 1.25)  return ['level' => 'done',     'score' => 1.0,              'stretch' => false];
    return                     ['level' => 'did_more', 'score' => 1.0,              'stretch' => true];
}

function _level_time(float $target, float $amount): array {
    $diff = abs($target - $amount);
    if ($amount <= 0 && $target > 0) return ['level' => 'missed', 'score' => 0.0, 'stretch' => false];
    if ($target === 0.0) {
        // "no social media" style: amount = minutes spent (lower is better)
        return $amount === 0.0
            ? ['level' => 'done', 'score' => 1.0, 'stretch' => false]
            : ['level' => 'missed', 'score' => 0.0, 'stretch' => false];
    }
    if ($diff <= 10)  return ['level' => 'done',   'score' => 1.0, 'stretch' => false];
    if ($diff <= 30)  return ['level' => 'partly', 'score' => 0.5, 'stretch' => false];
    return                   ['level' => 'missed', 'score' => 0.0, 'stretch' => false];
}

function _level_yesno(float $amount): array {
    if ($amount >= 2) return ['level' => 'did_more', 'score' => 1.0, 'stretch' => true];
    if ($amount >= 1) return ['level' => 'done',     'score' => 1.0, 'stretch' => false];
    return                   ['level' => 'missed',   'score' => 0.0, 'stretch' => false];
}

function _level_linecount(float $target, float $amount): array {
    return _level_quantity($target, $amount);
}
