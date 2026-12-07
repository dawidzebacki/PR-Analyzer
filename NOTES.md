# Development Notes

Scratchpad for decisions, issues, and observations.
Will be distilled into README sections (Design Decisions, AI Usage, What I'd Do Next) at the end.

---

## Decisions

<!-- Format: what you decided + why, one line each -->
- Used Next.js 16 instead of 15 — create-next-app installed latest, no reason to downgrade
- Missing --color-black in globals.css — added per design system spec
- Tailwind v4 uses CSS-based @theme config, no tailwind.config.ts needed — all design tokens live in globals.css
- Added .gitattributes with eol=lf to fix CRLF warnings on Windows (core.autocrlf=true globally)
- PR#15: Darkened text-muted from #8C8FA3 to #6B6F85 — original passport-photo.online color failed WCAG AA (2.94:1 on bg-background)
- PR#19: Switched scoring LLM from Claude (claude-sonnet-4-20250514) to Gemini (gemini-2.0-flash) — Gemini has a free API tier, Claude required paid credits
- feat/single-pr-analysis: Switched scoring LLM from Gemini to Groq (llama-3.3-70b-versatile) — faster inference, generous free tier
- feat/single-pr-analysis: Reduced MAX_PRS_TO_ANALYZE from 20 to 5 — keeps prompts within model context and analysis snappy now that single-PR mode exists for deep dives
- feat/dashboard-export-share: Share URL only encodes repoUrl (`?repo=`), not scope/typeFilter — RepoAnalysis doesn't persist those; on expired re-analyze user picks scope again via dialog
- feat/dashboard-export-share: PNG badge canvas uses hex literals instead of design tokens — canvas has no Tailwind; values copied from CLAUDE.md token table
- fix/code-review-pass: Renamed `repoScore` → `totalScore` ("Total Score") — we analyze max ~5 PRs, not the whole repo, so "Repository Score" was misleading
- fix/code-review-pass: Equal-height tile pattern uses `h-full` on grid child + `flex flex-col` + `mt-auto` on the element to push to bottom — applied to ScoringDimensions (rings) and ScoreBreakdown (descriptions); easy to regress if `h-full` gets dropped
- fix/baseline: Switched Groq model to openai/gpt-oss-120b — llama-3.3-70b-versatile was shut down for free/developer tiers on 2026-08-16
- feat/llm-providers: One LLM call per PR instead of one batch — fits Groq's tokens-per-minute limit and allows per-PR metadata, errors and streaming later
- feat/llm-providers: Gemini adapter uses plain fetch (one endpoint, no extra dependency); Groq and Anthropic use official SDKs
- feat/llm-providers: Raised analysis timeout to 280s (function limit 300s) — five PRs on Groq's free tier took 55s in a live run because of tokens-per-minute waits
- feat/structured-output: One invalid answer gets one repair call with the validation error; the total is always computed in code
- feat/structured-output: A failed PR is listed separately and left out of totals instead of failing the whole analysis; partial results are not reused on re-analysis
- feat/prompt-versioning: Released prompts are frozen by a hash of everything the model receives, so a stored version id always means the same prompt
- feat/evals: PR snapshots are committed, so eval runs are reproducible and need no GitHub calls
- feat/evals: The harness disables SDK retries and paces itself, so latency excludes rate-limit waiting
- feat/eval-review: The review tool hides model scores to avoid anchoring, and strips control characters from PR text before printing it
- feat/eval-gate: The gate compares schema validity, in-range share and stability with a committed baseline; rate limits skip it with a warning instead of failing the PR
- docs/reviewed-labels: All 40 labels reviewed by hand; saved result re-evaluated with `--rescore` (no model calls) and the baseline re-pinned to the new label hash. Impact stays overstated against reviewed labels (25 of 40 above range, none below)
- feat/score-v2-prompt: score.v2 changes only the Impact section (lower anchors); Impact MAE 13.64 -> 9.49 but 10 PRs now score below range. Run is partial (Groq daily quota hit: 40 first runs, 8 of 20 repeats), stability not measured; v1 stays the production prompt
- docs/provider-comparison: Gemini free tier allows 20 calls a day, so the Groq vs Gemini comparison covers 20 of 40 PRs (all from vite, hono, zod); Claude not measured (no key, no free tier). Raw calls committed next to the results
- docs/showcase-polish: README opens with a GIF recorded on production (Playwright frames assembled with sharp, because the Chrome extension was not connected) and Highlights; the screenshot now shows the real example report; live analysis of 5 PRs took ~117 s on free tiers
- feat/loading-hint: A live analysis of 5 PRs takes ~2 minutes on free tiers and the page showed only a spinner, so both forms now show a status line while loading (checked with a stubbed /api/analyze, no real calls)
- feat/pool-results-board: The whole UI moved to a swimming-pool results board (cobalt pool, LED-amber Doto digits, dark boards, lanes) and the copy was rewritten in a short, self-ironic voice; the hero runs a small pixel swimmer race that is hidden under `prefers-reduced-motion` and has an opt-in 8-bit fanfare
- feat/example-report: The example report is real data, not a mock: PR metadata from the committed eval snapshots plus first-run scores and summaries from the committed eval result, assembled by `bun run docs:example-report` (no model or GitHub calls); `/results/example` is served from a bundled JSON by `useResults` and labelled with a banner
- docs/project-notes: The README screenshot is generated from synthetic sample data (`bun run docs:screenshot`), never from a real repository; the footer now states the MIT license instead of "Built with AI" (AI usage is described in the README)

## Issues & Fixes

<!-- Things that broke, what you tried, what worked -->
- PR#17: LLMScoringResponse type was missing `number` field — tsc caught it, added to types/scoring.ts
- feat/single-pr-analysis: Groq JSON mode requires an object response, not a bare array — wrapped LLM output as `{ "prs": [...] }` and unwrap in parser
- fix/baseline: GitHub's PR list endpoint omits additions/deletions/changed_files — repo mode now loads each PR individually
- fix/baseline: `next build` failed without GROQ_API_KEY because the SDK client was created at import time — now created on first use
- fix/baseline: With gpt-oss-120b, scoring 5 PRs in one request can exceed Groq's 8K tokens/min limit (HTTP 413) — to be fixed by per-PR scoring
- docs/project-notes: Playwright hangs when launched under Bun on Windows — the screenshot script runs under Node via `tsx`
- docs/project-notes: `RepoHeader` formatted the date with the environment locale, so `/en` showed a Polish date — now uses the active next-intl locale

## AI Observations

<!-- Interesting prompts, when Claude Code nailed it, when it didn't, iterations needed -->
- feat/pool-results-board: Pixel swimmer needed five rounds of feedback (looked like a boat, then a hoop on the back, then an arm swinging sideways); screenshots of single animation frames were the only reliable way to judge the sprite

## Ideas for Later

<!-- Things you'd add in a next sprint -->
- feat/pool-results-board: Compare two repos side by side (needs a second analysis path in the backend); `build-storybook` fails without a `public/` directory- feat/pool-results-board: Vercel build failed with "Can't resolve @vercel/turbopack-next/internal/font/google/font" (local build fine) — bumping next 16.2.3 → 16.2.12 fixed it
