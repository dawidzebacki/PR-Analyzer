# Evaluation

Measures how the PR scorer behaves on 40 real public pull requests.

> **The labels are drafts.** Every case has `needs_human_review: true`. Until a person has checked
> them, error and in-range figures describe agreement with a draft, not accuracy.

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

**Bias to watch:** the draft labels were written by a Claude model. Review them before comparing
providers, or Claude may be favoured.

## Reviewing labels

```bash
bun run eval:review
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
