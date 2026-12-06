import { renameSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { parseArgs } from "node:util";

import { DATASET_PATH, loadDataset, serializeDataset } from "./lib/dataset";
import { loadFixture } from "./lib/fixtures";
import { reviewCases } from "./lib/review";

const { values: args } = parseArgs({ options: { subset: { type: "boolean", default: false } } });
const cases = loadDataset();
const wanted = (c: (typeof cases)[number]) => !args.subset || c.subset;
const pending = cases.filter((c) => c.needs_human_review && wanted(c)).length;
if (!pending) {
  console.log(args.subset ? "The 10-PR subset is reviewed." : `All ${cases.length} cases are reviewed.`);
  process.exit(0);
}

console.log(`${pending} cases to review${args.subset ? " in the 10-PR subset" : ""}.
Judge from what is shown here: it is what the scorer sees. Model scores are deliberately hidden.
Labelling rules: evals/README.md`);

const rl = createInterface({ input: process.stdin });
const lines = rl[Symbol.asyncIterator]();

const summary = await reviewCases(cases, {
  include: wanted,
  io: {
    print: (text) => console.log(text),
    ask: async (question) => {
      process.stdout.write(question);
      const next = await lines.next();
      return next.done ? null : next.value;
    },
  },
  loadPR: async (c) => (await loadFixture(c)).pr,
  save: (updated) => {
    writeFileSync(`${DATASET_PATH}.tmp`, serializeDataset(updated));
    renameSync(`${DATASET_PATH}.tmp`, DATASET_PATH);
  },
});
rl.close();

console.log(`\nAccepted ${summary.accepted}, skipped ${summary.skipped}, ${summary.remaining} still draft.`);
if (summary.accepted) {
  console.log("Update saved results without model calls: bun run eval --rescore evals/results/<file>.json");
  console.log("If subset ranges changed: bun run eval:baseline --from evals/baseline.json");
}
