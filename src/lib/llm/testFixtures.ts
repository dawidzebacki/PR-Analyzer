import type { ParsedPR } from "@/types/github";

export function makePR(overrides: Partial<ParsedPR> = {}): ParsedPR {
  return {
    number: 7,
    headSha: "abc123",
    title: "feat: add thing",
    author: "octocat",
    description: "Adds a thing",
    mergedAt: "2026-01-01T00:00:00Z",
    state: "closed",
    filesChanged: 1,
    additions: 10,
    deletions: 2,
    files: [{ filename: "src/a.ts", patch: "+const a = 1;" }],
    ...overrides,
  };
}
