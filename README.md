# PR Analyzer

[![CI](https://github.com/dawidzebacki/PR-Analyzer/actions/workflows/ci.yml/badge.svg)](https://github.com/dawidzebacki/PR-Analyzer/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Score any public GitHub repository's pull requests on three dimensions — **Impact**, **AI-Leverage**, and **Quality** — using LLM-based analysis. Paste a repo URL, get a dashboard with per-PR scores, dimension breakdowns, top contributors, and concrete recommendations.

![Walkthrough: landing page, example report, live analysis and results](docs/demo.gif)

*Recorded on the production deployment on 2026-12-06. A live analysis of 5 PRs took about two minutes in that run (free-tier limits); the wait is cut from the GIF.*

## Highlights

- **Evaluated, not just prompted.** A harness scores 40 real public PRs against hand-reviewed expected ranges and reports error, in-range share, stability, latency and cost ([Evaluation](#evaluation)).
- **Prompts are versioned and frozen.** A test hashes everything the model receives; a change means a new file, so results always refer to one exact prompt ([Prompt versioning](#prompt-versioning)).
- **Changes to scoring are gated in CI.** Pull requests that touch prompts or scoring code are compared with a committed baseline.
- **Measured iteration, with the limits stated.** `score.v2` cut Impact error from 13.64 to 9.49 points on the reviewed labels and overcorrected; the comparison and its caveats are in [Prompt iteration](#prompt-iteration-scorev1-vs-scorev2).
- **Provider-agnostic.** Groq and Gemini were compared on the same prompt; a Claude adapter exists but is not measured ([Provider comparison](#provider-comparison)).
- **Try it without a key:** the saved [example report](https://dawidzebacki-pr-analyzer.vercel.app/en/results/example) needs no API key and makes no GitHub or LLM calls.

![Saved example report](docs/example-report.png)

*The saved example report (5 merged PRs from `honojs/hono`, real eval data). Regenerate with `bun run docs:screenshot` while `bun run dev` is running.*

## Live Demo

[Live app](https://dawidzebacki-pr-analyzer.vercel.app/en) · [See an example report](https://dawidzebacki-pr-analyzer.vercel.app/en/results/example): a saved report of 5 merged PRs from `honojs/hono`, scored with the eval run of 2026-12-03. It works without an API key and does not call GitHub. Locally: `/en/results/example`.

---

## Quick Start

```bash
git clone https://github.com/dawidzebacki/PR-Analyzer.git
cd PR-Analyzer
cp .env.example .env.local   # add GITHUB_TOKEN and GROQ_API_KEY
bun install
bun run dev
```

Open [http://localhost:3000](http://localhost:3000).

**Required env vars:**
- `GITHUB_TOKEN` — GitHub personal access token (raises rate limit from 60 → 5000 req/h, `public_repo` scope only)
- `GROQ_API_KEY` — Groq API key for LLM scoring ([console.groq.com/keys](https://console.groq.com/keys))

**Optional:**
- `LLM_PROVIDER` — `groq` (default), `gemini` or `anthropic`; each needs its own API key (see `.env.example`)
- `NEXT_PUBLIC_SITE_URL` — canonical URL for SEO/Open Graph (falls back to `VERCEL_URL` on Vercel)

---

## Tech Stack

**Framework / runtime:** Next.js 16 (App Router, Turbopack) · React 19 · TypeScript (strict) · Bun
**UI:** Tailwind CSS 4 (CSS-based `@theme` config) · Framer Motion · Lucide icons · Recharts
**Data / forms:** TanStack Query v5 · React Hook Form · Zod v4
**i18n:** next-intl (prefix routing, EN + PL)
**LLM:** Groq (`openai/gpt-oss-120b`, JSON mode) by default; Gemini and Claude adapters behind the same interface
**Tooling:** Storybook 10 (`@storybook/nextjs-vite`) · Vitest · Playwright · ESLint 9
**Deploy:** Vercel

**Why these choices:** Next.js 16 + App Server Components keeps the initial bundle small and lets API routes live in the same project — ideal for a GitHub-API-fronting tool. Tailwind v4's `@theme` directive removes the `tailwind.config.ts` boilerplate and keeps design tokens colocated with global CSS. Bun replaced npm/pnpm purely for install/dev-server speed.

**LLM journey:** Started on Anthropic Claude Sonnet (best-in-class reasoning, but required paid credits up-front, which does not suit a free public demo). Switched to **Gemini 2.0 Flash** for its free tier (PR#19), then to **Groq** (`feat/single-pr-analysis`) for fast inference, a free tier and native JSON mode. The first Groq model, Llama 3.3 70B, was later retired from that tier and replaced by `openai/gpt-oss-120b`.

---

## AI Usage

This project was built almost entirely with **Claude Code** (VS Code extension and CLI), with a deliberate workflow:

- **Claude Code as primary IDE assistant** — every feature, refactor, and bugfix went through prompt-driven iteration. Commits authored with AI assistance are tagged `[ai]`.
- **MCP GitHub server** for branch creation, PR open/merge, and review fetch — replaces shelling out to `gh` and lets the agent reason about repo state directly.
- **Custom slash commands** in `.claude/commands/` codify recurring workflows: `/review` (lint + tsc + build before commit), `/create-pr` (self-review, push, open PR with template), `/new-component`, `/new-hook`, `/new-api-route`, `/new-translation`, `/test`.
- **Persistent memory** in `~/.claude/.../memory/` captures stable preferences (e.g. "always run /review before commit", "use `mcp__github__*` not `gh` CLI", "Zod v4 API") so the agent stays consistent across sessions.
- **Groq** powers the production scoring engine — Claude is the developer-side tool, Groq is the runtime-side tool. Different latency/cost trade-offs justify different models.
- **CLAUDE.md** at repo root encodes design tokens, conventions, and scoring weights — the agent reads it on every conversation, eliminating "remind me of the color palette" rounds.

The split — Claude for development, Groq for inference — let me iterate on UX with a strong reasoning model while shipping a runtime that's cheap and fast.

---

## Scoring Model

Each PR gets three independent scores in `[0, 100]`. The total is a weighted sum:

| Dimension       | Weight | What it measures                                                            |
| --------------- | ------ | --------------------------------------------------------------------------- |
| **Impact**      | 0.35   | Real value delivered — meaningful changes vs. trivial fixes                 |
| **AI-Leverage** | 0.25   | Evidence of skillful AI-assisted development                                |
| **Quality**     | 0.40   | Engineering hygiene — focus, cleanliness, tests, description quality        |

```
total = impact * 0.35 + aiLeverage * 0.25 + quality * 0.40
```

**Weight rationale:** Quality dominates (0.40) because code ultimately has to be good — a high-impact PR that breaks the build is worth less than a clean one. Impact is close behind (0.35) because PRs should deliver business value. AI-Leverage (0.25) is a bonus for skillful AI use without being decisive — it rewards good practice without penalizing repos that don't use AI.

**Versioned prompts:** each prompt lives in its own file under `src/prompts/` with a version id that is stored on every scored PR. Released versions are frozen by a fingerprint test; a change means a new file.

**State-aware prompts:** scoring works on **merged AND open PRs**. The prompt branch adapts: open PRs are scored on intent and current state (no merge guarantee), merged PRs are scored on shipped impact. This lets you analyze active development, not just history.

---

## How It Works

```mermaid
flowchart LR
  UI[Browser] -->|repo or PR URL| API["/api/analyze"]
  API --> Cache{in-memory cache<br/>TTL 1 h}
  Cache -->|miss| GH[GitHub API<br/>metadata and diffs]
  GH --> Prompt[versioned prompt<br/>src/prompts]
  Prompt --> Client[LLM client]
  Client --> Adapter[provider adapter<br/>Groq / Gemini / Claude]
  Adapter --> Valid{Zod validation}
  Valid -->|invalid, once| Client
  Valid -->|valid| Total[total computed in code]
  Valid -->|invalid twice| Failed[PR listed as not scored]
  Total --> UI
  Failed --> UI
```

1. **Fetch.** The API route loads PR metadata and changed files from GitHub.
2. **Build the prompt.** Each PR is scored in its own call. Description and diff are truncated to fixed limits so a request fits free-tier token budgets. PR text is written by strangers, so it is input to be judged, not trusted.
3. **Call a provider.** Every provider implements the same small `LLMAdapter` interface (`src/lib/llm`). `LLM_PROVIDER` selects one; the rest of the app does not know which.
4. **Validate.** The reply is parsed and checked against a Zod schema. An invalid reply gets one repair call that includes the validation error. The weighted total is never taken from the model.
5. **Degrade gracefully.** A PR that still fails is shown separately and left out of the totals. Only configuration or authentication errors abort the whole analysis.
6. **Observe.** Each model call writes one structured JSON log line (provider, model, prompt version, latency, tokens), and the same metadata is stored on the result.

### Prompt versioning

A released prompt is frozen: a test hashes everything the model receives and fails if it changes. Improving the prompt means adding a new file (`score.v2.ts` exists, see [Prompt iteration](#prompt-iteration-scorev1-vs-scorev2)), so a stored version id always means the same input and eval runs can be compared. Production still uses `score.v1`.

---

## Evaluation

```mermaid
flowchart LR
  Data[dataset.jsonl<br/>40 PRs with expected ranges] --> Run[bun run eval]
  Snap[committed PR snapshots] --> Run
  Run --> Scorer[same LLM client<br/>as production]
  Scorer --> Partial[progress saved<br/>after every call]
  Partial --> Metrics[metrics]
  Metrics --> Result[evals/results/*.json]
```

`bun run eval` answers "did a change to the prompt, model or code make scoring better or worse?" with numbers instead of impressions.

| Metric | Question it answers |
| --- | --- |
| Schema validity | How often does the model return usable output, first try and after repair? |
| Mean absolute error | How far are scores from the expected ranges? |
| In-range share | How often does a score land inside its expected range? |
| Standard deviation over 3 runs | Does the same PR get the same score twice? |
| Latency p50 / p95 | How long does one PR take, typically and in the bad case? |
| Tokens and cost per PR | What would this cost at list price? |

Expected ranges are checked by a person with `bun run eval:review` (all 40 are reviewed), and reports keep reviewed and draft labels apart. Pull requests that touch prompts or scoring code must pass a [CI gate](evals/README.md#ci-gate) against a committed baseline. Snapshots keep inputs identical between runs. The harness paces itself to the provider's token limit, retries rate limits without counting them against the model, and resumes after a daily quota.

### Latest results

Groq `openai/gpt-oss-120b`, prompt `score.v1`, 40 PRs, 60 calls, scored 2026-12-03 and re-evaluated on 2026-12-06 against the reviewed labels (no new model calls). Source: [evals/results/2026-12-03-groq-score.v1.json](evals/results/2026-12-03-groq-score.v1.json).

**Reviewed labels: 40 of 40 cases. Draft labels: none left.** The table shows the same model outputs against the labels before and after review.

| Labels | Metric | Impact | AI-Leverage | Quality |
| --- | --- | --- | --- | --- |
| Reviewed | Mean absolute error (points) | 13.64 | 9.31 | 5.61 |
| Reviewed | Inside expected range | 37.5% | 77.5% | 90.0% |
| Draft (before review) | Mean absolute error (points) | 13.91 | 8.21 | 5.59 |
| Draft (before review) | Inside expected range | 40.0% | 87.5% | 90.0% |

Total score MAE: 7.13 against reviewed labels, 8.4 against the drafts. Standard deviation over 3 runs on 10 PRs does not depend on labels: 3.36 / 4.1 / 2.42 points, 2.15 for the total.

| Metric | Value |
| --- | --- |
| Schema validity, first try / after repair | 100.0% / 100.0% |
| In range, all dimensions (reviewed labels) | 68.3% |
| Latency p50 / p95 | 1137 ms / 2046 ms |
| Tokens per PR, input / output | 2630 / 299 |
| Estimated list-price cost per PR | $0.00108 |

**Impact is overstated, and review did not change that.** On 25 of 40 PRs the first-run Impact score is above the reviewed range and on none below it (24 of 40 against the drafts). Only 6 of the 40 Impact ranges were edited during review, so the model being generous is the likelier reading than the drafts being strict.

**What review changed.** 22 of 40 cases were edited, 18 were accepted as drafted. The edits were mostly to AI-Leverage (17 cases), which lowered its in-range share from 87.5% to 77.5%; Impact changed in 6 cases and Quality in 3. The 80-100 AI-Leverage labels rest on explicit disclosure in the text the scorer sees (for example "generated with Claude Code", an AI-maintainer bot or Copilot as the author), so the model scoring those PRs lower is a miss on visible evidence. PRs whose description does not mention AI keep a low AI-Leverage range.

**Limits.** One reviewer (the author), 40 cases, one sitting. The reviewer saw the draft ranges, which were written by a Claude model, so anchoring toward them is possible; model scores were hidden. The cases come from a few well-maintained TypeScript and JavaScript repositories. Details, labelling rules and dataset limits: [evals/README.md](evals/README.md).

### Prompt iteration: score.v1 vs score.v2

Hypothesis: the v1 Impact bands are too generous at the low end ("routine bug fix" sits at 40-59), which explains why Impact is above the reviewed range on 25 of 40 PRs. `score.v2` changes only the Impact section of the system prompt (lower anchors, one sentence saying most PRs are routine); a test checks that everything else is identical to v1.

First run of each of the 40 PRs, Groq `openai/gpt-oss-120b`, reviewed labels:

| Metric | v1 | v2 |
| ### Provider comparison

The same prompt (`score.v1`) and the same reviewed labels, first run of each PR, on the 20 PRs that both providers scored (9 from `vitejs/vite`, 9 from `honojs/hono`, 2 from `colinhacks/zod`). Gemini ran on its free tier, which allows 20 calls a day, so only 20 PRs are covered.

| Metric | Groq `openai/gpt-oss-120b` | Gemini `gemini-3.6-flash` | Claude |
| --- | --- | --- | --- |
| Impact: error / inside range | 11.68 / 50.0% | **7.92 / 85.0%** | not measured |
| AI-Leverage: error / inside range | 7.5 / 85.0% | 7.5 / 90.0% | not measured |
| Quality: error / inside range | **6.22 / 90.0%** | 11.72 / 45.0% | not measured |
| Total score: mean absolute error | 6.37 | 6.26 | not measured |
| All three dimensions inside range | 35.0% | 30.0% | not measured |
| Schema validity, first try | 100% | 100% | not measured |
| Latency p50 / p95 | **959 / 1318 ms** | 3929 / 6454 ms | not measured |
| Tokens per PR, input / output | 2309 / 284 | 2527 / 508 | not measured |
| Estimated list-price cost per PR | **$0.00096** | $0.0038 | not measured |
| Std dev over repeated runs | 3.36 / 4.1 / 2.42 (10 PRs, full set) | not measured | not measured |

Gemini scores Impact closer to the reviewed ranges (3 PRs above the range against 10 for Groq on these 20) but overscores Quality (11 of 20 above the range). Groq is about four times faster and four times cheaper at list price. The two errors on Total score cancel out, so on this sample the providers are tied there.

**Limits of this comparison.** 20 PRs from 3 repositories, one run each, one reviewer: differences of a few PRs decide the in-range shares, and the sample leaves out the other four repositories of the dataset, so Groq's figures here differ from its full 40-PR figures above. The expected ranges were drafted by a Claude model and then reviewed by one person who saw the drafts, which may favour Claude when it is added. Costs are list-price estimates; the free tiers cost nothing. One Gemini call took 62 s after repeated rate-limit responses, so its p95 depends on free-tier limits. Claude is not measured because no Anthropic API key was available and it has no free tier. Raw calls: [evals/results/2026-12-06-gemini-score.v1.partial.jsonl](evals/results/2026-12-06-gemini-score.v1.partial.jsonl). Open: the Gemini run is unfinished and resumes with `bun run eval --provider gemini` (20 calls a day); a Claude run needs an API key and a budget.

--- | --- | --- |
| Impact: mean absolute error (points) | 13.64 | **9.49** |
| Impact: inside expected range | 37.5% | **65.0%** |
| Impact: above / below range | 25 / 0 | 4 / 10 |
| AI-Leverage: error / inside range | 9.31 / 77.5% | 8.39 / 72.5% |
| Quality: error / inside range | 5.61 / 90.0% | 5.89 / 82.5% |
| Total score: mean absolute error | 7.13 | **4.02** |
| All three dimensions inside range | 25.0% | 37.5% |
| Latency p50 / p95 | 1138 / 2041 ms | 1056 / 1559 ms |
| Tokens per PR, input / output | 2630 / 299 | 2564 / 315 |
| Estimated list-price cost per PR | $0.00108 | $0.00107 |
| Std dev over 3 runs | 3.36 / 4.1 / 2.42 | not measured |

v2 removes the Impact overshoot but overcorrects: 10 PRs now score below the range, and PRs with a high expected Impact (about 74) score 64 on average against 80 in v1. AI-Leverage and Quality in-range shares dropped slightly although their prompt text did not change, which may be noise or leakage of the "most PRs are routine" sentence; one run cannot tell them apart.

**Limits of this comparison.** The v2 run is incomplete: the provider's daily quota ended it with all 40 first runs saved but only 8 of the 20 repeat calls, so stability was not measured (raw calls: [evals/results/2026-12-06-groq-score.v2.partial.jsonl](evals/results/2026-12-06-groq-score.v2.partial.jsonl)). The v2 anchors were chosen after looking at v1 errors on the same 40 PRs, so there is no held-out test set and the gain is probably overstated. One run per PR, one reviewer, and earlier repeats of the same prompt moved the in-range share by several points. v2 is not the production prompt. Open question: adopt v2, soften its upper bands as `score.v3`, or first get a blind second review of the Impact labels.

--- | --- | --- | --- | --- |
| Mean absolute error (points) | 13.91 | 8.21 | 5.59 | 8.4 |
| Inside expected range | 40.0% | 87.5% | 90.0% | n/a |
| Std dev over 3 runs, 10 PRs (points) | 3.36 | 4.1 | 2.42 | 2.15 |

| Metric | Value |
| --- | --- |
| Schema validity, first try / after repair | 100.0% / 100.0% |
| In range, all dimensions | 72.5% |
| Latency p50 / p95 | 1137 ms / 2046 ms |
| Tokens per PR, input / output | 2630 / 299 |
| Estimated list-price cost per PR | $0.00108 |

Impact is the weakest dimension: on 24 of 40 PRs the first-run score is above the draft range and on none below it. Until the labels are reviewed, it is open whether the model is generous or the drafts are strict.

**The expected ranges are unreviewed drafts** (40 of 40 cases), so error and in-range figures measure agreement with those drafts, not accuracy against human judgement. Details, labelling rules and dataset limits: [evals/README.md](evals/README.md).

---

## Features

- **Repo analysis** — paste any public GitHub URL, pick a scope (merged / open / closed / all) and type filter (feat / fix / chore / etc.) via a dialog, get a full dashboard.
- **Single PR analysis** — paste a PR URL for a deep-dive on one change.
- **Max 5 PRs per analysis** — keeps prompts within context, response quality high, and Groq usage cheap.
- **Example report** — a fixed link, `/results/example`, serves a saved report and labels it as an example. It is built from real eval data by `bun run docs:example-report`, with no live LLM or GitHub calls.
- **Dashboard** — total score, dimension breakdown radar, per-PR cards with rationale, top contributors, recommendations.
- **Share & export** — shareable URL (`?repo=...`) and downloadable PNG score badge.
- **Bilingual UI** — English + Polish, locale prefix routing, full translation parity.
- **Component library** — every UI primitive and section has a Storybook story.

---

## Design Decisions

Distilled from `NOTES.md`:

- **Groq as the default provider** — free tier, fast inference and native JSON mode. All three adapters stay swappable; a partial measured comparison of Groq and Gemini is in [Provider comparison](#provider-comparison).
- **Max 5 PRs (was 20)** — lower MAX keeps the prompt under model context, the response quality higher, and cost predictable. Single-PR mode covers deep-dive cases that the old `MAX=20` was trying to serve.
- **Scope dialog instead of "always merged"** — early versions only scored merged PRs, which under-served repos with active open work or maintainer-style repos. The dialog makes the scope an explicit user choice.
- **Single PR mode** — added so a developer can validate "is this PR good?" before requesting review, separately from scoring a whole repo.
- **Cache key includes scope variant** — `repoUrl + scope + typeFilter` so two analyses with different scopes don't clobber each other in the in-memory `Map`.
- **Share URL only encodes `?repo=`** — scope/typeFilter aren't persisted; on cache miss the user re-picks via the dialog. Simpler URL, no stale-scope foot-guns.
- **PNG badge canvas uses hex literals** — canvas has no Tailwind; values were copied from the `CLAUDE.md` token table to keep them in sync.
- **passport-photo.online style adaptation** — adopted the indigo/purple CTA, PT Serif headings, Inter body, light blue tinted backgrounds. Darkened `text-muted` from `#8C8FA3` → `#6B6F85` because the original failed WCAG AA contrast (2.94:1) on the `#EFF6FA` background.
- **Tailwind v4 `@theme` only, no `tailwind.config.ts`** — all design tokens live in `globals.css`, so the source of truth is one file.
- **`.gitattributes` with `eol=lf`** — fixes CRLF warnings on Windows when `core.autocrlf=true` is global.

---

## Internationalization

Built on `next-intl` with prefix routing:

- `/` → English (default)
- `/pl` → Polish

**Adding a new language:**

1. Add the locale code to `src/i18n/routing.ts` (`locales` array).
2. Create `src/messages/<locale>.json` mirroring `en.json`.
3. Add the language label to `LocaleSwitcher`.
4. Confirm font subsets in `src/app/[locale]/layout.tsx` cover the script (e.g. `latin-ext` for Polish).

`en.json` is the source of truth — every key added there must be added to `pl.json` (or any future locale) in the same commit.

---

## Storybook

```bash
bun run storybook   # http://localhost:6006
```

**Coverage:**
- Every UI primitive in `src/components/ui/*` has a `.stories.ts` (Button, Input, Card, Badge, Container, Section, ScoreRing, Toast, AnimatedNumber, AnalysisScopeDialog).
- Every landing section (Hero, HowItWorks, SocialProof, ScoringDimensions, DashboardPreview, CTASection, HeroForm).
- Every dashboard component (TotalScore, ScoreBreakdown, PRList, PRCard, AuthorStats, AuthorCard, Recommendations, RepoHeader, ShareBar, AnalysisLoading, DashboardSkeleton, PRListControls).
- Shared components (Navbar, Footer, LocaleSwitcher, ErrorState).

Stories use Component Story Format 3 (`satisfies Meta<typeof Component>`) and cover default, all variants, and interactive states (loading / disabled / error).

---

## What I'd Do Next

- **GitHub OAuth** — analyze private repos without users pasting personal tokens.
- **Persistent storage** — swap the in-memory cache for Postgres (Neon or Supabase) so analyses survive restarts and can be revisited.
- **Webhooks** — auto-score PRs when opened/updated, post score as a PR comment.
- **Historical trends** — track score-over-time per repo, show whether a team's PR quality is trending up or down.
- **Team / org analytics** — roll up per-author scores into team dashboards.
- **CI/CD integration** — GitHub Action that fails a PR if score drops below a threshold.
- **More languages** — DE, ES, FR are low-cost to add (translation only).
- **Cross-repo comparison** — pick two repos, compare score distributions side-by-side.
- **Custom scoring weights** — let teams tune the Impact/AI-Leverage/Quality weights for their context.

---

## Project Notes

Scope decisions I made on purpose, and why.

- **Built with Claude Code, in small PRs.** Branch per feature, `[ai]`-tagged commits, self-review through the custom `/review` and `/create-pr` slash commands. The project is a working sample of the AI-assisted workflow it scores other people's PRs against.
- **Model choice followed concrete constraints.** The LLM changed twice (Claude → Gemini → Groq), each time because of a constraint: free-tier access first, then inference latency. A small adapter interface (`src/lib/llm`) keeps each swap contained, and the default provider is still selectable with `LLM_PROVIDER`. A first, partial comparison of Groq and Gemini is in the Evaluation section; Claude is not measured.
- **5 PRs per analysis, deliberately.** Fewer PRs keep prompts within free-tier token limits, keep the response quality higher and the cost predictable. Single-PR mode covers the deep-dive case that a higher limit would otherwise be chasing.
- **Design adapted from passport-photo.online.** I took its style (indigo CTA, PT Serif headings, Inter body, light blue tints) and adapted it to a developer-tool look. The biggest deviation is a darker `text-muted` for WCAG AA contrast: accessible contrast matters more to me than visual fidelity.
