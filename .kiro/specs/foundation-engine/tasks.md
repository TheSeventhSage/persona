# Tasks: Foundation engine

- [ ] 1. Project setup
  - Create `vite.config.js` with root `web`, output to `dist`, `/api` proxied to `127.0.0.1:8080`, and `vite-plugin-pwa` using injectManifest with `web/src/sw.js`
  - Create `server/config.sample.php`, `server/bootstrap.php` with `db_read()`, `db_write()`, request id and rate limits, and `api/index.php`
  - Write `database/schema.sql` with every table and index from the design
  - _Requirements: 1.1, 19.1_

- [ ] 2. Themes and tokens
  - `web/src/styles/tokens.css` with the Premium, Calm and Mirror themes in light and dark, taken from the design canvas
  - `web/src/theme.js`, an early theme script in `index.html`, and route `theme`
  - _Requirements: 18.1 to 18.4_

- [ ] 3. Catalogue
  - Six areas, twelve preset milestones with type, target, unit, proof type, detail fields and minimum version, and the trigger list
  - _Requirements: 2.3, 2.7, 2.12, 3.1, 4.1, 8.4_

- [ ] 4. Auth and pledge
  - Routes `register`, `login`, `logout`, `pledge`; hashed tokens
  - _Requirements: 1.2 to 1.5_

- [ ] 5. Clock, window and scheduling
  - `engine/clock.php`, `engine/schedule.php`, `users.next_event_at`
  - _Requirements: 5.1, 5.6, 12.1_

- [ ] 6. Intake flow
  - Route `intake`; one-question screens with a fixed step count, if-then plans, custom milestones, proof type shown, window suggestion, baseline on the summary
  - _Requirements: 2.1 to 2.13, 5.6_

- [ ] 7. Levels, proof and trust
  - `engine/levels.php`, `engine/proof.php`, `engine/trust.php` as pure functions
  - _Requirements: 3.1 to 3.7, 4.1 to 4.3, 15.1 to 15.4_

- [ ] 8. Morning intention
  - Route `intention`, `engine/predict.php`, the intention screen, planned-time reminders
  - _Requirements: 13.1 to 13.4_

- [ ] 9. Focus timer
  - `web/src/timer.js`, routes `focus-start` and `focus-end`, verified entries from sessions
  - _Requirements: 14.1 to 14.3, 15.2_

- [ ] 10. Check-in, edits and excuses
  - Route `checkin` with window enforcement, `client_id`, proof quality, trust, edit history and offline acceptance; route `excuse`
  - Check-in bottom sheet: amount first, then proof fields, then the excuse picker for misses
  - _Requirements: 4.4, 4.5, 5.1, 11.3, 11.4, 16.1, 16.2, 19.1_

- [ ] 11. Day closing, rollups and settle
  - `engine/days.php` updating `phase_stats`, `engine/settle.php` from `settled_through`, route `close-day`
  - _Requirements: 5.2 to 5.5, 16.3_

- [ ] 12. Test phase and Today screen
  - 21-day phase with no target easing, Today view with the daily ring and 21-day path
  - _Requirements: 6.1 to 6.5_

- [ ] 13. Jobs, worker and push
  - `jobs` table, `server/worker.php`, `server/cron.php`, `server/push.php`, push routes, service worker handlers, reminder toggle
  - _Requirements: 10.1 to 10.6_

- [ ] 14. Rescue
  - Rescue job 30 minutes before close, test wording versus minimum-version wording
  - _Requirements: 17.1 to 17.3_

- [ ] 15. Assessment
  - `engine/assessment.php` with calibration, trust share and top excuse; assessment view; `protocol-accept` and `assessment-accept`
  - _Requirements: 7.1 to 7.7, 8.1 to 8.5_

- [ ] 16. Foundation paths
  - `engine/foundation.php`, foundation views for unstable and struggling
  - _Requirements: 9.1 to 9.6_

- [ ] 17. Fast, reliable state
  - `ETag` and 304 on `state`, paged `history`, IndexedDB cache drawn on open, outbox replays with `client_id`
  - _Requirements: 11.1 to 11.4, 19.1 to 19.4_

- [ ] 18. Progress views
  - Said versus did, calendar of verdicts with trust marks, day detail with proof and edit history
  - _Requirements: 7.1, 4.5, 15.5_

- [ ] 19. Demo mode
  - Routes `demo-seed` and `demo-next-day`, seeded accounts at each stage, demo controls sheet
  - _Requirements: 12.1 to 12.3_
