<?php
declare(strict_types=1);

// Pure: calibration score from prediction vs result.

function predict_calibration(array $predictions, array $entries_map): array {
    // predictions: [{milestone_id, prediction, ...}]
    // entries_map: milestone_id => entry row
    $yes_total = 0;
    $yes_kept  = 0;
    $per = [];

    foreach ($predictions as $p) {
        $mid   = $p['milestone_id'];
        $entry = $entries_map[$mid] ?? null;
        $level = $entry['level'] ?? 'missed';
        $kept  = in_array($level, ['done', 'did_more'], true);

        if ($p['prediction'] === 'yes') {
            $yes_total++;
            if ($kept) $yes_kept++;
        }
        $per[$mid] = [
            'prediction' => $p['prediction'],
            'level'      => $level,
            'kept'       => $kept && $p['prediction'] === 'yes',
        ];
    }

    $score = $yes_total > 0 ? round($yes_kept / $yes_total, 4) : null;
    return ['score' => $score, 'yes_total' => $yes_total, 'yes_kept' => $yes_kept, 'per' => $per];
}
