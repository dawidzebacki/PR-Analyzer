import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

import type { ParsedPR } from "@/types/github";

import { ACTIVE_PROMPT, getPrompt, PROMPTS } from "./index";
import { MAX_DESCRIPTION_CHARS, MAX_DIFF_CHARS } from "./score.v1";
import { IMPACT_V1, IMPACT_V2 } from "./score.v2";
import type { ScoringPrompt } from "./types";

// Exercises both truncation limits and the file cap. Changing it changes the fingerprints.
const pr: ParsedPR = {
  number: 1,
  headSha: "abc123",
  title: "feat: fingerprint",
  author: "octocat",
  description: "d".repeat(4_000),
  mergedAt: null,
  state: "open",
  filesChanged: 12,
  additions: 100,
  deletions: 5,
  files: Array.from({ length: 12 }, (_, i) => ({ filename: `src/f${i}.ts`, patch: "+x\n".repeat(900) })),
};

function fingerprint(prompt: ScoringPrompt): string {
  const parts = [
    prompt.system,
    prompt.buildUserPrompt(pr),
    prompt.buildUserPrompt({ ...pr, mergedAt: "2026-01-01", description: "", files: [] }),
    prompt.buildRepairPrompt("bad"),
  ];
  return createHash("sha256").update(parts.join("\u0000")).digest("hex");
}

// Add a line when you add a version. Never update an existing one: eval results refer to it.
const RELEASED: Record<string, string> = {
  "score.v1": "bd5c1f21c679e779571042d3d88299d9750f355a6af6c775a9a2aeae9b5d79ea",
  "score.v2": "c5e430f65190495a0aa1cd3283e23f912adf1115588f98e104fa7bc67d2376f5",
};

describe("prompt versions", () => {
  it.each(PROMPTS.map((p) => [p.version, p] as const))("%s is unchanged since release", (version, prompt) => {
    expect(fingerprint(prompt)).toBe(RELEASED[version]);
  });

  it("has unique version ids", () => {
    expect(new Set(PROMPTS.map((p) => p.version)).size).toBe(PROMPTS.length);
  });

  it("looks up versions by id", () => {
    expect(getPrompt(ACTIVE_PROMPT.version)).toBe(ACTIVE_PROMPT);
    expect(() => getPrompt("score.v0")).toThrow("score.v1");
  });
});

describe("score.v2", () => {
  const v1 = getPrompt("score.v1");
  const v2 = getPrompt("score.v2");

  it("differs from score.v1 only in the Impact section", () => {
    expect(v2.system).not.toBe(v1.system);
    expect(v2.system.replace(IMPACT_V2, IMPACT_V1)).toBe(v1.system);
  });

  it("sends the same user and repair prompts as score.v1", () => {
    expect(v2.buildUserPrompt(pr)).toBe(v1.buildUserPrompt(pr));
    expect(v2.buildRepairPrompt("bad")).toBe(v1.buildRepairPrompt("bad"));
  });

  it("is not the production prompt until chosen", () => {
    expect(ACTIVE_PROMPT.version).toBe("score.v1");
  });
});

describe("score.v1 user prompt", () => {
  it("bounds the diff and description size", () => {
    const files = Array.from({ length: 30 }, (_, i) => ({ filename: `f${i}.ts`, patch: "x".repeat(5_000) }));
    const text = getPrompt("score.v1").buildUserPrompt({ ...pr, files, description: "d".repeat(50_000) });

    expect(text.length).toBeLessThan(MAX_DIFF_CHARS + MAX_DESCRIPTION_CHARS + 2_000);
    expect(text).toContain("more files not shown");
  });
});
