import type { PRScore } from "@/types/scoring";

import { caseId, DIMENSIONS, type Dimension, type EvalCase } from "./dataset";

export interface RunRecord {
  id: string;
  run: number;
  headSha: string;
  /** "ok", or why the model gave no usable score. */
  outcome: "ok" | "invalid_response" | "refusal" | "too_large";
  attempts: number;
  scores?: PRScore;
  summary?: string;
  model: string;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
}

type Scored = Dimension | "total";

const SCORED: Scored[] = [...DIMENSIONS, "total"];

/** Agreement with expected ranges, for one group of cases. */
export interface Agreement {
  /** Cases in the group that have a scored first run. */
  cases: number;
  /** Mean absolute error against the midpoint of each expected range, first run only. */
  mae: Record<Scored, number | null>;
  /** Share of first-run scores inside the expected range. */
  inRange: Record<Dimension | "overall", number | null>;
}

export interface Metrics {
  cases: number;
  calls: number;
  /** Share of calls whose first answer passed validation. */
  firstAttemptValidity: number | null;
  /** Share of calls with a valid score after the repair retry. */
  schemaValidity: number | null;
  /** All cases together. Mixes reviewed and draft labels; use `labels` to judge accuracy. */
  mae: Agreement["mae"];
  inRange: Agreement["inRange"];
  labels: { reviewed: Agreement; draft: Agreement };
  /** Mean over cases of the sample standard deviation across repeated runs. */
  stability: { cases: number; runs: number; stdDev: Record<Scored, number | null> };
  latencyMs: { p50: number | null; p95: number | null };
  tokensPerPR: { input: number | null; output: number | null };
}

export function mean(values: number[]): number | null {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

export function sampleStdDev(values: number[]): number | null {
  if (values.length < 2) return null;
  const avg = mean(values)!;
  return Math.sqrt(values.reduce((s, v) => s + (v - avg) ** 2, 0) / (values.length - 1));
}

/** Linear interpolation between closest ranks. */
export function percentile(values: number[], p: number): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = (p / 100) * (sorted.length - 1);
  const low = Math.floor(rank);
  const high = Math.ceil(rank);
  return sorted[low] + (sorted[high] - sorted[low]) * (rank - low);
}

function round(value: number | null, digits = 3): number | null {
  return value === null ? null : Number(value.toFixed(digits));
}

// The expected total follows from the three expected midpoints.
function midpoints(c: EvalCase): Record<Scored, number> {
  const mid = (d: Dimension) => (c.expected[d][0] + c.expected[d][1]) / 2;
  const impact = mid("impact");
  const aiLeverage = mid("aiLeverage");
  const quality = mid("quality");
  return { impact, aiLeverage, quality, total: impact * 0.35 + aiLeverage * 0.25 + quality * 0.4 };
}

function byScore<T>(build: (key: Scored) => T): Record<Scored, T> {
  return Object.fromEntries(SCORED.map((k) => [k, build(k)])) as Record<Scored, T>;
}

function agreement(first: RunRecord[], known: Map<string, EvalCase>): Agreement {
  const errors = byScore((key) =>
    first.map((r) => Math.abs(r.scores![key] - midpoints(known.get(r.id)!)[key])),
  );
  const hits = (d: Dimension) =>
    first.filter((r) => {
      const [low, high] = known.get(r.id)!.expected[d];
      return r.scores![d] >= low && r.scores![d] <= high;
    }).length;

  return {
    cases: first.length,
    mae: byScore((key) => round(mean(errors[key]), 2)),
    inRange: {
      impact: share(hits("impact"), first.length),
      aiLeverage: share(hits("aiLeverage"), first.length),
      quality: share(hits("quality"), first.length),
      overall: share(DIMENSIONS.reduce((s, d) => s + hits(d), 0), first.length * DIMENSIONS.length),
    },
  };
}

function share(n: number, d: number): number | null {
  return d ? round(n / d) : null;
}

export function computeMetrics(cases: EvalCase[], records: RunRecord[]): Metrics {
  const known = new Map(cases.map((c) => [caseId(c), c]));
  const relevant = records.filter((r) => known.has(r.id));
  const ok = relevant.filter((r) => r.outcome === "ok" && r.scores);
  const first = ok.filter((r) => r.run === 1);

  // Refusals and oversized requests are not schema failures, so they are left out of validity.
  const judged = relevant.filter((r) => r.outcome === "ok" || r.outcome === "invalid_response");

  const all = agreement(first, known);
  const labelled = (draft: boolean) =>
    agreement(first.filter((r) => known.get(r.id)!.needs_human_review === draft), known);

  const repeated = new Map<string, PRScore[]>();
  for (const r of ok) repeated.set(r.id, [...(repeated.get(r.id) ?? []), r.scores!]);
  const groups = [...repeated.values()].filter((g) => g.length > 1);

  return {
    cases: new Set(relevant.map((r) => r.id)).size,
    calls: relevant.length,
    firstAttemptValidity: share(judged.filter((r) => r.outcome === "ok" && r.attempts === 1).length, judged.length),
    schemaValidity: share(judged.filter((r) => r.outcome === "ok").length, judged.length),
    mae: all.mae,
    inRange: all.inRange,
    labels: { reviewed: labelled(false), draft: labelled(true) },
    stability: {
      cases: groups.length,
      runs: groups.length ? Math.max(...groups.map((g) => g.length)) : 0,
      stdDev: byScore((key) => round(mean(groups.map((g) => sampleStdDev(g.map((s) => s[key]))!)), 2)),
    },
    latencyMs: {
      p50: round(percentile(ok.map((r) => r.latencyMs), 50), 0),
      p95: round(percentile(ok.map((r) => r.latencyMs), 95), 0),
    },
    tokensPerPR: {
      input: round(mean(relevant.map((r) => r.inputTokens)), 0),
      output: round(mean(relevant.map((r) => r.outputTokens)), 0),
    },
  };
}
