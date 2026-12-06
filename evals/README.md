# Evaluation

Measures how the PR scorer behaves on 40 real public pull requests.

> **Labels:** all 40 cases were reviewed by one person (the dataset author) on 2026-12-06. The draft
> ranges were written by a Claude model and the reviewer saw them, so anchoring is possible. New cases start as
> drafts (`needs_human_review: true`) and are reported separately until reviewed.

## Files

| Path | Contents |
| --- | --- |
| `dataset.jsonl` | One case per line: repo, PR number, tags, expected range per dimension, reason |
| `fixtures/` | Snapshot of each PR as the scorer sees it, so runs are reproducible and need no GitHub calls |
| `results/` | One JSON file per completed run: settings, metrics and every individual call |
| `run.ts`, `lib/` | The harness |

## Running

```bash
bun run eval                      # full dataset with the default provider
bun run eval --subset             # the 10-PR subset
bun run eval --provider gemini
bun run eval --limit 3            # smoke test, writes no result file
bun run eval --rescore evals/results/<file>.json   # after editing labels; no model calls
bun run eval --help
```

Free tiers are small. Progress is saved after every call, so if a daily quota runs out, run the same
command again later. A full run is 40 first runs plus 2 extra runs for each of the 10 subset PRs.

## CI gate

`.github/workflows/eval.yml` runs on pull requests that touch prompts, the model layer, scoring
code or the harness. It scores the 10-PR subset (5 of them three times, 20 calls) with the default
provider and compares with `baseline.json`:

| Check | Fails when |
| --- | --- |
| Schema validity | any call gives no usable score |
| In-range share | drops more than 10 points below the baseline |
| Standard deviation | rises more than 2.5 points above the baseline |

MAE is reported by `bun run eval` but not gated. In-range share is judged
only relative to the baseline, which is pinned to a hash of the expected ranges and snapshots: after
changing either, the gate (and a unit test) asks for a deliberate update.

The tolerances live in `baseline.json`. They are starting values: three runs of the same prompt on
the subset already differed by 6.7 points of in-range share, and a five-case deviation is noisy.

Rate limits, provider outages and fork pull requests (no secrets) mark the gate **skipped**: the job
stays green and raises a warning. Authentication errors and other failures turn it red.

```bash
bun run eval:gate                                   # run the gate locally
bun run eval:gate --result evals/results/<file>     # judge saved runs, no model calls
bun run eval --subset                               # after an intended behaviour change ...
bun run eval:baseline --from evals/results/<file>   # ... accept its result as the new baseline
bun run eval:baseline --from evals/baseline.json    # after label edits, no model calls
```

## Metrics

- **Schema validity:** share of calls with a valid score, on the first try and after one repair retry.
- **MAE:** mean absolute difference between the first run's score and the midpoint of the expected
  range. The expected total is derived from the three midpoints.
- **In range:** share of first-run scores inside the expected range.
- **Stability:** sample standard deviation over repeated runs of a subset PR, averaged over PRs.
- **Latency:** p50 and p95 per scored PR, including a repair call; time spent waiting for rate limits is excluded.
- **Cost:** tokens times the paid list price in `lib/pricing.ts`. Free-tier calls are not billed.

Rate limits and provider outages are retried and never counted against the model.

## Labelling rules

Label only what the scorer is given: title, description, author, state, size and diff. Commit
messages and review threads are not sent to the model.

- **Impact and quality** follow the bands in the prompt (`src/prompts/score.v1.ts`).
- **AI-Leverage** needs visible evidence. An explicit disclosure or an AI author: high. AI used for a
  side task: low to middle. A ticked "AI policy" checkbox alone is not evidence.
- Ranges are usually about 20 points wide.

**Bias to watch:** the draft labels were written by a Claude model and then reviewed by one person who
saw them. Claude may be favoured when providers are compared; keep this in mind.

## Reviewing labels

```bash
bun run eval:review            # every draft case
bun run eval:review --subset   # only the 10 cases the CI gate uses
```

For each draft case it shows the PR title, size, files, a diff excerpt and the current ranges, then
lets you accept, edit ranges and reason, view more, skip or quit. Accepting sets
`needs_human_review: false` and `reviewed_at`. Progress is saved after every accepted case. Model
scores are not shown, so they cannot anchor the judgement.

Afterwards, update saved results without model calls with `--rescore`. Every report lists error and
in-range figures **separately for reviewed and draft labels**.

## Dataset limits

- Small and drawn from a few well-maintained TypeScript and JavaScript repositories, so low-quality
  PRs are under-represented.
- Open PRs are frozen at the moment of the snapshot.
- GitHub returns the first 30 changed files; the scorer reads at most 10.
- Snapshots contain excerpts of public PRs from MIT-licensed repositories.
