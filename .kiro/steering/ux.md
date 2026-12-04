---
inclusion: fileMatch
fileMatchPattern: "web/**"
---

# UX rules

Earlier versions felt overwhelming even though the logic was right. Every screen must follow these rules.

## Layout and flow

- One job per screen and one clear primary action, large and in the bottom thumb zone. Secondary actions are visually quieter.
- Progressive disclosure: show only what is needed now. Details open on tap, in bottom sheets or expanding rows.
- Onboarding asks one question per screen, with a progress bar and Back.
- Keep choices per view to about 5 to 7. Use sensible defaults and preselect where reasonable.
- Touch targets at least 44 to 48 px, with space between them.
- Mobile first: design at 360 px wide, then scale up.

## Type and copy

- One clean, friendly sans family for the app UI. Body 16 to 17 px, line height about 1.5. Only 2 to 3 text sizes per screen. Hierarchy from size and weight.
- Left aligned. Mobile lines about 35 to 45 characters.
- Copy is short and plain, one line where possible. Explanations go behind a "Why?" tap.
- No tiny uppercase labels on every block, no boxing everything in cards, no stacks of explanatory paragraphs.
- No em dashes in copy.

## Colour

- One accent, reserved for the primary action and key progress.
- Good, warning and bad colours only for state.
- Text contrast at least 4.5:1.
- Light theme by default with a cared-for dark mode.

## Feel

- Familiar patterns first: bottom tabs, bottom sheets, checkmarks, toggles.
- Instant visual feedback on every tap. Celebrate completions.
- Empty states: one sentence and one action.
- One signature element: the daily progress ring and the journey path. No decoration elsewhere.

## Themes

PERSONA ships a theme system, not one hard-coded palette. The three directions on the design canvas (PERSONA UI Directions) are the themes:

| Theme | Light mode | Dark mode | Signature |
| --- | --- | --- | --- |
| Premium | Soft grey with a violet accent | Near-black with a violet accent, glass tab bar, slow gradient glow | Glass tab bar, daily ring |
| Calm | Cool light grey with an indigo accent | Charcoal with a soft indigo accent | Daily ring, 21-day path |
| Mirror | Daybreak: warm parchment with a rust accent | Midnight: deep violet-black with a candle-amber accent | Ghost ring for what you said, solid ring for what you did, arched mirror frame |

Rules:

- Every colour, radius and shadow is a CSS custom property. Components never use raw hex values.
- The theme is set on the root element as `data-theme` (premium, calm or mirror) and `data-mode` (light or dark). Mode defaults to the phone's setting.
- The user changes theme and mode under You. The choice is saved on the device and in `users.theme`, so it follows them across devices.
- The saved theme is applied before first paint, so the screen never flashes the wrong colours.
- Every theme must meet the same contrast rules in both modes.
- Shared token names: `--bg`, `--surface`, `--soft`, `--line`, `--track`, `--ink`, `--muted`, `--accent`, `--on-accent`, `--good`, `--warn`, `--bad`, `--shadow`, `--radius-card`, `--radius-control`, `--font-ui`, `--font-display`.
- Motion such as the gradient glow and the mirror fog is turned off when the phone asks for reduced motion.

## Design references to consider

- A floating liquid-glass bottom tab bar: translucent, blurred, picking up colour from content beneath, with a sliding active lozenge.
- An animated swirling gradient (Spell UI style) for the gate moment, rebuilt in vanilla WebGL or CSS, never as a React dependency.

## Before shipping a screen

Count the elements, squint for one clear focal point, and cut anything that does not help the current task.
