# Design: Accountability agent

## Overview

The agent is a server-side loop that runs as jobs, so slow model calls never hold a web request. Each turn, PHP builds a record summary, sends it with the conversation to the configured LLM, and parses a reply that may include one structured proposal. Proposals are stored and only applied when the user accepts them. Smart notifications come from rules in `cron.php`, with wording from the record.

## Components

| Component | Responsibility |
| --- | --- |
| `server/agent/client.php` | One HTTP call to the configured provider with `curl`. Provider, model, key, timeout and daily turn limit come from config |
| `server/agent/summary.php` | Compact record summary: stage, profile, consistency, last 14 day verdicts, misses in a row, breakers, protocol, milestones and targets |
| `server/agent/prompt.php` | System prompt with PERSONA's voice rules, safety rule, and the proposal format |
| `server/agent/proposals.php` | Validate, store, accept or decline proposals and apply accepted ones through engine functions |
| `server/handlers/agent.php` | Routes `agent-send`, `agent-history`, `proposal-decide` |
| `server/cron.php` | Trigger nudges, two-miss check-ins, rejuvenation offers |
| `web/src/views/chat.js` | Chat screen with proposal cards |

## Reply format

The model is asked to reply in JSON: `{ "message": "...", "proposal": null | { "kind": "...", "details": {...}, "reason": "..." } }`. If parsing fails, the raw text is shown as the message and no proposal is stored.

Proposal kinds: `minimum_version` (milestone, days), `target_change` (milestone, new target), `new_stream` (type: milestone, recovery_plan or focus_change, details), `rejuvenation`.

## Data model

| Table | Key fields |
| --- | --- |
| `agent_messages` | user_id, role (`user`, `agent`), body, created_at |
| `proposals` | user_id, source (`agent`, `review`, `system`), kind, details JSON, reason, status (`open`, `accepted`, `declined`, `expired`), decided_at |
| `programs` | user_id, kind (`rejuvenation`), start_date, length_days, status |
| `slip_answers` | user_id, day, answer |

## Voice rules (system prompt)

- Facts from the record first, then one question or one suggestion.
- Under 60 words per reply.
- No shaming, no flattery, no promises, no em dashes.
- Never claims to have changed the plan. Changes only happen through proposals.
- On crisis signals: stop coaching, respond with care, point to local emergency help.

## Notification rules

| Rule | When | Message source |
| --- | --- | --- |
| Trigger nudge | Morning of a weekday with 2 or more past bad days | Template filled from record |
| Two-miss check | Morning after the second missed day in a row | Template, opens chat |
| Rejuvenation offer | After 7 stalled main-plan days | Proposal created, notification links to it |

Every rule is sent at most once per day and counted toward the daily cap of three.

## Rejuvenation program

A `programs` row pauses phase scoring for 7 days. Milestones switch to minimum versions and the chat opens a short daily reflection. Exit at 5 logged days. The phase resumes with the same day count it had before.

## Error handling

Provider timeouts or errors return "PERSONA couldn't answer just now. Your message is saved. Try again." The message is stored either way. If the daily turn limit is hit: "You've reached today's chat limit. It resets tomorrow."
