# Requirements: Gate and main plan

## Introduction

Once a user has passed the test or foundation, the gate opens. They choose a role model, see that person's real road and the honest price for themselves, and commit. The main plan turns the role model's stages into phases. For the hackathon, role models are three archetypes stored as data, and the main plan covers phase one with daily and weekly loops and extra tasks.

## Requirement 1: Opening the gate

**User story:** As a user who has proven consistency, I want a clear moment where my dream is unlocked, so that it feels earned.

#### Acceptance criteria

1. WHEN the user passes the test cutoff or meets their foundation exit rule THE SYSTEM SHALL set their stage to gate.
2. WHEN the user first opens the app at the gate stage THE SYSTEM SHALL show the gate moment before anything else.
3. WHILE the stage is earlier than gate THE SYSTEM SHALL hide every role-model and journey screen.

## Requirement 2: Role models

**User story:** As a user at the gate, I want to choose a role model, so that my plan mirrors a real path to who I want to become.

#### Acceptance criteria

1. THE SYSTEM SHALL offer three role-model archetypes, each with a name, a one-line summary, the areas it serves and four stages.
2. THE SYSTEM SHALL show each stage with its name, typical duration as a range, key habits, key sacrifices and a typical failure.
3. THE SYSTEM SHALL load role models from a data file so that new ones need no code change.
4. WHEN the user chooses a role model THE SYSTEM SHALL ask for confirmation before building the plan.

## Requirement 3: The honest price

**User story:** As a user, I want to know what this journey will cost me, so that I commit with open eyes.

#### Acceptance criteria

1. THE SYSTEM SHALL estimate the time to reach each stage as a range, never a single number.
2. THE SYSTEM SHALL base the estimate on the user's real record: their consistency, growth profile and free hours from intake.
3. THE SYSTEM SHALL show the gap between the user's current weekly hours and what each stage needs.
4. THE SYSTEM SHALL list what the user would have to give up, taken from the role model's sacrifices.
5. THE SYSTEM SHALL show where the user's path differs from the role model's and why, based on their life facts.

## Requirement 4: Journey map

**User story:** As a user, I want to see my path beside my role model's, so that I always know where I am.

#### Acceptance criteria

1. THE SYSTEM SHALL draw the role model's stages and the user's phases side by side.
2. THE SYSTEM SHALL mark where the user is now.
3. THE SYSTEM SHALL keep the journey map one tap away from the Today screen.

## Requirement 5: Commitment and phase one

**User story:** As a user, I want to commit and start phase one, so that my daily work now serves my dream.

#### Acceptance criteria

1. WHEN the user commits THE SYSTEM SHALL create phase one from the role model's first stage, with a goal, a time range and its daily milestones.
2. THE SYSTEM SHALL carry the user's bad-day protocol into the main plan.
3. THE SYSTEM SHALL let the user adjust targets once at commitment, never during the day.
4. THE SYSTEM SHALL record the commitment with its date.

## Requirement 6: Daily loop in the main plan

**User story:** As a user on the main plan, I want the same reliable daily rhythm, so that the habits I built keep working.

#### Acceptance criteria

1. THE SYSTEM SHALL apply the foundation engine rules for the window, levels, proof and day closing to main plan milestones.
2. WHEN a bad day is likely or declared THE SYSTEM SHALL offer the minimum version for that day.
3. THE SYSTEM SHALL show a short morning brief with today's milestones and yesterday's verdict.

## Requirement 7: Weekly review

**User story:** As a user, I want a weekly review, so that my plan adapts without changing in the middle of a bad day.

#### Acceptance criteria

1. WHEN a phase week ends THE SYSTEM SHALL produce a scorecard of said versus did for that week.
2. THE SYSTEM SHALL propose at most one adjustment, such as a target change or swapping in the minimum version.
3. WHEN the user accepts or declines THE SYSTEM SHALL record the decision with its time.
4. THE SYSTEM SHALL change milestones and targets only through the weekly review or an accepted agent proposal.

## Requirement 8: Extra tasks

**User story:** As a user on the main plan, I want to add tasks outside my milestones, so that my whole day is in one place.

#### Acceptance criteria

1. WHILE the stage is earlier than main THE SYSTEM SHALL not allow extra tasks.
2. THE SYSTEM SHALL allow up to 5 extra tasks per day, for today or tomorrow.
3. WHEN a task's area is outside the user's two focus areas THE SYSTEM SHALL flag it as outside focus and say so as it is added.
4. THE SYSTEM SHALL check in extra tasks with proof like milestones, but never count them toward any score.
5. THE SYSTEM SHALL show weekly counts of tasks added, done and outside focus.

## Requirement 9: Phase review

**User story:** As a user, I want to know when a phase is complete, so that I move forward on real results.

#### Acceptance criteria

1. WHEN the phase goal and its exit rule are met THE SYSTEM SHALL offer the phase review.
2. WHEN the review passes THE SYSTEM SHALL start the next phase from the next role-model stage.
3. IF the review does not pass THEN THE SYSTEM SHALL keep the user in the phase and state exactly what remains.
