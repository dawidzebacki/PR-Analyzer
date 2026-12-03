import { describe, expect, it } from "vitest";

import type { EvalCase } from "./dataset";
import { computeMetrics, percentile, sampleStdDev, type RunRecord } from "./metrics";

const cases: EvalCase[] = [1, 2].map((pr) => ({
  repo: "o/r",
  pr,
  tags: [],
  expected: { impact: [40, 60], aiLeverage: [0, 20], quality: [60, 80] },
  reason: "x",
  needs_human_review: true,
  subset: pr === 1,
}));

function record(pr: number, run: number, impact: number, extra: Partial<RunRecord> = {}): RunRecord {
  return {
    id: `o/r#${pr}`,
    run,
    headSha: "s",
    outcome: "ok",
    attempts: 1,
    scores: { impact, aiLeverage: 10, quality: 70, total: 0 },
    model: "m",
    latencyMs: 100 * run,
    inputTokens: 1000,
    outputTokens: 100,
    ...extra,
  };
}

describe("statistics", () => {
  it("interpolates percentiles", () => {
    expect(percentile([40, 10, 30, 20], 50)).toBe(25);
    expect(percentile([10, 20, 30, 40, 50], 95)).toBeCloseTo(48);
    expect(percentile([], 50)).toBeNull();
  });

  it("uses the sample standard deviation", () => {
    expect(sampleStdDev([2, 4, 6])).toBe(2);
    expect(sampleStdDev([5])).toBeNull();
  });
});

describe("computeMetrics", () => {
  const records = [
    record(1, 1, 50),
    record(1, 2, 54),
    record(1, 3, 58),
    record(2, 1, 90, { attempts: 2 }),
  ];

  it("measures error and range hits on first runs only", () => {
    const m = computeMetrics(cases, records);

    expect(m.mae.impact).toBe(20); // |50-50| and |90-50|
    expect(m.mae.quality).toBe(0);
    expect(m.inRange.impact).toBe(0.5);
    expect(m.inRange.overall).toBeCloseTo(0.833, 3);
  });

  it("reports reviewed and draft labels separately", () => {
    const mixed = [cases[0], { ...cases[1], needs_human_review: false, reviewed_at: "2026-12-03T00:00:00.000Z" }];
    const m = computeMetrics(mixed, records);

    expect(m.labels.draft).toMatchObject({ cases: 1, mae: { impact: 0 } });
    expect(m.labels.reviewed).toMatchObject({ cases: 1, mae: { impact: 40 } });
    expect(computeMetrics(cases, records).labels.reviewed).toMatchObject({ cases: 0, mae: { impact: null } });
  });

  it("separates first-try validity from validity after repair", () => {
    const failed = record(2, 2, 0, { outcome: "invalid_response", scores: undefined, attempts: 2 });
    const refused = record(2, 3, 0, { outcome: "refusal", scores: undefined });
    const m = computeMetrics(cases, [...records, failed, refused]);

    expect(m.firstAttemptValidity).toBe(0.6);
    expect(m.schemaValidity).toBe(0.8);
  });

  it("averages the deviation over repeated cases and ignores unknown ids", () => {
    const m = computeMetrics(cases, [...records, record(99, 1, 0)]);

    expect(m.stability).toMatchObject({ cases: 1, runs: 3 });
    expect(m.stability.stdDev.impact).toBe(4);
    expect(m.cases).toBe(2);
  });

  it("returns nulls rather than zeros when there is nothing to measure", () => {
    const m = computeMetrics(cases, []);

    expect(m.schemaValidity).toBeNull();
    expect(m.mae.impact).toBeNull();
    expect(m.latencyMs.p50).toBeNull();
  });
});
