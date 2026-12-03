import type { Metrics } from "./metrics";

export interface ResultMeta {
  date: string;
  provider: string;
  model: string;
  promptVersion: string;
  subsetOnly: boolean;
  datasetCases: number;
  /** Short hash of dataset.jsonl, labels included. */
  datasetSha: string;
  /** While above zero, accuracy figures compare against draft labels. */
  unreviewedLabels: number;
  stabilityRuns: number;
  estimatedCostPerPRUsd: number | null;
  priceSource: string | null;
}

const show = (v: number | null, suffix = "") => (v === null ? "n/a" : `${v}${suffix}`);
const percent = (v: number | null) => (v === null ? "n/a" : `${(v * 100).toFixed(1)}%`);

export function formatSummary(meta: ResultMeta, m: Metrics): string {
  const rows: [string, string][] = [
    ["provider / model", `${meta.provider} / ${meta.model}`],
    ["prompt version", meta.promptVersion],
    ["cases / calls", `${m.cases} / ${m.calls}`],
    ["schema validity (first try / after repair)", `${percent(m.firstAttemptValidity)} / ${percent(m.schemaValidity)}`],
    ["MAE impact / aiLeverage / quality / total", [m.mae.impact, m.mae.aiLeverage, m.mae.quality, m.mae.total].map((v) => show(v)).join(" / ")],
    ["in range impact / aiLeverage / quality", [m.inRange.impact, m.inRange.aiLeverage, m.inRange.quality].map(percent).join(" / ")],
    ["in range overall", percent(m.inRange.overall)],
    [`std dev impact / aiLeverage / quality / total (${m.stability.cases} PRs, ${m.stability.runs} runs)`, [m.stability.stdDev.impact, m.stability.stdDev.aiLeverage, m.stability.stdDev.quality, m.stability.stdDev.total].map((v) => show(v)).join(" / ")],
    ["latency p50 / p95", `${show(m.latencyMs.p50, " ms")} / ${show(m.latencyMs.p95, " ms")}`],
    ["tokens per PR in / out", `${show(m.tokensPerPR.input)} / ${show(m.tokensPerPR.output)}`],
    ["estimated list-price cost per PR", meta.estimatedCostPerPRUsd === null ? "n/a" : `$${meta.estimatedCostPerPRUsd}`],
  ];
  const width = Math.max(...rows.map(([label]) => label.length));
  const table = rows.map(([label, value]) => `${label.padEnd(width)}  ${value}`).join("\n");
  const warning = meta.unreviewedLabels
    ? `\n\nWARNING: ${meta.unreviewedLabels} of ${meta.datasetCases} labels are unreviewed drafts. MAE and in-range figures are not accuracy against ground truth.`
    : "";
  return table + warning;
}
