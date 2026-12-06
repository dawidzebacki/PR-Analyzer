import type { ParsedPR } from "@/types/github";

import { caseId, type EvalCase } from "./dataset";
import type { Job } from "./runner";

/** One run for every case, plus further runs for the cases used to measure stability. */
export function buildJobs(
  cases: EvalCase[],
  prs: Map<string, ParsedPR>,
  runs: number,
  isRepeated: (c: EvalCase) => boolean,
): Job[] {
  const jobs: Job[] = [];
  for (let run = 1; run <= runs; run++) {
    for (const c of cases) {
      if (run === 1 || isRepeated(c)) jobs.push({ id: caseId(c), run, pr: prs.get(caseId(c))! });
    }
  }
  return jobs;
}

/** Roughly 3.5 characters per token for code. */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 3.5);
}
