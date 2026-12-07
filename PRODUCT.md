# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Primary: viewers of the author's YouTube channel about AI-assisted coding, who see the tool as a case study of a project built with Claude Code and then try it on repos they know. Secondary (inferred from the product, not confirmed): developers and tech leads who want a quick read on pull request quality.

## Product Purpose
Scores pull requests of any public GitHub repo on Impact, AI-Leverage and Quality using LLM analysis. Paste a repo URL, get a dashboard with per-PR scores, dimension breakdowns, top contributors and recommendations. Success: a first-time visitor understands the tool in seconds, runs an analysis, and finds the result worth sharing. The tool is also the subject of a YouTube video, so the landing-to-results flow has to be easy to show on screen.

## Positioning
A PR scorer that is evaluated, not just prompted: versioned prompts, a harness checked against hand-reviewed labels, and an AI-Leverage dimension that rewards skilled AI use.

## Operating Context
Analysis of up to 5 merged PRs takes about two minutes on free-tier LLM limits, so the wait is a visible part of every run. A saved example report (`/en/results/example`, 5 PRs from honojs/hono) works without keys and without calls to GitHub. English and Polish locales.

## Capabilities and Constraints
Max 5 PRs per analysis, single-PR mode for deep dives. GitHub API 60 req/h without a token. In-memory cache, 1 hour TTL. Scoring: total = impact*0.35 + aiLeverage*0.25 + quality*0.40. Errors to cover: no merged PRs, private repo, rate limit, invalid URL. Stack: Next.js 16, React 19, Tailwind 4 (`@theme` tokens), Framer Motion, Recharts, next-intl, Storybook (every UI primitive needs stories).

## Brand Commitments
Name: PR Analyzer. The user has asked for a new visual world, including colors; the current passport-photo.online look (indigo CTA, PT Serif, Inter) is not binding. Dimension names and the scoring weights are binding.

## Evidence on Hand
Real example report data (`src/data/exampleReport.json`), `docs/demo.gif`, `docs/example-report.png`, `docs/social-preview.png`, evaluation results in README. No testimonials or customer logos exist; do not fabricate them.

## Product Principles
- Approachable first: a newcomer should get what the tool does and what to type within seconds.
- Every stage of the flow (landing, wait, result, share) should be a clear moment worth showing on video.
- The wait is part of the product: make it informative and watchable, not a spinner.
- Scores must stay honest and readable; design never inflates or hides evidence.

## Accessibility & Inclusion
Polish and English UI, `latin-ext` fonts required. Keep contrast and reduced-motion support. No other requirement confirmed.
