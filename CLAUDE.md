# PR Analyzer

## About
Tool for analyzing GitHub pull requests. Scores PRs on Impact, AI-Leverage, and Quality.
Landing page style based on passport-photo.online (indigo/purple CTA, PT Serif headings, Inter body, light blue-tinted backgrounds).

## Workflow
- Before every commit: run `.claude/review.md` (review all changed files + run lint/tsc/build), report results, wait for user approval
- To create PR: run `.claude/create-pr.md` (self-review, checks, commit, push, open PR)

## Code Conventions

### Naming
- Components: PascalCase, named exports (exception: Next.js pages use default)
- Hooks: camelCase, prefix `use`
- Types/Interfaces: PascalCase, NO `I` prefix — just `PullRequest`, `ScoreResult`
- Component files: PascalCase.tsx (e.g., `ScoreCard.tsx`)
- Lib/hooks files: camelCase.ts (e.g., `useAnalyze.ts`)

### TypeScript
- Strict mode, no `any` (use `unknown` + type narrowing)
- Interfaces for objects, type aliases for unions and utility types
- Zod schemas for runtime validation, infer types from them

### React Components
- Functional components only
- Explicit `"use client"` on EVERY component using hooks/interactivity
- Props interface above component, not inline
- Destructure props in function parameter

### Styling (Tailwind)
- Mobile-first (no prefix = mobile, `md:` = tablet, `lg:` = desktop)
- Custom colors from design tokens, NEVER hardcoded hex values in JSX
- Spacing: use Tailwind scale (p-4, gap-6, etc.), not arbitrary values
- NEVER use `@apply` in CSS — only utility classes in JSX

### i18n (next-intl)
- NEVER hardcode user-facing strings — always use translation keys
- Use `useTranslations('namespace')` in components (works in both server and client components)
- Translation keys: nested by section, e.g. `hero.title`, `nav.howItWorks`
- Keep `en.json` as source of truth, `pl.json` as translation
- Use `Link` from `@/i18n/navigation` for locale-aware links (not `next/link`)
- Add both EN and PL translations when adding new user-facing text
- Font subsets include `latin-ext` for Polish characters
- In async server components, use `getTranslations` from `next-intl/server` (not `useTranslations`)

### Storybook
- Stories colocated with components as `ComponentName.stories.ts`
- Every UI primitive (`src/components/ui/*`) MUST have stories
- Landing/dashboard sections: stories encouraged
- Use Component Story Format (CSF3) with `satisfies Meta<typeof Component>`
- Import from `@storybook/nextjs-vite` (not `@storybook/react`)
- Cover: default state, all variants, interactive states (loading, disabled, error)

### Error Handling
- API routes: always try/catch, return proper HTTP status + JSON error
- Frontend: Error boundaries + error states in components
- Never swallow errors (empty catch)

### Git
- Commit messages: `type: description` (feat, fix, chore, docs, refactor, style)
- Tag `[ai]` in AI-generated commits
- NEVER squash commits
- NEVER force push to main

## Design System
Style based on passport-photo.online. Before building or styling UI, use the `design-system` skill (tokens, fonts, typography, layout, buttons, animations) and `DESIGN-REFERENCE.md`.

## Scoring Model

### Dimensions (0-100 each)
| Dimension | Description | Weight |
|-----------|-------------|--------|
| Impact | Does the PR deliver real value? Meaningful changes vs trivial fixes | 0.35 |
| AI-Leverage | Is there evidence of AI-assisted development? Higher = better | 0.25 |
| Quality | Engineering quality: focus, cleanliness, tests, descriptions | 0.40 |

### Total Score
```
total = impact * 0.35 + aiLeverage * 0.25 + quality * 0.40
```

### Weight Rationale
- Quality (0.40) — highest because code ultimately needs to be good
- Impact (0.35) — important that PRs have business meaning
- AI-Leverage (0.25) — bonus for skillful AI usage, but not dominant

## Limits and Edge Cases
- Max 5 PRs per analysis (`MAX_PRS_TO_ANALYZE` in `src/constants`); single-PR mode covers deep dives
- GitHub API: 60 req/h without token, 5000 with token
- Cache: in-memory Map, TTL 1 hour
- Analysis timeout: max 280s (function limit 300s) — free-tier token limits force waits between PRs
- No merged PRs → clear message, suggest a different repo
- Private repo → access denied message
- Rate limit → message + suggest token
- Invalid URL → Zod validation on client side
