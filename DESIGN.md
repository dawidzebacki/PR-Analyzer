# Design

Visual system of PR Analyzer: a swimming-pool results board. An analysis is a race: 5 PRs swim 5 lanes and a LED board reads the verdict. Product truth lives in PRODUCT.md. Tokens live in `src/app/globals.css` (`@theme`); never hardcode hex in JSX.

## Principles
- One flat saturated field per section (cobalt hero, light water band, dark board), not decoration scattered over neutrals.
- Scores are always shown as LED digits (`font-led`) on a dark board (`bg-board`) or in an LED chip.
- Lanes are the one data motif: ranked PRs, the three dimensions and the loading screen all use them. Winner = LED-amber lane with a trophy.
- Humor lives in copy (see the style filter), never in data. Numbers, scores and verdicts stay real.

## Color
| Token | Value | Use |
|---|---|---|
| `pool` / `primary` | #1348D6 | Hero field, headers of cards, primary button |
| `primary-hover` | #0C34A6 | Hover on primary |
| `navy` / `text` | #0A1F4D | Headings and body text |
| `board` | #06153A | Navbar, footer, score boards |
| `water` | #12B5E5 | Lane fills, accents on dark. Never as text on light, never as a large background |
| `water-soft` | #DDF1FB | Light section band (What We Measure) |
| `led` | #FFC21A | LED digits, accent button, winner lane |
| `coral` | #FF5A4E | Lane-rope floats, swimmer caps, footer rope |
| `skin` | #F2C6A0 | Pixel swimmers only |
| `background` | #EEF8FF | Page |
| `surface` | #FFFFFF | Cards |
| `border` | #D3E8F6 | Dividers, rings |
| `text-muted` | #4A6182 | Secondary text (AA on background) |
| `score-red / yellow / green` | #D63A56 / #E59A0A / #0E9F73 | Score tiers (0-39 / 40-69 / 70-100) |

## Typography
- Headings: Bricolage Grotesque 600-800 (`font-heading`).
- Body and UI: Inter (`font-body`).
- Score digits: Doto 700-900 (`font-led`), always with `tabular-nums`. The share image uses the same face.
- Heading tracking: `-0.03rem` mobile, `-0.09rem` desktop. Hero H1 4.25rem desktop, 2.5rem mobile.

## Shape and depth
- Radius: cards `rounded-2xl` (28px token), controls `rounded-lg`, lanes `rounded-lg`.
- Shadows are soft and tinted (`shadow-pool/10`, `shadow-board/30`). No hard offset shadows.

## Components
- **Button**: `primary` (cobalt), `accent` (LED amber, on dark fields), `secondary`, `ghost`.
- **Card**: white, `ring-1 ring-border`, soft pool shadow, lifts 2px on hover.
- **Header-band card** (How It Works, What We Measure, dimension cards): cobalt band with LED number and icon, white body.
- **PoolBoard / TotalScore / ScoreBreakdown / AnalysisLoading**: dark board with lanes.
- **ScoreRing**: thick arc, butt caps, LED digits, tier color from score tokens.
- **PoolRace**: hero background race. 5 pixel swimmers (side view, 4-frame alternating crawl, cap, face, trunks, kick splash) swim past a checkered finish line on the right and leave the screen. The winner lights up with a pixel-confetti burst and an optional 8-bit fanfare (off by default, speaker toggle top right). After a pause a new round starts and the winner always differs from the previous one. Hidden under `prefers-reduced-motion`.

## Motion
One authored moment per surface: the finish reveal (last place swims first, winner touches the wall last and the trophy pops). Easing `cubic-bezier(0.22, 1, 0.36, 1)`. Every motion has a reduced-motion path.

## Accessibility
Body text 4.5:1 or better. Text on cobalt is white or white/80+. Lanes carry text labels, never color alone. Focus ring is 3px water outline with offset.
