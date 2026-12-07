---
name: design-system
description: Design tokens, typography, components and motion rules of the pool results-board style. Use when building or styling any UI, landing, or dashboard component.
---

# Design System

The source of truth is `DESIGN.md` in the repo root (tokens, type, components, motion) and `src/app/globals.css` (`@theme`). Read DESIGN.md before building or styling UI.

Quick rules:
- Colors only through tokens (`bg-pool`, `bg-board`, `text-led`, `bg-water-soft`...). No hex in JSX.
- Scores = LED digits (`font-led font-black tabular-nums`) on `bg-board` or an LED chip. Rankings and dimensions = lanes.
- Headings `font-heading` (Bricolage Grotesque), body Inter.
- Primary action on dark fields uses `Button variant="accent"`.
- Water aqua (`water`) is an accent only: never text on light, never a big background (use `water-soft`).
- Add a reduced-motion path to every animation.
- Copy follows the humor filter: short sentences, no long dashes, self-irony, punchline last. Data stays real.
