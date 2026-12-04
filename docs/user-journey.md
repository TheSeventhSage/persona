# PERSONA user journey

## Stages

1. **pledge** — user accepts the honesty pledge
2. **intake** — user describes their real habits, picks areas, milestones, window
3. **test** — 21-day test; window enforced, no target easing, nightly proof
4. **assessment** — day 22; honest report, growth profile, bad-day protocol
5. **foundation** — unstable: 14 days; struggling: 21+ days; consistently growing: skip
6. **gate** — earned moment; choose role model, see honest price, commit
7. **main** — phase-based plan from role model stages; daily loop, weekly review, agent support

## Key rules enforced by the server

- Check-ins only inside the 3-hour window (or offline within 12h with correct device time)
- No target easing during the test
- Duplicate `client_id` is a no-op (safe retries)
- Proof quality multiplies score (specific 1.0, vague 0.5, contradicted 0.0)
- Day closes lazily on any request via `settle()`
- Scores, verdicts and profiles are never computed in the browser

## Growth profiles

| Profile | Criteria |
|---|---|
| consistently_growing | consistency >= 70%, week 3 >= week 1, bad days <= 2, no milestone 25+ pts below claim |
| struggling | consistency < 40%, OR every week falls, OR 5+ auto-closed days, OR any milestone 25+ pts below claim |
| unstable | everything else |
