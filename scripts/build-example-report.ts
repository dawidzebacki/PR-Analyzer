// Builds src/data/exampleReport.json: a saved report of real, already scored pull requests.
// Inputs are the committed eval snapshots (PR metadata) and the first run of a committed eval
// result (scores and summaries produced by the model). Nothing is scored or fetched here.
// Usage: bun run docs:example-report
import { readFileSync, writeFileSync } from "node:fs";

import { calculateTotal } from "../src/lib/score";
import { calculateAuthorStats, generateRecommendations } from "../src/lib/scoring";
import { repoAnalysisSchema } from "../src/schemas";
import type { PRAnalysis } from "../src/types/scoring";

const REPO = "honojs/hono";
const PR_NUMBERS = [5693, 5686, 5681, 5680, 5451];
const RESULT_FILE = "evals/results/2026-12-03-groq-score.v1.json";
const OUT_FILE = "src/data/exampleReport.json";

interface Snapshot {
  pr: {
    number: number;
    title: string;
    author: string;
    description: string;
    state: "open" | "closed";
    mergedAt: string | null;
    filesChanged: number;
    additions: number;
    deletions: number;
  };
}

interface Run {
  id: string;
  run: number;
  outcome: string;
  attempts: number;
  scores: PRAnalysis["scores"];
  summary: string;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
}

interface Meta {
  date: string;
  provider: "groq" | "gemini" | "anthropic";
  model: string;
  promptVersion: string;
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf-8")) as T;
}

const result = readJson<{ meta: Meta; runs: Run[] }>(RESULT_FILE);

const prs: PRAnalysis[] = PR_NUMBERS.map((number) => {
  const { pr } = readJson<Snapshot>(`evals/fixtures/${REPO.replace("/", "__")}__${number}.json`);
  const run = result.runs.find((r) => r.id === `${REPO}#${number}` && r.run === 1);
  if (!run || run.outcome !== "ok") throw new Error(`No successful first run for ${REPO}#${number}`);
  if (pr.mergedAt === null) throw new Error(`${REPO}#${number} is not merged`);

  return {
    number: pr.number,
    title: pr.title,
    author: pr.author,
    description: pr.description,
    state: pr.state,
    mergedAt: pr.mergedAt,
    filesChanged: pr.filesChanged,
    additions: pr.additions,
    deletions: pr.deletions,
    scores: run.scores,
    summary: run.summary,
    llm: {
      provider: result.meta.provider,
      model: result.meta.model,
      promptVersion: result.meta.promptVersion,
      latencyMs: run.latencyMs,
      inputTokens: run.inputTokens,
      outputTokens: run.outputTokens,
      attempts: run.attempts,
    },
  };
});

const mean = (pick: (p: PRAnalysis) => number) =>
  Math.round(prs.reduce((sum, p) => sum + pick(p), 0) / prs.length);
const impact = mean((p) => p.scores.impact);
const aiLeverage = mean((p) => p.scores.aiLeverage);
const quality = mean((p) => p.scores.quality);
const total = calculateTotal(impact, aiLeverage, quality);

const report = repoAnalysisSchema.parse({
  repoUrl: `https://github.com/${REPO}`,
  repoName: REPO,
  // The eval result records only the day, so the time is midnight UTC.
  analyzedAt: `${result.meta.date}T00:00:00.000Z`,
  totalScore: total,
  scores: { impact, aiLeverage, quality, total },
  prs,
  recommendations: generateRecommendations(prs),
  authorStats: calculateAuthorStats(prs),
});

writeFileSync(OUT_FILE, `${JSON.stringify(report, null, 2)}\n`);
console.log(`Wrote ${OUT_FILE}: ${REPO}, ${prs.length} PRs, total ${total}`);
