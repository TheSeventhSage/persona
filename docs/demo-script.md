# PERSONA demo script (3 minutes)

## Setup

1. Enable demo mode in `server/config.php`: `'demo_mode' => true, 'window_always_open' => true`
2. Run `php -S 127.0.0.1:8080 -t api` and `npm run dev` (or use the built `dist/`)
3. Use the demo-seed API to create accounts at each stage instantly

## Narration flow

**0:00** — Open the app. Show the PERSONA brand on mobile.

**0:10** — Sign up. Accept the pledge. Walk through intake: choose Mind + Skill, pick reading and deep work milestones, set window.

**0:40** — Jump to mid-test using demo seed (`POST /api/index.php?r=demo-seed` with `{"stage":"test"}`). Show the daily ring on day 15, the 21-day path, and check in with proof.

**1:10** — Jump to assessment. Show the honest report: said vs. did, weekly trend bars, growth profile, bad-day analysis.

**1:35** — Accept assessment. Jump to gate. Show the animated ring and the role model picker.

**1:55** — Choose "The Self-Taught Builder". View stages, see the honest price (years range, hours gap). Commit.

**2:10** — Show main plan Today screen: morning brief, milestones, daily ring.

**2:25** — Open chat. Send "I keep skipping deep work on Mondays." See the agent reply with facts from the record.

**2:40** — Accept a proposal card. Show it applied.

**2:50** — Show Progress tab: calendar of verdicts, trust bar, per-milestone breakdown.

**3:00** — End on the journey map SVG with "you are here."
