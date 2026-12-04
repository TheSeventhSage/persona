# Tasks: Accountability agent

- [ ] 1. LLM client and config
  - `server/agent/client.php`, config keys for provider, model, key, timeout and daily turn limit
  - _Requirements: 6.1, 6.3, 6.4_

- [ ] 2. Record summary and prompt
  - `server/agent/summary.php` and `server/agent/prompt.php` with voice and safety rules
  - _Requirements: 1.2, 1.3, 1.4, 1.5, 6.2_

- [ ] 3. Chat route and history
  - Routes `agent-send` and `agent-history`, `agent_messages` table
  - _Requirements: 1.1, 1.2, 6.4_

- [ ] 4. Proposals
  - `proposals` table, parsing, `proposal-decide`, apply through engine functions
  - _Requirements: 2.1 to 2.5_

- [ ] 5. Chat screen
  - Chat view, proposal cards with Accept and Decline, offline draft, limit message
  - _Requirements: 1.1, 1.6, 2.1, 6.3_

- [ ] 6. Slip handling
  - One, two and three-miss responses, `slip_answers`
  - _Requirements: 4.1 to 4.4_

- [ ] 7. Smart notifications
  - Trigger nudge, two-miss check, daily cap in `cron.php`
  - _Requirements: 3.1 to 3.4_

- [ ] 8. Rejuvenation program
  - `programs` table, offer, 7-day flow, exit and resume
  - _Requirements: 5.1 to 5.5_
