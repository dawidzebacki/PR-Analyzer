import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { caseId, loadDataset, parseDataset } from "./dataset";
import { fixturePath, type Fixture } from "./fixtures";

const dataset = loadDataset();

describe("committed dataset", () => {
  it("has 30 to 50 cases with a 10-PR subset", () => {
    expect(dataset.length).toBeGreaterThanOrEqual(30);
    expect(dataset.length).toBeLessThanOrEqual(50);
    expect(dataset.filter((c) => c.subset)).toHaveLength(10);
  });

  it("has a matching snapshot for every case", () => {
    for (const c of dataset) {
      const path = fixturePath(c);
      expect(existsSync(path), caseId(c)).toBe(true);
      const fixture = JSON.parse(readFileSync(path, "utf8")) as Fixture;
      expect(fixture.pr.number).toBe(c.pr);
      expect(fixture.pr.headSha).toMatch(/^[0-9a-f]{40}$/);
    }
  });

  it("mixes open and merged, docs, refactors, features and AI-assisted work", () => {
    for (const tag of ["open", "merged", "docs", "refactor", "feature", "ai-assisted", "large", "small"]) {
      expect(dataset.some((c) => c.tags.includes(tag)), tag).toBe(true);
    }
  });
});

describe("parseDataset", () => {
  const line = JSON.stringify(dataset[0]);

  it("rejects duplicates and inverted ranges", () => {
    expect(() => parseDataset(`${line}\n${line}`)).toThrow("duplicate");
    const bad = { ...dataset[0], expected: { ...dataset[0].expected, impact: [60, 40] } };
    expect(() => parseDataset(JSON.stringify(bad))).toThrow("line 1");
  });
});
