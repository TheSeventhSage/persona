# Design: Gate and main plan

## Overview

The gate and main plan sit on top of the foundation engine. They add role-model data, an estimate of the honest price, the journey map, phases built from role-model stages, a weekly review and extra tasks. Daily rules (window, levels, proof, closing) are reused unchanged.

## Role model data

`server/data/role_models.json` holds an array of archetypes. Each archetype has:

| Field | Meaning |
| --- | --- |
| `key`, `name`, `summary` | Identity shown in the picker |
| `areas` | Which of the six areas it serves |
| `stages[]` | Four stages, each with `name`, `years_min`, `years_max`, `weekly_hours`, `habits[]` (catalogue keys with targets), `sacrifices[]`, `failure`, `phase_goal` |

The three hackathon archetypes:

1. **The self-taught builder** (Skill, Mind): learns to code at night, ships small products, gets first users, builds a company.
2. **The disciplined scholar** (Mind, Discipline): reading and study habits that compound into expertise and teaching.
3. **The steady earner** (Money, Discipline): tracking, saving and skill growth that turn a salary into ownership.

Content is fictional and labelled as an archetype, never as a real person.

## Honest price

For each stage:

- `pace = consistency * profile_factor`, with profile factors of 1.0 for consistently growing, 0.8 for unstable and 0.6 for struggling.
- `hours_factor = min(1, free_hours / stage.weekly_hours)`.
- Range: `years_min / (pace * hours_factor)` to `years_max / (pace * hours_factor)`, rounded to half years.
- Hours gap: `stage.weekly_hours - free_hours` when positive.
- Give-ups: the stage's `sacrifices[]`.
- Adjustments: rules on life facts. For example, if the user has dependants or full-time work, any stage sacrifice marked `quit_job` becomes "keep your income until stage 2".

## Journey map

A single SVG view: the role model's four stages as a path along the top, the user's phases mirrored below, a "you are here" marker on the current phase, and stage years as ranges. This is the product's signature element alongside the daily arch.

## Phases

| Field | Meaning |
| --- | --- |
| `phases.type` | `main` |
| `phases.stage_index` | Role-model stage this phase mirrors |
| `phases.goal` | From the stage's `phase_goal` |
| `milestones` | From the stage's `habits[]`, adjusted to the user's targets, plus the bad-day minimum versions |

## Weekly review

Runs when seven main-plan days have closed since the last review. The scorecard is said versus did for those days. The single proposal is chosen by the first matching rule:

1. A milestone below 50%: swap in its minimum version for next week.
2. A milestone at did more on 5 or more days: raise its target by 20%.
3. Otherwise: no change, with a note of the strongest milestone.

Decisions are stored in `reviews` (user_id, week_start, scorecard JSON, proposal JSON, decision, decided_at).

## Extra tasks

The `tasks` table from the foundation engine, with entries keyed `t:<id>`. The `outside_focus` flag is set on the server from the user's areas. Tasks are excluded from verdicts and consistency, and limited to 5 per day.

## Stage transitions

`gate` becomes `main` on commit. A phase review passes when the phase's exit rule is met: 70% or more over the last 14 days and the phase goal confirmed by the user with proof.

## API routes

`role-models` (GET), `price` (GET with role model key), `commit`, `review-decide`, `task-add`, `task-remove`, `phase-review`.
