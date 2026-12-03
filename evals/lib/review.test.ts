import { describe, expect, it } from "vitest";

import { makePR } from "@/lib/llm/testFixtures";

import { parseDataset, serializeDataset, type EvalCase } from "./dataset";
import { describeCase, parseRange, reviewCases } from "./review";

const cases: EvalCase[] = [1, 2, 3].map((pr) => ({
  repo: "o/r",
  pr,
  tags: ["merged"],
  expected: { impact: [40, 60], aiLeverage: [0, 20], quality: [60, 80] },
  reason: "draft",
  needs_human_review: true,
  subset: false,
}));

async function review(answers: string[], input: EvalCase[] = cases) {
  const saves: EvalCase[][] = [];
  const output: string[] = [];
  const summary = await reviewCases(input, {
    io: { print: (t) => output.push(t), ask: async () => answers.shift() ?? null },
    loadPR: async (c) => makePR({ number: c.pr }),
    save: (updated) => saves.push([...updated]),
    now: () => new Date("2026-12-03T10:00:00Z"),
  });
  return { summary, saved: saves.at(-1), output: output.join("\n") };
}

describe("parseRange", () => {
  it("accepts two ordered numbers and rejects the rest", () => {
    expect(parseRange("40-60")).toEqual([40, 60]);
    expect(parseRange(" 5 25 ")).toEqual([5, 25]);
    for (const bad of ["60-40", "0-101", "50", "a-b", ""]) expect(parseRange(bad), bad).toBeNull();
  });
});

describe("reviewCases", () => {
  it("marks accepted cases as reviewed and leaves skipped ones alone", async () => {
    const { summary, saved } = await review(["a", "s", "q"]);

    expect(summary).toEqual({ accepted: 1, skipped: 1, remaining: 2 });
    expect(saved![0]).toMatchObject({ needs_human_review: false, reviewed_at: "2026-12-03T10:00:00.000Z" });
    expect(saved![1]).toEqual(cases[1]);
    expect(parseDataset(serializeDataset(saved!))).toEqual(saved);
  });

  it("saves edited ranges and reason once accepted", async () => {
    const { saved, output } = await review(["e", "90-10", "10-30", "", "70-90", "checked", "a"]);

    expect(output).toContain("low first");
    expect(saved![0].expected).toEqual({ impact: [10, 30], aiLeverage: [0, 20], quality: [70, 90] });
    expect(saved![0].reason).toBe("checked");
  });

  it("discards an edit that is skipped", async () => {
    const { saved } = await review(["e", "10-30", "", "", "", "s"]);

    expect(saved).toBeUndefined();
  });

  it("stops cleanly when input ends and skips cases already reviewed", async () => {
    const done = { ...cases[0], needs_human_review: false, reviewed_at: "2026-12-01T00:00:00.000Z" };
    const { summary, output } = await review([], [done, cases[1]]);

    expect(summary).toEqual({ accepted: 0, skipped: 0, remaining: 1 });
    expect(output).toContain("1 of 1");
    expect(output).not.toContain("o/r#1 ");
  });
});

describe("describeCase", () => {
  it("strips terminal control sequences from PR text", () => {
    const text = describeCase(cases[0], makePR({ title: "evil\u001b[2J\u202etitle" }));

    expect(text).not.toMatch(/[\u001b\u202e]/);
    expect(text).toContain("evil[2Jtitle");
  });
});

describe("dataset review fields", () => {
  it("requires reviewed_at exactly on reviewed cases", () => {
    expect(() => parseDataset(JSON.stringify({ ...cases[0], needs_human_review: false }))).toThrow("reviewed_at");
  });
});
