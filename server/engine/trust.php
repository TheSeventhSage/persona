<?php
declare(strict_types=1);

// Pure: assign trust mark to an entry.

function trust_mark(array $entry, ?array $focus_session = null): string {
    if ($focus_session && isset($focus_session['ended_at'])) return 'verified';
    $q = $entry['proof_quality'] ?? 'flagged';
    if ($q === 'specific')     return 'self_reported';
    return 'flagged';
}
