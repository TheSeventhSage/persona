# Design: Foundation engine

## Overview

A plain PHP JSON API and a Vite PWA. The server owns every rule. The client renders the `state` the server returns, queues changes when offline, runs the focus timer, and shows push notifications through its service worker. `steering/architecture.md` sets the rules for speed, accuracy and scale, and this design follows them.

A working prototype (v1.1, live at persona.mcrelish.com) already proved three hard parts on cPanel: enforcing the window on the server, Web Push in plain PHP with openssl, and the offline outbox. This build replaces it.

## Architecture

```
Phone (PWA)                                   Server (PHP)                        Outside
  views ─────────── JSON + token ──────────▶  api/index.php ─▶ handlers/*
  focus timer ─▶ views                                         │
  outbox ───────── replays with client_id ──▶                  ▼
  IndexedDB (last state)                       engine/* (pure functions)
  sw.js ◀── notification ── push service ◀──   worker: jobs (push, agent, rollups)
                                               scheduler: users.next_event_at
                                               MySQL ◀────────────────────────────  (read replicas later)
```

## Components

| Component | Responsibility |
| --- | --- |
| `server/bootstrap.php` | Config with defaults, `db_read()` and `db_write()`, JSON helpers, request id, rate limits, auth from `X-Auth-Token` |
| `server/catalog.php` | Areas, preset milestones (type, default target, unit, proof type, detail fields, minimum version), triggers |
| `engine/clock.php` | User-local now and today, the user's window, day over, `day_offset` |
| `engine/levels.php` | Level and score from milestone type, target and amount |
| `engine/proof.php` | Required details, vague rules, history checks |
| `engine/trust.php` | Verified, self-reported or flagged for each entry |
| `engine/predict.php` | Lock predictions at window open, calibration score |
| `engine/excuses.php` | Excuse capture rules and days lost per trigger |
| `engine/days.php` | Close a day: fill missed entries, verdict, score, trust share, update `phase_stats` |
| `engine/settle.php` | Close days from `users.settled_through` to today, advance phases |
| `engine/assessment.php` | Said versus did, weekly trend, calibration, trust share, top excuse, profile, bad-day protocol |
| `engine/foundation.php` | Start the path for a profile, track exit rules, extend when needed |
| `engine/schedule.php` | Compute `users.next_event_at` from the window, planned times and rescue |
| `server/worker.php` | Claim and run jobs with `SKIP LOCKED`, retry with backoff |
| `server/cron.php` | Every minute: the scheduler pass, then the worker for up to 50 seconds |
| `server/push.php` | VAPID keys in `server/vapid.json`, aes128gcm payload encryption, send |
| `handlers/*` | Auth, intake, intention, checkin, focus, day, assessment, theme, push, history, demo |
| `web/src/api.js` | Fetch wrapper, token, `ETag` handling, outbox with `client_id`, IndexedDB cache |
| `web/src/timer.js` | Focus timer, pauses on `visibilitychange`, posts the session when done |
| `web/src/theme.js` | Applies the single dark theme before first paint |
| `web/src/sw.js` | Precache shell, cache catalogue JSON, `push` and `notificationclick` |

## Data model

| Table | Key fields |
| --- | --- |
| `users` | name, email, password_hash, timezone, stage, pledged_at, life_facts JSON, window_start and window_end (local times), theme, mode, settled_through, next_event_at, rev, notice |
| `sessions` | user_id, token_hash, expires_at |
| `intake` | user_id, areas JSON, claims JSON, triggers JSON, locked_at |
| `if_then_plans` | user_id, trigger, plan |
| `milestones` | user_id, phase_id, catalog_key or null, title, area, type, target, unit, proof_type, detail_fields JSON, min_target, min_unit, planned_time (timed milestones), is_minimum, sort |
| `phases` | user_id, type, start_date, length_days, profile, exit_rule JSON, status |
| `phase_stats` | phase_id, days_closed, score_sum, per-milestone sums JSON, trust counts JSON, excuse counts JSON, predictions_yes, predictions_yes_kept |
| `predictions` | user_id, day, milestone_id, prediction, planned_time, locked_at |
| `focus_sessions` | user_id, day, milestone_id, started_at, ended_at, active_seconds, paused_seconds, client_id |
| `entries` | user_id, day, item_key, amount JSON, level, score, proof JSON, proof_quality, trust, auto, synced_late, edits, logged_at, client_at, client_id |
| `entry_history` | entry_id, previous row JSON, replaced_at |
| `excuses` | user_id, day, item_key, trigger |
| `days` | user_id, day, verdict, score, trust_verified, trust_self, trust_flagged, auto, closed_at |
| `assessments` | user_id, phase_id, report JSON, profile, created_at |
| `protocols` | user_id, minimum versions JSON, trigger change, accepted_at |
| `jobs` | type, payload JSON, run_at, attempts, locked_until, last_error |
| `push_subscriptions` | user_id, endpoint_hash, endpoint, p256dh, auth, last_ok_at |
| `notifications_sent` | user_id, day, kind |
| `rate_limits` | key, window_start, count |

Indexes as listed in `steering/architecture.md`.

## Key rules

**Levels.** Quantity: `ratio = amount / target`. Missed at 0, partly below 1, done from 1 to 1.24, did more from 1.25. Score `min(ratio, 1)`. Time: `ratio = minutes / target`, with the same bands and score as quantity. Yes-or-no: done 1, missed 0, did more at 2 or more. Line count: lines in proof against target.

**Proof quality and trust.** Specific proof multiplies the score by 1, vague by 0.5, and contradicted by 0 until the user explains it, after which it counts as vague. Trust is verified for app-sourced proof (a focus session), self-reported for specific typed proof, and flagged for vague or contradicted proof.

**Calibration.** Over a phase: yes predictions that ended done or did more, divided by all yes predictions. Shown per milestone and overall.

**Day verdict.** The average of milestone scores. Exceeded when every milestone is fully done with specific or verified proof and one is did more. Complete when all are fully done. Partial from 0.45. Weak above 0. Missed at 0. Extra tasks never count.

**Window.** Chosen at intake as a 3-hour block. The suggestion starts from the best time of day and moves 1 hour earlier when "Late nights" is a trigger. Locked for the test.

**Timed milestones.** Intake asks a start time for each timed milestone, stored in `milestones.planned_time`. It must let the session end before the window closes. The morning promise pre-fills it into `predictions.planned_time`, where the user may change it for the day. `focus-start` accepts a session from 15 minutes before the planned time until window close. At check-in, the server totals that day's `focus_sessions` active minutes as the amount and marks the entry verified. Existing databases add the column with `database/migrations/001_milestone_planned_time.sql`.

**Growth profile.** As in Requirement 7, checked in this order: struggling, consistently growing, then unstable.

**Bad days.** A score below half the test average. Shared factors counted across bad days: weekday, excuses logged, and a missed check-in the night before. The proposed protocol uses each milestone's minimum version.

## Scheduling

`engine/schedule.php` sets `users.next_event_at` to the earliest of: planned-time reminders, window open, rescue (30 minutes before close), window close, and the next morning's intention prompt. The scheduler queues a job for each due user and moves `next_event_at` forward. `notifications_sent` keeps each kind to once a day.

## API routes

`register`, `login`, `logout`, `state` (GET, ETag), `history` (GET, paged), `pledge`, `intake`, `intention`, `focus-start`, `focus-end`, `checkin`, `excuse`, `close-day`, `protocol-accept`, `assessment-accept`, `theme`, `push-subscribe`, `push-unsubscribe`, `push-test`, `health`, `demo-seed`, `demo-next-day`. Every mutation needs a `client_id`. Everything except `register`, `login` and `health` needs a token and runs `settle` first.

## State shape

`user` (including theme and mode), `today`, `tomorrow`, `window`, `phase`, `phase_stats`, `milestones`, `if_then_plans`, `predictions` for today, `entries` and `days` for the last 21 days, `pending_excuses`, `assessment`, `protocol`, `push`, `catalog_version`, `demo`.

## Error handling

Every failure is a plain sentence the user can act on, such as "Check-in opens at 8 PM." Unknown errors are logged with the request id and return a generic message with status 500.

## Security

Passwords with `password_hash`. Tokens are 32 random bytes, stored as SHA-256. Prepared statements everywhere. `server/` lives outside the web root. Rate limits per token and IP. Demo routes return 404 unless demo mode is on.
