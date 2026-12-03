import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { createAdapter, createLLMClient, PROVIDERS, type ProviderName } from "@/lib/llm";
import { ACTIVE_PROMPT, getPrompt } from "@/prompts";

import { caseId, loadDataset, type EvalCase } from "./lib/dataset";
import { loadFixture } from "./lib/fixtures";
import { computeMetrics, type RunRecord } from "./lib/metrics";
import { findPrice } from "./lib/pricing";
import { formatSummary, type ResultMeta } from "./lib/report";
import { createPacer, DailyQuotaError, runJob, type Job } from "./lib/runner";

const USAGE = `bun run eval [options]
  --provider groq|gemini|anthropic   default: LLM_PROVIDER or groq
  --prompt <version>                 default: the active prompt
  --subset                           only the 10-PR subset
  --stability-runs <n>               runs per subset PR (default 3)
  --limit <n>                        smoke test on the first n PRs; writes no result file
  --tpm <n>                          pace to n tokens per minute, 0 = off (default 8000 for groq)
  --fresh                            discard saved progress
  --fetch-only                       create missing GitHub snapshots and exit
  --rescore <result.json>            recompute metrics from saved runs with the current labels
  --out <path>                       result file path`;

const RESULTS_DIR = "evals/results";
const PARTIAL_DIR = "evals/.partial";

const { values: args } = parseArgs({
  options: {
    provider: { type: "string" },
    prompt: { type: "string" },
    subset: { type: "boolean", default: false },
    "stability-runs": { type: "string", default: "3" },
    limit: { type: "string" },
    tpm: { type: "string" },
    fresh: { type: "boolean", default: false },
    "fetch-only": { type: "boolean", default: false },
    rescore: { type: "string" },
    out: { type: "string" },
    help: { type: "boolean", default: false },
  },
});

function buildMeta(
  base: Omit<ResultMeta, "datasetCases" | "datasetSha" | "unreviewedLabels" | "estimatedCostPerPRUsd" | "priceSource">,
  cases: EvalCase[],
  records: RunRecord[],
): ResultMeta {
  const price = findPrice(base.provider as ProviderName, base.model);
  const spent = records.reduce(
    (s, r) => s + r.inputTokens * (price?.inputPerMillion ?? 0) + r.outputTokens * (price?.outputPerMillion ?? 0),
    0,
  );
  return {
    ...base,
    datasetCases: cases.length,
    datasetSha: createHash("sha256")
      .update(readFileSync("evals/dataset.jsonl", "utf8").replaceAll("\r\n", "\n"))
      .digest("hex")
      .slice(0, 12),
    unreviewedLabels: cases.filter((c) => c.needs_human_review).length,
    estimatedCostPerPRUsd: price && records.length ? Number((spent / 1e6 / records.length).toFixed(6)) : null,
    priceSource: price ? `${price.source} (checked ${price.checkedOn})` : null,
  };
}

function writeResult(path: string, meta: ResultMeta, cases: EvalCase[], records: RunRecord[]) {
  const metrics = computeMetrics(cases, records);
  writeFileSync(path, `${JSON.stringify({ meta, metrics, runs: records }, null, 2)}\n`);
  console.log(`\n${formatSummary(meta, metrics)}\n\nSaved ${path}`);
}

async function main(): Promise<number> {
  if (args.help) {
    console.log(USAGE);
    return 0;
  }

  for (const name of ["limit", "stability-runs", "tpm"] as const) {
    const value = args[name];
    const minimum = name === "tpm" ? 0 : 1;
    if (value !== undefined && !(Number.isInteger(Number(value)) && Number(value) >= minimum)) {
      throw new Error(`--${name} must be a whole number of at least ${minimum}`);
    }
  }

  const dataset = loadDataset();

  if (args.rescore) {
    const saved = JSON.parse(readFileSync(args.rescore, "utf8")) as { meta: ResultMeta; runs: RunRecord[] };
    const cases = dataset.filter((c) => !saved.meta.subsetOnly || c.subset);
    writeResult(args.rescore, buildMeta(saved.meta, cases, saved.runs), cases, saved.runs);
    return 0;
  }

  let cases = dataset.filter((c) => !args.subset || c.subset);
  if (args.limit) cases = cases.slice(0, Number(args.limit));

  const fixtures = new Map<string, Awaited<ReturnType<typeof loadFixture>>>();
  for (const c of cases) fixtures.set(caseId(c), await loadFixture(c));
  if (args["fetch-only"]) {
    console.log(`${fixtures.size} snapshots ready`);
    return 0;
  }

  const provider = args.provider ?? process.env.LLM_PROVIDER ?? "groq";
  if (!PROVIDERS.includes(provider as ProviderName)) throw new Error(USAGE);
  const adapter = createAdapter({ ...process.env, LLM_PROVIDER: provider }, { maxRetries: 0 });
  const prompt = args.prompt ? getPrompt(args.prompt) : ACTIVE_PROMPT;
  const client = createLLMClient(adapter, prompt);
  const stabilityRuns = Number(args["stability-runs"]);
  const pace = createPacer(Number(args.tpm ?? (provider === "groq" ? 8000 : 0)));

  const jobs: Job[] = [];
  for (let run = 1; run <= stabilityRuns; run++) {
    for (const c of cases) {
      if (run === 1 || c.subset) jobs.push({ id: caseId(c), run, pr: fixtures.get(caseId(c))!.pr });
    }
  }

  const slug = `${provider}-${adapter.model.replace(/[^\w.-]+/g, "_")}-${prompt.version}`;
  const partial = `${PARTIAL_DIR}/${slug}.jsonl`;
  mkdirSync(PARTIAL_DIR, { recursive: true });
  if (args.fresh) rmSync(partial, { force: true });

  // Saved progress is reused only for the same snapshot of the same PR.
  const key = (id: string, run: number, sha: string) => `${id}|${run}|${sha}`;
  const done = new Map<string, RunRecord>();
  if (existsSync(partial)) {
    for (const line of readFileSync(partial, "utf8").split("\n").filter(Boolean)) {
      const record = JSON.parse(line) as RunRecord;
      done.set(key(record.id, record.run, record.headSha), record);
    }
  }

  // One JSON log line per call is noise here; the result file holds the same data.
  console.info = () => {};

  const records: RunRecord[] = [];
  let failed = 0;
  for (const [index, job] of jobs.entries()) {
    const saved = done.get(key(job.id, job.run, job.pr.headSha));
    if (saved) {
      records.push(saved);
      continue;
    }
    // Roughly 3.5 characters per token for code.
    await pace(Math.ceil((prompt.system.length + prompt.buildUserPrompt(job.pr).length) / 3.5));
    try {
      const record = await runJob(client, job);
      appendFileSync(partial, `${JSON.stringify(record)}\n`);
      records.push(record);
      const s = record.scores;
      console.log(`[${index + 1}/${jobs.length}] ${job.id} run ${job.run}: ${s ? `${s.impact}/${s.aiLeverage}/${s.quality}` : record.outcome} (${record.latencyMs} ms)`);
    } catch (error) {
      if (error instanceof DailyQuotaError) {
        console.error(`\nDaily quota reached after ${records.length}/${jobs.length} calls. Run the same command again later to resume.`);
        return 2;
      }
      const message = error instanceof Error ? error.message.replace(/org_\w+/g, "org") : String(error);
      console.error(`[${index + 1}/${jobs.length}] ${job.id} run ${job.run} failed: ${message.slice(0, 200)}`);
      if (error instanceof Error && /auth|config/.test((error as { kind?: string }).kind ?? "")) return 1;
      failed++;
      // Several failures in a row mean the provider is down, not that one PR is odd.
      if (failed >= 5) break;
    }
  }

  const complete = records.length === jobs.length;
  const model = records.find((r) => r.model)?.model ?? adapter.model;
  const date = new Date().toISOString().slice(0, 10);
  const meta = buildMeta(
    { date, provider, model: adapter.model, promptVersion: prompt.version, subsetOnly: args.subset, stabilityRuns },
    cases,
    records,
  );
  if (model !== adapter.model) console.log(`Model reported by the provider: ${model}`);

  if (!complete || args.limit) {
    console.log(`\n${formatSummary(meta, computeMetrics(cases, records))}`);
    if (complete) return 0;
    console.error(`\nIncomplete: ${records.length}/${jobs.length} calls. No result file written; run again to resume.`);
    return 2;
  }

  mkdirSync(RESULTS_DIR, { recursive: true });
  const name = `${date}-${provider}-${prompt.version}${args.subset ? "-subset" : ""}.json`;
  writeResult(args.out ?? `${RESULTS_DIR}/${name}`, meta, cases, records);
  rmSync(partial, { force: true });
  return 0;
}

process.exit(await main());
