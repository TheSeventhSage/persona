---
inclusion: always
---

# Tech

## Stack

- **Scale rules:** `architecture.md` governs performance, accuracy and scaling. Read it before any backend or data change.
- **Backend:** plain PHP 8.1 (cPanel `ea-php81`), MySQL 8 or MariaDB 10.6+ through PDO (both are needed for `SKIP LOCKED`). No framework. No Composer. Any third-party PHP library is copied in as files under `server/lib/`.
- **Frontend:** Vite with vanilla JavaScript ES modules and plain CSS with custom properties. No UI framework.
- **PWA:** `vite-plugin-pwa` (injectManifest strategy, so the service worker can handle `push` and `notificationclick`), `workbox-window` for registration.
- **Push:** Web Push with VAPID, implemented in plain PHP using `openssl` (ECDH P-256, HKDF, AES-128-GCM, ES256 JWT) and `curl`. No push libraries.
- **AI agent:** one HTTP call per turn to a configurable LLM provider from PHP. Provider, model and key live in `server/config.php`. The browser never sees the key.
- **Scheduling:** a cPanel cron job runs `server/cron.php` every minute: a scheduler pass over `users.next_event_at`, then the job worker. The app must also work without cron, so days close and phases advance lazily whenever a user's data is requested.
- **Hosting:** cPanel shared hosting at persona.mcrelish.com, served over HTTPS.

## Commands

- `npm install` installs the frontend toolchain.
- `npm run dev` starts Vite. It proxies `/api` to the PHP server.
- `npm run api` starts PHP's built-in server for the API on port 8080.
- `npm run build` builds the PWA into `dist/`.

## API conventions

- One entry point: `api/index.php?r=<route>`. JSON in, JSON out.
- Auth token in the `X-Auth-Token` header. Shared hosts strip `Authorization`, so never rely on it.
- Errors: HTTP status plus `{ "error": "<plain sentence telling the user what to do>" }`.
- Mutations return the full updated `state` so the client never computes truth on its own.

## Rules the code must follow

- The server is the source of truth for every rule: the check-in window, levels, proof quality, day closing, profiles and phase changes. The client only displays and queues.
- Store times in UTC. Compute days, windows and verdicts in the user's own timezone.
- Prepared statements only. MySQL transactions for every multi-table write.
- Never delete records. Edits keep history with timestamps.
- Offline check-ins carry the device time. Accept them only if that time falls inside that day's window and they arrive within 12 hours, and mark them as synced late.
- Config holds dev switches: `window_always_open` and `day_offset`. Demo mode builds on these.
- Comments: only when truly needed, never longer than 5 words, never beginner-style explanations.
- No em dashes in any UI copy or docs. Use commas, periods or shorter sentences.
