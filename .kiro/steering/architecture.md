---
inclusion: always
---

# Architecture for speed, accuracy and scale

PERSONA ships on cPanel for the hackathon, but every part is built so it can move to a VPS or cloud behind a load balancer without a rewrite. These rules are not optional.

## 1. Stateless API

- No PHP sessions and no state in local files at request time. Any number of API servers can serve any request.
- Auth tokens live in the database (later Redis), looked up by SHA-256 hash.
- Config comes from `server/config.php` only, so each environment differs by config alone.

## 2. Constant work per request

- `users.settled_through` (a date) records how far a user's days are closed. Settle only from that date to today, never from the start of a phase. A normal request settles nothing or one day.
- Day results are written once, at close, to `days` (score, verdict, trust share). Phase and test figures are kept in `phase_stats`, updated in the same transaction that closes a day. Assessments, progress and insights read these rollups, never raw entries in bulk.
- `users.rev` increments on every change to that user's data.

## 3. Small, cacheable state

- `state` returns only what the app needs now: the user, the window, the current phase, today and tomorrow, the last 21 days of `days`, the current phase's `phase_stats`, and open proposals.
- History is paged: `history?before=<date>&limit=30`.
- `state` answers with an `ETag` of `users.rev`. The client sends `If-None-Match`, and an unchanged state returns `304` with no body.
- The catalogue and role models are versioned static JSON, cached by the service worker.

## 4. Background work goes through a job queue

- `jobs` table: `type`, `payload` JSON, `run_at`, `attempts`, `locked_until`, `last_error`. Workers claim jobs with `SELECT … FOR UPDATE SKIP LOCKED` (MySQL 8 or MariaDB 10.6+).
- Push sends, agent replies, nightly rollups and notification scheduling are jobs. On cPanel, `cron.php` runs a worker for up to 50 seconds each minute. On a VPS, the same worker runs under a process supervisor.
- Failed jobs retry with backoff, up to 5 attempts, then stay for inspection.

## 5. Scheduling that scales with users, not with time

- Each user has `next_event_at` (UTC), the next moment something should happen for them: window open, rescue, window close or a morning brief. It is indexed.
- The scheduler selects `WHERE next_event_at <= NOW() ORDER BY next_event_at LIMIT 500`, queues the work, then sets each user's next event. It never scans all users.
- Event times are calculated from the user's timezone each time, so daylight-saving changes stay correct.

## 6. Accurate by construction

- The rules engine is pure functions: they take data in and return results, with no database or clock calls inside. Handlers load data, call the engine, then save the results in one transaction.
- The server is the only clock. Device time is used only to judge offline check-ins, under the offline rules in `tech.md`.
- Every mutation carries a client-generated `client_id` (UUID). A unique key on `(user_id, client_id)` makes retries and outbox replays safe: the same request applied twice changes nothing.
- Scores and verdicts are never calculated in the browser.

## 7. Database

- InnoDB, `utf8mb4`, UTC `DATETIME` columns.
- Required indexes: `entries (user_id, day)`, `entries (user_id, client_id)` unique, `days (user_id, day)` primary, `phase_stats (phase_id)`, `sessions (token_hash)` unique, `users (next_event_at)`, `jobs (run_at, locked_until)`, `push_subscriptions (user_id)`, `notifications_sent (user_id, day, kind)` primary.
- `db_read()` and `db_write()` helpers from the start, so read replicas can be added by config.
- No request reads another user's data. Organisation features later go through their own queries.
- `entries` is the largest table. Its design allows monthly partitioning later.

## 8. Limits and protection

- Rate limits per token and per IP: 60 requests a minute generally, 5 login attempts a minute, agent turns per day from config.
- Request bodies are capped at 32 KB. Proof text is capped at 500 characters.
- Every response sets `Cache-Control` explicitly: `no-store` for the API, long-lived and immutable for hashed static assets.

## 9. Frontend performance budget

- First load under 80 KB of JavaScript and 30 KB of CSS, compressed. Each view is a dynamic import.
- Fonts are self-hosted and subset at build time. No runtime calls to font CDNs.
- The last good `state` is kept in IndexedDB and drawn at once on open, then refreshed in the background.
- Optimistic UI for check-ins, with a clear "waiting to sync" state.
- Targets on a mid-range Android phone over 3G: usable in under 2 seconds, every tap answered within 100 ms, Lighthouse PWA and performance scores of 90 or more.

## 10. Observability

- Every request gets a request id, returned in an `X-Request-Id` header and written to every log line.
- `api/index.php?r=health` checks the database and the job queue's age.
- Log slow queries over 200 ms.

## 11. The path off cPanel

When load requires it: put Cloudflare in front for static assets, move the database to managed MySQL, run PHP-FPM behind Nginx on two or more VPS nodes, move sessions and rate limits to Redis, and run the worker under a supervisor. None of this needs code changes beyond config.
