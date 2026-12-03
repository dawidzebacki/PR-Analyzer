import { renameSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";

import { DATASET_PATH, loadDataset, serializeDataset } from "./lib/dataset";
import { loadFixture } from "./lib/fixtures";
import { reviewCases } from "./lib/review";

const cases = loadDataset();
const pending = cases.filter((c) => c.needs_human_review).length;
if (!pending) {
  console.log(`All ${cases.length} cases are reviewed.`);
  process.exit(0);
}

console.log(`${pending} of ${cases.length} cases still have draft labels.
Judge from what is shown here: it is what the scorer sees. Model scores are deliberately hidden.
Labelling rules: evals/README.md`);

const rl = createInterface({ input: process.stdin });
const lines = rl[Symbol.asyncIterator]();

const summary = await reviewCases(cases, {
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
}
