import { createHash } from "node:crypto";
import { z } from "zod/v4";

import { LLMError } from "@/lib/llm";

import { caseId, DIMENSIONS, type EvalCase } from "./dataset";
import { computeMetrics, mean, type RunRecord } from "./metrics";
import { DailyQuotaError, isUnavailable } from "./runner";

export const BASELINE_PATH = "evals/baseline.json";
export const GATE_RUNS = 3;

/** Run three times to watch stability: every second case of the 10-PR subset. */
export const STABILITY_IDS = [
  "vitejs/vite#24289",
  "honojs/hono#5681",
  "honojs/hono#5525",
  "TanStack/query#12694",
  "microsoft/vscode#347186",
];

// The same prompt on the same ten PRs moved in-range share by 6.7 points between runs.
export const DEFAULT_TOLERANCES = { inRangeDrop: 0.1, stdDevRise: 2.5 };

export function gateCases(dataset: EvalCase[]): EvalCase[] {
  const cases = dataset.filter((c) => c.subset);
  const missing = STABILITY_IDS.filter((id) => !cases.some((c) => caseId(c) === id));
  if (missing.length) throw new Error(`stability cases missing from the subset: ${missing.join(", ")}`);
  return cases;
}

export const isStabilityCase = (c: EvalCase) => STABILITY_IDS.includes(caseId(c));

/** Changes when the gate would be judged against different inputs or expected ranges. */
export function casesSha(cases: EvalCase[], headShas: Map<string, string>): string {
  const material = cases.map((c) => [caseId(c), headShas.get(caseId(c)), DIMENSIONS.map((d) => c.expected[d])]);
  return createHash("sha256").update(JSON.stringify(material)).digest("hex").slice(0, 12);
}

export interface GateScores {
  calls: number;
  schemaValidity: number | null;
  /** First run, all three dimensions. */
  inRange: number | null;
  /** Mean of the three per-dimension standard deviations over the stability cases. */
  stdDev: number | null;
}

export function summarize(cases: EvalCase[], records: RunRecord[]): GateScores {
  const m = computeMetrics(cases, records);
  const deviations = DIMENSIONS.map((d) => m.stability.stdDev[d]).filter((v) => v !== null);
  const stdDev = mean(deviations);
  return {
    calls: m.calls,
    schemaValidity: m.schemaValidity,
    inRange: m.inRange.overall,
    stdDev: stdDev === null ? null : Number(stdDev.toFixed(2)),
  };
}

const recordSchema = z.custom<RunRecord>((v) => typeof v === "object" && v !== null && "id" in v);

export const baselineSchema = z.object({
  meta: z.object({
    date: z.string(),
    provider: z.string(),
    model: z.string(),
    promptVersion: z.string(),
    source: z.string(),
  }),
  tolerances: z.object({ inRangeDrop: z.number().min(0).max(1), stdDevRise: z.number().min(0) }),
  casesSha: z.string(),
  scores: z.object({
    calls: z.number(),
    schemaValidity: z.number(),
    inRange: z.number(),
    stdDev: z.number(),
  }),
  runs: z.array(recordSchema),
});

export type Baseline = z.infer<typeof baselineSchema>;

/** Picks the gate's calls out of saved runs; every one must exist, be valid and match the snapshot. */
export function selectGateRuns(
  cases: EvalCase[],
  headShas: Map<string, string>,
  records: RunRecord[],
): RunRecord[] {
  const wanted = cases.flatMap((c) =>
    Array.from({ length: isStabilityCase(c) ? GATE_RUNS : 1 }, (_, i) => ({ id: caseId(c), run: i + 1 })),
  );
  return wanted.map(({ id, run }) => {
    const found = records.find((r) => r.id === id && r.run === run && r.headSha === headShas.get(id));
    if (!found) throw new Error(`no saved call for ${id} run ${run} on the current snapshot`);
    return found;
  });
}

export function classifyFailure(error: unknown): "unavailable" | "broken" {
  if (error instanceof DailyQuotaError) return "unavailable";
  if (error instanceof LLMError) return isUnavailable(error) ? "unavailable" : "broken";
  if (error instanceof Error && /AbortError|TimeoutError/.test(error.name)) return "unavailable";
  if (error instanceof TypeError && /fetch failed/i.test(error.message)) return "unavailable";
  return "broken";
}

export interface Check {
  name: string;
  passed: boolean;
  baseline: string;
  current: string;
  limit: string;
}

export interface Verdict {
  status: "pass" | "fail" | "skipped";
  reason: string;
  checks: Check[];
}

const percent = (v: number | null) => (v === null ? "n/a" : `${(v * 100).toFixed(1)}%`);
const points = (v: number | null) => (v === null ? "n/a" : v.toFixed(2));

export function judge(
  baseline: Baseline,
  cases: EvalCase[],
  records: RunRecord[],
  interrupted?: string,
): Verdict {
  const invalid = records.filter((r) => r.outcome !== "ok");
  // A bad answer is a finding even when the run could not be finished.
  if (invalid.length) {
    return {
      status: "fail",
      reason: `Unusable model output: ${invalid.map((r) => `${r.id} (${r.outcome})`).join(", ")}`,
      checks: [],
    };
  }
  if (interrupted || records.length < baseline.scores.calls) {
    return {
      status: "skipped",
      reason: `Not judged, ${records.length}/${baseline.scores.calls} calls completed: ${interrupted ?? "run incomplete"}`,
      checks: [],
    };
  }

  const now = summarize(cases, records);
  const { tolerances, scores } = baseline;
  const epsilon = 1e-9;
  const minInRange = scores.inRange - tolerances.inRangeDrop;
  const maxStdDev = scores.stdDev + tolerances.stdDevRise;
  const checks: Check[] = [
    {
      name: "schema validity",
      passed: now.schemaValidity === 1,
      baseline: percent(scores.schemaValidity),
      current: percent(now.schemaValidity),
      limit: "100%",
    },
    {
      name: "in-range share",
      passed: now.inRange !== null && now.inRange >= minInRange - epsilon,
      baseline: percent(scores.inRange),
      current: percent(now.inRange),
      limit: `>= ${percent(minInRange)}`,
    },
    {
      name: "std dev (points)",
      passed: now.stdDev !== null && now.stdDev <= maxStdDev + epsilon,
      baseline: points(scores.stdDev),
      current: points(now.stdDev),
      limit: `<= ${points(maxStdDev)}`,
    },
  ];
  const failed = checks.filter((c) => !c.passed).map((c) => c.name);
  return {
    status: failed.length ? "fail" : "pass",
    reason: failed.length ? `Worse than the baseline: ${failed.join(", ")}` : "Within tolerance of the baseline",
    checks,
  };
}

export function formatVerdict(verdict: Verdict, context: string): string {
  const rows = verdict.checks.map(
    (c) => `| ${c.passed ? "pass" : "FAIL"} | ${c.name} | ${c.baseline} | ${c.current} | ${c.limit} |`,
  );
  const table = rows.length
    ? `\n\n| Result | Check | Baseline | This run | Allowed |\n| --- | --- | --- | --- | --- |\n${rows.join("\n")}`
    : "";
  return `## Eval gate: ${verdict.status.toUpperCase()}\n\n${verdict.reason}\n\n${context}${table}\n`;
}
