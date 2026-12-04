# Requirements: Foundation engine

## Introduction

The foundation engine covers everything from sign-up to the end of the foundation: joining, intake, nightly check-ins with proof, the 21-day test, the assessment with growth profile and bad-day analysis, and the three foundation paths. It also covers push notifications, offline check-ins and demo mode. The server enforces every rule.

## Requirement 1: Join

**User story:** As a new user, I want to install PERSONA and create an account, so that my record is kept safely and follows me across devices.

#### Acceptance criteria

1. WHEN a visitor opens the site on a supported browser THE SYSTEM SHALL offer installation as a PWA.
2. WHEN a user signs up with name, email and a password of at least 8 characters THE SYSTEM SHALL create the account, record the device timezone and return a session token.
3. IF the email is already registered THEN THE SYSTEM SHALL refuse sign-up and tell the user to log in.
4. WHEN a signed-up user first opens the app THE SYSTEM SHALL show the honesty pledge before any other screen.
5. WHEN the user accepts the pledge THE SYSTEM SHALL record the time of the pledge.

## Requirement 2: Intake

**User story:** As a new user, I want to describe how I really live today, so that PERSONA has an honest benchmark to test me against.

#### Acceptance criteria

1. THE SYSTEM SHALL ask exactly one question per screen, with a progress bar and Back.
2. WHEN choosing areas THE SYSTEM SHALL require exactly two of the six areas.
3. THE SYSTEM SHALL ask, for every habit in the two chosen areas, how many days last week the user did it, from 0 to 7.
4. THE SYSTEM SHALL let the user pick any number of routine breakers from the catalogue, or skip.
5. THE SYSTEM SHALL ask for life facts: free hours per week, work status, number of dependants and best time of day.
6. WHEN choosing daily milestones THE SYSTEM SHALL require two or three, with at least one in each chosen area.
7. WHEN a milestone is chosen THE SYSTEM SHALL ask for its measurable target, defaulting to the catalogue value.
8. WHEN intake is submitted THE SYSTEM SHALL lock the claims, areas, milestones and targets for the length of the test.
9. THE SYSTEM SHALL count the onboarding steps for two areas from the start, so the progress bar never moves backwards.
10. WHEN a trigger is chosen THE SYSTEM SHALL ask for an if-then plan, in the form "When <trigger> happens, I will ___".
11. THE SYSTEM SHALL let the user write their own milestone, with area, type, amount, unit and proof type, beside the presets.
12. THE SYSTEM SHALL show each milestone's proof type when it is chosen, such as "Proof: pages read and one action point".
13. THE SYSTEM SHALL show the baseline next to each target on the summary, such as "Last week: 3/7, target: 7/7", and reuse it in the assessment.
14. WHEN a timed milestone is chosen THE SYSTEM SHALL ask, on its own screen after the window is set, what time the user will start it, defaulting from their best time of day.
15. IF a timed milestone's start time plus its target minutes ends after the check-in window closes THEN THE SYSTEM SHALL refuse it with a plain sentence and ask for an earlier time.

## Requirement 3: Milestone types and levels

**User story:** As a user, I want my level to come from what I actually did, so that the record does not depend on how I judge myself.

#### Acceptance criteria

1. THE SYSTEM SHALL give every milestone one type: quantity, time, yes-or-no or line count.
2. WHEN a quantity milestone is logged THE SYSTEM SHALL compute missed at 0, partly below 100% of target, done from 100% to 124%, and did more from 125%.
3. WHEN a time milestone is logged THE SYSTEM SHALL compute its level from minutes against target with the same bands as quantity, so practice beyond target counts as done or did more, never as missed.
4. WHEN a yes-or-no milestone is logged THE SYSTEM SHALL compute done or missed, and did more when the user reports two or more.
5. WHEN a line-count milestone is logged THE SYSTEM SHALL count the lines itself and compute the level against target.
6. THE SYSTEM SHALL score quantity work proportionally, capped at 1.0, so 6 of 10 pages scores 0.6.
7. THE SYSTEM SHALL score did more as 1.0 and record it separately as stretch.

## Requirement 4: Proof

**User story:** As a user, I want my proof checked fairly, so that an honest specific entry counts and a lazy one does not.

#### Acceptance criteria

1. THE SYSTEM SHALL require the detail fields defined for each milestone, such as book, page from, page to and action point for reading.
2. IF a required detail is missing or a free-text answer is under 15 characters or a stock word THEN THE SYSTEM SHALL mark the proof vague and score it at half.
3. WHEN proof contradicts the user's history, such as page numbers going backwards or text identical to an earlier entry, THE SYSTEM SHALL mark it contradicted and score it 0 until the user adds an explanation.
4. WHILE the check-in window is open THE SYSTEM SHALL let the user rewrite vague or contradicted proof.
5. WHEN an entry is changed THE SYSTEM SHALL keep the previous version with its timestamp and count the edit.

## Requirement 5: Check-in window and day closing

**User story:** As a user, I want a fixed evening window, so that logging is a ritual and cannot be done after the fact.

#### Acceptance criteria

1. THE SYSTEM SHALL accept check-ins only inside the user's chosen 3-hour window, in their timezone.
2. WHEN the window closes THE SYSTEM SHALL record every unlogged milestone and task for that day as missed, marked as no check-in.
3. WHEN the user closes the day early during the window THE SYSTEM SHALL warn how many items are unlogged before closing.
4. WHEN a day closes THE SYSTEM SHALL give it a verdict of exceeded, complete, partial, weak or missed, and a score from 0 to 1.
5. THE SYSTEM SHALL close days lazily on any request for the user's data, so that closing does not depend on cron.
6. WHEN intake is completed THE SYSTEM SHALL suggest a window from the user's triggers and best time of day, let them change it, then lock it for the test.

## Requirement 6: The 21-day test

**User story:** As a new user, I want a 21-day test, so that PERSONA learns where I really stand.

#### Acceptance criteria

1. WHEN intake is submitted before the window ends THE SYSTEM SHALL start the test that day, otherwise the next day.
2. THE SYSTEM SHALL run the test for 21 days with the locked milestones.
3. THE SYSTEM SHALL show the day number, the daily arch progress and the 21-day path on the Today screen.
4. WHEN day 21 closes THE SYSTEM SHALL produce the assessment.
5. WHILE the test runs THE SYSTEM SHALL never lower targets or offer smaller versions, so the test measures the real gap.

## Requirement 7: Assessment and growth profile

**User story:** As a user who finished the test, I want an honest report, so that I know which path I need.

#### Acceptance criteria

1. THE SYSTEM SHALL show said versus did for each milestone and overall consistency.
2. THE SYSTEM SHALL show the weekly trend across the three weeks.
3. THE SYSTEM SHALL assign consistently growing WHEN overall consistency is 70% or more AND week 3 is no lower than week 1 AND there are 2 bad days or fewer AND no milestone is 25 points or more below its claim.
4. THE SYSTEM SHALL assign struggling WHEN overall consistency is under 40% OR consistency falls every week OR there are 5 or more days with no check-in.
5. THE SYSTEM SHALL assign unstable in every other case.
6. THE SYSTEM SHALL word the report as facts with one clear next step, with no shaming.
7. THE SYSTEM SHALL show the calibration score, the share of verified check-ins and the excuse that cost the most days.

## Requirement 8: Bad-day analysis

**User story:** As a user, I want to know what my bad days look like, so that my routine can survive them.

#### Acceptance criteria

1. THE SYSTEM SHALL mark a day as bad WHEN its score is below half of the user's test average.
2. THE SYSTEM SHALL report what bad days share: day of week, breakers mentioned in proof, and a missed check-in the night before.
3. THE SYSTEM SHALL report which milestone fails first and which survives.
4. THE SYSTEM SHALL propose a minimum version for each milestone and one change against the most common trigger.
5. WHEN the user accepts or edits the proposal THE SYSTEM SHALL save it as their bad-day protocol.

## Requirement 9: Foundation paths

**User story:** As a user, I want a foundation that fits my profile, so that I build what I actually lack.

#### Acceptance criteria

1. WHEN the profile is consistently growing THE SYSTEM SHALL skip the foundation and open the gate.
2. WHEN the profile is unstable THE SYSTEM SHALL start a 14-day foundation with full milestones and the bad-day minimum version available each day.
3. WHEN the profile is struggling THE SYSTEM SHALL start a foundation of at least 21 days with the minimum version of one anchor habit, adding the next habit after 7 days in a row.
4. THE SYSTEM SHALL open the gate WHEN the unstable exit rule is met: no two missed days in a row and a weekly swing under 15 points.
5. THE SYSTEM SHALL open the gate WHEN the struggling exit rule is met: 80% or more on the small versions over the last 14 days.
6. IF the exit rule is not met at the end THEN THE SYSTEM SHALL extend the foundation with an adjusted plan and explain why.

## Requirement 10: Notifications

**User story:** As a user, I want reminders like a native app, so that I never miss the window.

#### Acceptance criteria

1. WHEN the user turns on reminders THE SYSTEM SHALL subscribe the device for Web Push.
2. WHEN the window opens and items are unlogged THE SYSTEM SHALL send one reminder.
3. WHEN 30 minutes remain and items are unlogged THE SYSTEM SHALL send one rescue notification, as Requirement 17 describes.
4. WHEN the assessment is ready THE SYSTEM SHALL send one notification.
5. THE SYSTEM SHALL send each kind of notification at most once per user per day.
6. WHEN a push service reports a subscription gone THE SYSTEM SHALL delete it.

## Requirement 11: Offline check-ins

**User story:** As a user with unreliable internet, I want to check in offline, so that a bad connection does not cost me a day.

#### Acceptance criteria

1. WHILE offline THE SYSTEM SHALL save check-ins on the device with the device time and show them as waiting to sync.
2. WHEN the connection returns THE SYSTEM SHALL send queued check-ins in order.
3. THE SYSTEM SHALL accept an offline check-in only IF its device time falls inside that day's window AND it arrives within 12 hours.
4. THE SYSTEM SHALL mark accepted offline check-ins as synced late.

## Requirement 12: Demo mode

**User story:** As the presenter, I want to move through the journey quickly, so that judges see it all in under three minutes.

#### Acceptance criteria

1. WHERE demo mode is enabled in config THE SYSTEM SHALL keep the window open and allow moving to the next day.
2. WHERE demo mode is enabled THE SYSTEM SHALL offer a seeded demo account at each key stage: mid-test, assessment, foundation, gate and main plan.
3. IF demo mode is disabled THEN THE SYSTEM SHALL refuse every demo route.

## Requirement 13: Morning intention and prediction

**User story:** As a user, I want to say each morning what I expect to do, so that the gap between my word and my action is measured every day.

#### Acceptance criteria

1. WHEN the user opens the app on a test, foundation or plan day before the window opens THE SYSTEM SHALL ask for a prediction (yes, maybe or no) and a planned time for each milestone, on one screen.
2. WHEN the window opens THE SYSTEM SHALL lock that day's predictions.
3. WHERE reminders are on THE SYSTEM SHALL send one reminder at each planned time.
4. THE SYSTEM SHALL compute the calibration score as the share of yes predictions that ended done or did more, per milestone and overall.
5. WHERE a milestone is timed THE SYSTEM SHALL pre-fill its planned time from the start time chosen at intake and let the user change it for that day only.

## Requirement 14: Focus timer

**User story:** As a user, I want to time my practice inside PERSONA, so that the session itself is my proof and my phone stops pulling me away.

#### Acceptance criteria

1. WHERE a milestone is timed practice THE SYSTEM SHALL offer an in-app focus timer.
2. WHILE the app is hidden or the screen is locked THE SYSTEM SHALL pause the timer and count the pause.
3. WHEN a session ends THE SYSTEM SHALL save its start, end and active minutes on the server and use them as the entry's amount and proof.
4. WHERE a timed milestone has a planned time THE SYSTEM SHALL let the timer start from 15 minutes before that time until the check-in window closes, even before the window opens, and refuse an earlier start.
5. WHEN the check-in window is open THE SYSTEM SHALL pre-fill a timed milestone's check-in with the server's total active minutes from that day's sessions, mark it verified, and save it in one tap.
6. THE SYSTEM SHALL keep logging inside the check-in window as in Requirement 5. Only the practice itself moves to the planned time.

## Requirement 15: Trust marks

**User story:** As a user, I want to see how much of my record is proven, so that I trust my own results.

#### Acceptance criteria

1. THE SYSTEM SHALL mark every entry verified, self-reported or flagged.
2. THE SYSTEM SHALL mark an entry verified WHEN its proof comes from the app itself, such as a focus timer session.
3. THE SYSTEM SHALL mark an entry self-reported WHEN typed proof passes every detail and history check.
4. THE SYSTEM SHALL mark an entry flagged WHEN its proof is vague or contradicted.
5. THE SYSTEM SHALL show the share of each mark in Progress and the assessment.

## Requirement 16: Excuse log

**User story:** As a user, I want my misses tied to my own triggers, so that I learn which excuse really costs me.

#### Acceptance criteria

1. WHEN an item is logged as missed or partly THE SYSTEM SHALL ask for the reason from the user's own trigger list, plus Other.
2. WHEN a day closed with unlogged items THE SYSTEM SHALL ask for the reason the next time the user opens the app.
3. THE SYSTEM SHALL count the days lost to each excuse.

## Requirement 17: Rescue

**User story:** As a user running out of time, I want one last useful nudge, so that a near miss does not become a silent one.

#### Acceptance criteria

1. WHEN 30 minutes remain in the window and items are unlogged THE SYSTEM SHALL send one rescue notification that shows the user's matching if-then plan.
2. WHILE in the test THE SYSTEM SHALL ask the user to log honestly what they did, even partly, and SHALL NOT offer a smaller target.
3. WHILE in a foundation or the main plan THE SYSTEM SHALL offer the milestone's minimum version.

## Requirement 18: Themes

**User story:** As a user, I want one calm, focused look, so that PERSONA feels the same at any hour.

#### Acceptance criteria

1. THE SYSTEM SHALL use one dark theme that matches the screens in `docs/PERSONA_UI_Screens`.
2. THE SYSTEM SHALL keep every colour, radius and shadow in design tokens, so a light mode can be added later without changing components.
3. THE SYSTEM SHALL apply the theme before the first screen is drawn.

## Requirement 19: Reliable sync at scale

**User story:** As a user on a weak connection, I want every check-in counted once and the app to open fast, however many people use PERSONA.

#### Acceptance criteria

1. THE SYSTEM SHALL require a client-generated id on every change and SHALL apply a repeated id only once.
2. WHEN the state has not changed since the client's copy THE SYSTEM SHALL answer with "not modified" and no body.
3. THE SYSTEM SHALL return only the current window of data in the state, and page older history on request.
4. THE SYSTEM SHALL draw the last saved state at once on open, then refresh it in the background.
