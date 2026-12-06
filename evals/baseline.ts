import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { caseId, loadDataset } from "./lib/dataset";
import { loadFixture } from "./lib/fixtures";
import {
  BASELINE_PATH,
  baselineSchema,
  casesSha,
  DEFAULT_TOLERANCES,
  gateCases,
  selectGateRuns,
  summarize,
} from "./lib/gate";
import type { RunRecord } from "./lib/metrics";

const { values: args } = parseArgs({ options: { from: { type: "string" } } });
if (!args.from) {
  console.error(`bun run eval:baseline --from <file>
  <file> is a result from "bun run eval", a gate run, or ${BASELINE_PATH} itself to re-judge the
  same saved calls after the expected ranges changed. No model calls are made.`);
  process.exit(1);
}

const saved = JSON.parse(readFileSync(args.from, "utf8")) as {
  meta: { date: string; provider: string; model: string; promptVersion: string; source?: string };
  runs: RunRecord[];
};
const cases = gateCases(loadDataset());
const headShas = new Map<string, string>();
for (const c of cases) headShas.set(caseId(c), (await loadFixture(c)).pr.headSha);

const runs = selectGateRuns(cases, headShas, saved.runs);
const scores = summarize(cases, runs);
const previous = existsSync(BASELINE_PATH)
  ? baselineSchema.parse(JSON.parse(readFileSync(BASELINE_PATH, "utf8")))
  : undefined;

const baseline = baselineSchema.parse({
  meta: {
    date: saved.meta.date,
    provider: saved.meta.provider,
    model: saved.meta.model,
    promptVersion: saved.meta.promptVersion,
    // Re-judging keeps pointing at the run the calls originally came from.
    source: saved.meta.source ?? args.from.replaceAll("\\", "/"),
  },
  tolerances: previous?.tolerances ?? DEFAULT_TOLERANCES,
  casesSha: casesSha(cases, headShas),
  scores,
  runs,
});
writeFileSync(BASELINE_PATH, `${JSON.stringify(baseline, null, 2)}\n`);

if (previous) console.log("Previous:", previous.scores);
console.log("New:     ", scores);
console.log(`Saved ${BASELINE_PATH}. Commit it together with the change that justifies it.`);
