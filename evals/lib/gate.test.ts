import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { LLMError } from "@/lib/llm";

import { caseId, loadDataset } from "./dataset";
import { fixturePath, type Fixture } from "./fixtures";
import {
  BASELINE_PATH,
  baselineSchema,
  casesSha,
  classifyFailure,
  gateCases,
  judge,
  selectGateRuns,
  summarize,
} from "./gate";
import type { RunRecord } from "./metrics";
import { DailyQuotaError } from "./runner";

const cases = gateCases(loadDataset());
const baseline = baselineSchema.parse(JSON.parse(readFileSync(BASELINE_PATH, "utf8")));
const headShas = new Map(
  cases.map((c) => [caseId(c), (JSON.parse(readFileSync(fixturePath(c), "utf8")) as Fixture).pr.headSha]),
);

const change = (edit: (r: RunRecord) => Partial<RunRecord>) => baseline.runs.map((r) => ({ ...r, ...edit(r) }));
const shift = (r: RunRecord, by: number) => ({ ...r.scores!, impact: Math.max(0, Math.min(100, r.scores!.impact + by)) });

describe("committed baseline", () => {
  it("matches the current ranges and snapshots", () => {
    // Fails after a label edit until: bun run eval:baseline --from evals/baseline.json
    expect(casesSha(cases, headShas)).toBe(baseline.casesSha);
  });

  it("holds 20 calls whose scores it reports correctly", () => {
    expect(selectGateRuns(cases, headShas, baseline.runs)).toHaveLength(20);
    expect(summarize(cases, baseline.runs)).toEqual(baseline.scores);
  });
});

describe("judge", () => {
  it("passes the baseline against itself", () => {
    expect(judge(baseline, cases, baseline.runs).status).toBe("pass");
  });

  it("fails when scores drift out of range", () => {
    const verdict = judge(baseline, cases, change((r) => ({ scores: shift(r, 60) })));

    expect(verdict.status).toBe("fail");
    expect(verdict.reason).toContain("in-range share");
  });

  it("fails when repeated runs disagree more", () => {
    const verdict = judge(baseline, cases, change((r) => (r.run === 2 ? { scores: shift(r, 25) } : {})));

    expect(verdict.reason).toContain("std dev");
  });

  it("fails on unusable output even if the run was cut short", () => {
    const runs = [{ ...baseline.runs[0], outcome: "invalid_response" as const, scores: undefined }];

    expect(judge(baseline, cases, runs, "rate limited").status).toBe("fail");
  });

  it("skips an incomplete run instead of failing it", () => {
    expect(judge(baseline, cases, baseline.runs.slice(0, 7), "daily quota").status).toBe("skipped");
  });
});

describe("classifyFailure", () => {
  it("separates provider trouble from a broken scorer", () => {
    for (const error of [
      new DailyQuotaError("TPD"),
      new LLMError("groq", "rate_limit", "slow down", 429),
      new LLMError("groq", "api", "bad gateway", 502),
      new LLMError("groq", "api", "Connection error."),
    ]) {
      expect(classifyFailure(error)).toBe("unavailable");
    }
    for (const error of [
      new LLMError("groq", "auth", "bad key", 401),
      new LLMError("groq", "api", "model not found", 404),
      new LLMError("groq", "config", "missing"),
      new Error("bug"),
    ]) {
      expect(classifyFailure(error)).toBe("broken");
    }
  });
});
