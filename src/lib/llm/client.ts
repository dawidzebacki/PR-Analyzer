import { z } from "zod/v4";

import { calculateTotal } from "@/lib/score";
import { buildUserPrompt, PROMPT_VERSION, SCORING_SYSTEM_PROMPT } from "@/lib/prompts";
import type { ParsedPR } from "@/types/github";
import type { LLMCallMetadata, ScoreResult } from "@/types/scoring";

import { logLLMCall } from "./log";
import type { LLMAdapter, LLMResponse } from "./types";

const llmScoreSchema = z.object({
  impact: z.number().min(0).max(100),
  aiLeverage: z.number().min(0).max(100),
  quality: z.number().min(0).max(100),
  summary: z.string(),
});

const llmScoreJsonSchema: Record<string, unknown> = {
  type: "object",
  properties: {
    impact: { type: "integer" },
    aiLeverage: { type: "integer" },
    quality: { type: "integer" },
    summary: { type: "string" },
  },
  required: ["impact", "aiLeverage", "quality", "summary"],
  additionalProperties: false,
};

export interface ScoreOptions {
  signal?: AbortSignal;
}

export interface LLMClient {
  scorePR(input: ParsedPR, options?: ScoreOptions): Promise<ScoreResult>;
}

export function createLLMClient(adapter: LLMAdapter): LLMClient {
  return {
    async scorePR(input, options) {
      const startedAt = performance.now();
      const metadata = (response?: LLMResponse): LLMCallMetadata => ({
        provider: adapter.provider,
        model: response?.model ?? adapter.model,
        promptVersion: PROMPT_VERSION,
        latencyMs: Math.round(performance.now() - startedAt),
        inputTokens: response?.inputTokens ?? 0,
        outputTokens: response?.outputTokens ?? 0,
      });

      let response: LLMResponse | undefined;
      try {
        response = await adapter.complete({
          system: SCORING_SYSTEM_PROMPT,
          messages: [{ role: "user", content: buildUserPrompt(input) }],
          jsonSchema: llmScoreJsonSchema,
          signal: options?.signal,
        });
        const parsed = llmScoreSchema.parse(JSON.parse(response.text));
        const llm = metadata(response);
        logLLMCall({ ...llm, prNumber: input.number, outcome: "ok" });

        const { impact, aiLeverage, quality, summary } = parsed;
        return {
          number: input.number,
          scores: { impact, aiLeverage, quality, total: calculateTotal(impact, aiLeverage, quality) },
          summary,
          llm,
        };
      } catch (error) {
        logLLMCall({
          ...metadata(response),
          prNumber: input.number,
          outcome: response ? "invalid_response" : "error",
          error: error instanceof Error ? error.message.slice(0, 500) : String(error),
        });
        throw error;
      }
    },
  };
}
