import { describe, expect, it } from "vitest";

import { calculateTotal } from "@/lib/score";
import { repoAnalysisSchema } from "@/schemas";

import exampleReport from "./exampleReport.json";

describe("saved example report", () => {
  const report = repoAnalysisSchema.parse(exampleReport);

  it("matches the analysis schema", () => {
    expect(report.prs.length).toBeGreaterThan(0);
  });

  it("has totals computed from its dimensions", () => {
    for (const pr of report.prs) {
      const { impact, aiLeverage, quality, total } = pr.scores;
      expect(total).toBe(calculateTotal(impact, aiLeverage, quality));
    }
    expect(report.totalScore).toBe(report.scores.total);
  });

  it("describes only merged PRs of one repository", () => {
    expect(report.prs.every((pr) => pr.mergedAt !== null)).toBe(true);
    expect(report.repoUrl).toBe(`https://github.com/${report.repoName}`);
  });
});
