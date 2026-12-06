import { LLMError, type LLMClient } from "@/lib/llm";
import type { ParsedPR } from "@/types/github";

import type { RunRecord } from "./metrics";

export interface Job {
  id: string;
  run: number;
  pr: ParsedPR;
}

/** The provider's daily quota is spent; the run can be resumed later. */
export class DailyQuotaError extends Error {}

const BACKOFF_MS = [10_000, 20_000, 40_000, 60_000, 60_000];

export function isDailyQuota(message: string): boolean {
  return /per day|\bTPD\b|\bRPD\b|PerDay/i.test(message);
}

/** Rate limits, provider errors and lost connections: nothing the change under test caused. */
export function isUnavailable(error: LLMError): boolean {
  if (error.kind === "rate_limit") return true;
  return error.kind === "api" && (error.status === undefined || error.status >= 500);
}

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Scores one job. A model that answers badly produces a record, because that is a result.
 * Rate limits and outages are retried and then thrown, so they never count against the model.
 */
export async function runJob(
  client: LLMClient,
  job: Job,
  { wait = sleep, log = console.warn }: { wait?: typeof sleep; log?: (message: string) => void } = {},
): Promise<RunRecord> {
  const base = { id: job.id, run: job.run, headSha: job.pr.headSha };

  for (let retry = 0; ; retry++) {
    try {
      const result = await client.scorePR(job.pr, { signal: AbortSignal.timeout(120_000) });
      const { llm } = result;
      return {
        ...base,
        outcome: "ok",
        attempts: llm.attempts,
        scores: result.scores,
        summary: result.summary,
        model: llm.model,
        latencyMs: llm.latencyMs,
        inputTokens: llm.inputTokens,
        outputTokens: llm.outputTokens,
      };
    } catch (error) {
      if (!(error instanceof LLMError)) throw error;

      const kind = error.kind === "truncated" ? "invalid_response" : error.kind;
      if (kind === "invalid_response" || kind === "refusal" || kind === "too_large") {
        return {
          ...base,
          outcome: kind,
          attempts: error.usage?.attempts ?? 1,
          model: error.usage?.model ?? "",
          latencyMs: error.usage?.latencyMs ?? 0,
          inputTokens: error.usage?.inputTokens ?? 0,
          outputTokens: error.usage?.outputTokens ?? 0,
        };
      }
      if (isDailyQuota(error.message)) throw new DailyQuotaError(error.message);

      const transient = isUnavailable(error);
      if (!transient || retry >= BACKOFF_MS.length) throw error;
      log(`  ${job.id} run ${job.run}: ${error.status ?? error.kind}, retrying in ${BACKOFF_MS[retry] / 1000}s`);
      await wait(BACKOFF_MS[retry]);
    }
  }
}

/** Keeps estimated input tokens inside a rolling one-minute window. */
export function createPacer(
  tokensPerMinute: number,
  { now = Date.now, wait = sleep }: { now?: () => number; wait?: typeof sleep } = {},
) {
  let window: { at: number; tokens: number }[] = [];

  return async function reserve(tokens: number): Promise<void> {
    if (!tokensPerMinute) return;
    for (;;) {
      window = window.filter((entry) => now() - entry.at < 60_000);
      const used = window.reduce((s, e) => s + e.tokens, 0);
      // A request larger than the whole budget still goes through once the window is empty.
      if (!window.length || used + tokens <= tokensPerMinute) break;
      await wait(60_000 - (now() - window[0].at) + 50);
    }
    window.push({ at: now(), tokens });
  };
}
