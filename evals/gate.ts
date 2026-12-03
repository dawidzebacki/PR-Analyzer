import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parseArgs } from "node:util";

import { createAdapter, createLLMClient, resolveProvider } from "@/lib/llm";
import { ACTIVE_PROMPT } from "@/prompts";

import { caseId, loadDataset } from "./lib/dataset";
import { loadFixture } from "./lib/fixtures";
import {
  BASELINE_PATH,
  baselineSchema,
  casesSha,
  classifyFailure,
  formatVerdict,
  GATE_RUNS,
  gateCases,
  isStabilityCase,
  judge,
  selectGateRuns,
  type Verdict,
} from "./lib/gate";
import { buildJobs, estimateTokens } from "./lib/jobs";
import type { RunRecord } from "./lib/metrics";
import { createPacer, runJob } from "./lib/runner";

const { values: args } = parseArgs({
  options: {
    /** Judge saved runs instead of calling the model. */
    result: { type: "string" },
    out: { type: "string", default: "evals/.partial/gate-run.json" },
    tpm: { type: "string" },
  },
});

function finish(verdict: Verdict, context: string): never {
  const report = formatVerdict(verdict, context);
  console.log(report);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);
  // A skipped job is green in GitHub, so it must announce itself.
  if (verdict.status === "skipped") console.log(`::warning title=Eval gate skipped::${verdict.reason}`);
  if (verdict.status === "fail") console.log(`::error title=Eval gate failed::${verdict.reason}`);
  process.exit(verdict.status === "fail" ? 1 : 0);
}

const baseline = baselineSchema.parse(JSON.parse(readFileSync(BASELINE_PATH, "utf8")));
const cases = gateCases(loadDataset());
const prs = new Map<string, Awaited<ReturnType<typeof loadFixture>>["pr"]>();
for (const c of cases) prs.set(caseId(c), (await loadFixture(c)).pr);
const headShas = new Map([...prs].map(([id, pr]) => [id, pr.headSha]));

const about = (provider: string, model: string, prompt: string) =>
  `Baseline: ${baseline.meta.provider} / ${baseline.meta.model}, ${baseline.meta.promptVersion}, ${baseline.meta.date}. This run: ${provider} / ${model}, ${prompt}.`;

// Checked before any model call, so a stale baseline costs nothing.
if (casesSha(cases, headShas) !== baseline.casesSha) {
  finish(
    {
      status: "fail",
      reason: `Expected ranges or snapshots changed since the baseline. Update it deliberately: bun run eval:baseline --from ${BASELINE_PATH}`,
      checks: [],
    },
    "",
  );
}

if (args.result) {
  const saved = JSON.parse(readFileSync(args.result, "utf8")) as {
    meta: { provider: string; model: string; promptVersion: string };
    runs: RunRecord[];
  };
  const records = selectGateRuns(cases, headShas, saved.runs);
  finish(judge(baseline, cases, records), about(saved.meta.provider, saved.meta.model, saved.meta.promptVersion));
}

const provider = resolveProvider();
const keyName = `${provider.toUpperCase()}_API_KEY`;
if (!process.env[keyName]) {
  // Pull requests from forks get no secrets. Anywhere else a missing key is a broken setup.
  const fork = process.env.EVAL_GATE_FORK === "true";
  finish(
    { status: fork ? "skipped" : "fail", reason: `${keyName} is not available`, checks: [] },
    "",
  );
}

const adapter = createAdapter(process.env, { maxRetries: 0 });
const client = createLLMClient(adapter, ACTIVE_PROMPT);
const pace = createPacer(Number(args.tpm ?? (provider === "groq" ? 8000 : 0)));
const jobs = buildJobs(cases, prs, GATE_RUNS, isStabilityCase);

console.info = () => {};
const records: RunRecord[] = [];
let interrupted: string | undefined;
for (const [index, job] of jobs.entries()) {
  await pace(estimateTokens(ACTIVE_PROMPT.system + ACTIVE_PROMPT.buildUserPrompt(job.pr)));
  try {
    const record = await runJob(client, job);
    records.push(record);
    const s = record.scores;
    console.log(`[${index + 1}/${jobs.length}] ${job.id} run ${job.run}: ${s ? `${s.impact}/${s.aiLeverage}/${s.quality}` : record.outcome}`);
    // Nothing later can rescue a run with unusable output, so stop spending quota.
    if (record.outcome !== "ok") break;
  } catch (error) {
    const message = (error instanceof Error ? error.message : String(error)).replace(/org_\w+/g, "org").slice(0, 300);
    if (classifyFailure(error) === "broken") {
      finish({ status: "fail", reason: `The scorer failed on ${job.id}: ${message}`, checks: [] }, "");
    }
    interrupted = `provider unavailable or rate limited (${message})`;
    break;
  }
}

const context = about(provider, adapter.model, ACTIVE_PROMPT.version);
mkdirSync(dirname(args.out), { recursive: true });
writeFileSync(
  args.out,
  `${JSON.stringify({ meta: { date: new Date().toISOString().slice(0, 10), provider, model: adapter.model, promptVersion: ACTIVE_PROMPT.version }, runs: records }, null, 2)}\n`,
);
finish(judge(baseline, cases, records, interrupted), context);
