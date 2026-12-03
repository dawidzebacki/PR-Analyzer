import { calculateTotal } from "@/lib/score";
import { ACTIVE_PROMPT, type ScoringPrompt } from "@/prompts";
import { llmScoreJsonSchema } from "@/schemas/score";
import type { ParsedPR } from "@/types/github";
import type { LLMCallMetadata, ScoreResult } from "@/types/scoring";

import { LLMError } from "./errors";
import { logLLMCall } from "./log";
import type { LLMAdapter, LLMMessage, LLMResponse } from "./types";
import { validateScore } from "./validate";

// The first answer plus one repair attempt.
const MAX_ATTEMPTS = 2;

export interface ScoreOptions {
  signal?: AbortSignal;
}

export interface LLMClient {
  scorePR(input: ParsedPR, options?: ScoreOptions): Promise<ScoreResult>;
}

export function createLLMClient(
  adapter: LLMAdapter,
  prompt: ScoringPrompt = ACTIVE_PROMPT,
): LLMClient {
  return {
    async scorePR(input, options) {
      const messages: LLMMessage[] = [{ role: "user", content: prompt.buildUserPrompt(input) }];
      // Totals across attempts, so a repaired result reports what it really cost.
      const totals = { latencyMs: 0, inputTokens: 0, outputTokens: 0 };
      let lastError = "";
      let lastCall: LLMCallMetadata | undefined;

      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        const startedAt = performance.now();
        const call = (response?: LLMResponse): LLMCallMetadata => ({
          provider: adapter.provider,
          model: response?.model ?? adapter.model,
          promptVersion: prompt.version,
          latencyMs: Math.round(performance.now() - startedAt),
          inputTokens: response?.inputTokens ?? 0,
          outputTokens: response?.outputTokens ?? 0,
          attempts: attempt,
        });

        let response: LLMResponse;
        try {
          response = await adapter.complete({
            system: prompt.system,
            messages: [...messages],
            jsonSchema: llmScoreJsonSchema,
            signal: options?.signal,
          });
        } catch (error) {
          logLLMCall({
            ...call(),
            prNumber: input.number,
            outcome: "error",
            error: error instanceof Error ? error.message.slice(0, 500) : String(error),
          });
          throw error;
        }

        const metadata = call(response);
        lastCall = metadata;
        totals.latencyMs += metadata.latencyMs;
        totals.inputTokens += metadata.inputTokens;
        totals.outputTokens += metadata.outputTokens;

        const result = validateScore(response.text);
        if (result.ok) {
          logLLMCall({ ...metadata, prNumber: input.number, outcome: "ok" });
          const { impact, aiLeverage, quality, summary } = result.data;
          return {
            number: input.number,
            scores: { impact, aiLeverage, quality, total: calculateTotal(impact, aiLeverage, quality) },
            summary,
            llm: { ...metadata, ...totals },
          };
        }

        lastError = result.error;
        logLLMCall({
          ...metadata,
          prNumber: input.number,
          outcome: "invalid_response",
          error: lastError.slice(0, 500),
        });
        messages.push(
          { role: "assistant", content: response.text || "(empty response)" },
          { role: "user", content: prompt.buildRepairPrompt(lastError) },
        );
      }

      const failure = new LLMError(
        adapter.provider,
        "invalid_response",
        `Model returned an invalid score twice: ${lastError}`,
      );
      if (lastCall) failure.usage = { ...lastCall, ...totals };
      throw failure;
    },
  };
}
