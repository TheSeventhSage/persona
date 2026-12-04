# Requirements: Accountability agent

## Introduction

PERSONA itself is the user's accountability partner. An in-app agent reads the user's record, sends smart notifications, talks with the user about what is blocking them, and proposes changes that the user accepts or declines. It is a mentor, not a judge. It never changes the plan on its own.

## Requirement 1: Conversation

**User story:** As a user, I want to talk to PERSONA about why I am not progressing, so that I get help that fits my situation.

#### Acceptance criteria

1. THE SYSTEM SHALL provide a chat screen available from the test stage onward. During the test, the agent listens and records but proposes no changes to milestones or targets.
2. WHEN the user sends a message THE SYSTEM SHALL answer using a summary of their record: stage, profile, last 14 days, misses, breakers, protocol and current milestones.
3. THE SYSTEM SHALL keep answers short: facts first, one question or one suggestion per reply.
4. THE SYSTEM SHALL never shame, never flatter, and never promise outcomes.
5. IF the user describes a crisis or thoughts of self-harm THEN THE SYSTEM SHALL stop coaching, respond with care and point them to local emergency help.
6. WHILE offline THE SYSTEM SHALL say the chat needs a connection and keep the draft.

## Requirement 2: Proposals

**User story:** As a user, I want the agent's ideas turned into clear choices, so that I stay in control of my plan.

#### Acceptance criteria

1. WHEN the conversation reaches a concrete change THE SYSTEM SHALL present it as a proposal card with what changes, for how long, and why.
2. THE SYSTEM SHALL support these proposal kinds: use the minimum version for a period, adjust a target, start a new stream (a new milestone, a recovery plan or a change of focus within the two areas), and start the rejuvenation program.
3. WHEN the user accepts THE SYSTEM SHALL apply the change through the same rules as the weekly review and record it.
4. WHEN the user declines THE SYSTEM SHALL record it and change nothing.
5. THE SYSTEM SHALL not let the agent change milestones, targets, phases or records except through an accepted proposal.

## Requirement 3: Smart notifications

**User story:** As a user, I want reminders that know my patterns, so that I am nudged before I slip, not after.

#### Acceptance criteria

1. WHEN a known trigger matches today, such as a weekday with repeated bad days, THE SYSTEM SHALL send one early nudge suggesting the minimum version.
2. WHEN the user has missed two days in a row THE SYSTEM SHALL send one message asking what got in the way, opening the chat.
3. THE SYSTEM SHALL write notification text from the record, short and specific, and never more than three agent notifications per day.
4. THE SYSTEM SHALL respect the user's reminder setting.

## Requirement 4: Slips

**User story:** As a user who slips, I want help rebuilding discipline, so that I keep going instead of starting over.

#### Acceptance criteria

1. WHEN one day is missed THE SYSTEM SHALL add a short note to the next morning brief.
2. WHEN two days in a row are missed THE SYSTEM SHALL ask what got in the way and save the answer.
3. WHEN three days in a row are missed outside the 21-day test THE SYSTEM SHALL propose the minimum version of the failing milestone.
4. THE SYSTEM SHALL never restart a week, phase or test because of slips.

## Requirement 5: Rejuvenation program

**User story:** As a user who keeps stalling, I want an optional reset, so that I can recover without losing my place.

#### Acceptance criteria

1. WHEN the user has stalled for 7 days or more in the main plan THE SYSTEM SHALL offer the rejuvenation program as a proposal.
2. THE SYSTEM SHALL keep the program optional.
3. WHILE the program runs THE SYSTEM SHALL use minimum versions and a short daily reflection with the agent for 7 days.
4. WHEN the user logs 5 of the 7 days THE SYSTEM SHALL end the program and return them to their phase where they left it.
5. THE SYSTEM SHALL keep the program days in the record and exclude them from phase scoring.

## Requirement 6: Privacy and cost

**User story:** As the operator, I want the agent to be safe and affordable, so that it can run on cheap hosting.

#### Acceptance criteria

1. THE SYSTEM SHALL keep the LLM key on the server only.
2. THE SYSTEM SHALL send the model a summary of the record, never the user's email or password data.
3. THE SYSTEM SHALL limit each user to a configurable number of agent turns per day and say so plainly when the limit is reached.
4. IF the LLM call fails THEN THE SYSTEM SHALL keep the user's message and offer a retry.
