---
inclusion: always
---

# Product: PERSONA

## Purpose

PERSONA is a personal growth app that measures what people actually do against what they say they do, then builds a growth path only on what that record proves. It acts as the user's accountability manager and mentor, never as a judge.

## Core idea

Most habit apps take the user's word. PERSONA checks it. A new user states their real habits, lives a 21-day test with nightly proof, and gets an honest assessment. Only after they have shown consistency do they earn the right to talk about their dream: who they want to become, modelled on a chosen role model.

## Principles

1. The record decides, not intentions. Nothing counts without a check-in and proof.
2. Honest, not harsh. Facts first, no shaming, no empty praise. Setbacks lead to guidance, not penalties.
3. The dream is earned. No role model or journey until the user has passed the test or foundation.
4. Focus. Two growth areas only. Anything else is an extra task and is never scored.
5. Estimates are ranges, never promises.
6. The app is a mentor, not a determinant. It suggests; the user decides, and every decision is recorded.

## The user journey

1. **Join.** Install the PWA, sign up, make the honesty pledge.
2. **Intake.** Pick two of six areas (Mind, Skill and Career, Body, Discipline, Money, Character and People), state how many days a week they really do each habit, name what breaks their routine with an if-then plan for each, give life facts (free hours, work, dependants, best time of day), choose two or three daily milestones (preset or their own) with measurable targets and a clear proof type, and choose a 3-hour check-in window. Locked for the test.
3. **21-day test.** Each morning the user predicts yes, maybe or no for each milestone and plans when. Timed milestones run on the in-app focus timer at the start time the user chose at intake. In the chosen window they check in with proof, every entry is marked verified, self-reported or flagged, and misses are tied to their own triggers. A rescue reminder comes 30 minutes before close. Levels are computed from what was actually done, unlogged means missed, and targets never ease during the test.
4. **Assessment (day 22).** Said versus did, calibration score, trust share, the costliest excuse, consistency trend, growth profile, and bad-day analysis with a suggested minimum version of the routine.
5. **Foundation, by profile.**
   - Consistently growing: no foundation. The test was the proof. Straight to the gate.
   - Unstable: 14-day foundation to stop the crashes.
   - Struggling: 21 days or more, building discipline one habit at a time.
6. **The gate.** Choose a role model, see their real road, the honest price for this user, and how their path is adjusted. Commit.
7. **Main plan.** Phases built from the role model's stages. Each phase runs daily, weekly and quarterly loops, with milestone projects and extra tasks. Phase review moves the user on.
8. **Staying on track.** The in-app agent sends smart notifications, talks with the user about blockers, and proposes new streams or an optional rejuvenation program when they stall.

## Hackathon scope (Kiroween 2026, deadline Friday 4 December 2026, 2:00 PM PT)

In scope:

- Join, intake, the 21-day test, assessment with growth profile and bad-day analysis, the three foundation paths.
- The gate with three role-model archetypes, the honest price and the journey map.
- Main plan phase one with daily and weekly loops and extra tasks.
- The in-app agent: chat, smart notifications, proposals the user accepts or declines.
- Push notifications, offline check-ins, installable PWA, and one dark theme.
- Built to the scale rules in `architecture.md` from day one.
- Demo mode that moves through days so the full journey fits a three-minute video.

Out of scope until after the hackathon:

- Real-person biographies, courage projects, knowledge track, quarterly checkpoints, human accountability partners, photo proof.

## Users

Ambitious young professionals and students, first in Nigeria (Africa/Lagos), who keep restarting routines that silently become optional. Mobile first, sometimes offline, often on mid-range Android phones.

## Hackathon submission needs

- Public GitHub repo with an open source license and this `/.kiro` directory at the root.
- A live URL (persona.mcrelish.com), a demo video under three minutes, and a write-up of how Kiro was used (steering, specs, hooks, MCP).
- Category: to be decided between Frankenstein and Costume Contest.
