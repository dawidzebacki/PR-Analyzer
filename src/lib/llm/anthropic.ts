import Anthropic from "@anthropic-ai/sdk";

import { errorFromStatus, LLMError, requireApiKey } from "./errors";
import type { AdapterOptions, LLMAdapter } from "./types";

export const ANTHROPIC_DEFAULT_MODEL = "claude-opus-5-5";

// Models that accept server-side refusal fallbacks in "default" mode.
const FALLBACK_MODELS = ["claude-opus-5-5", "claude-sonnet-5-5", "claude-fable-5-2"];

const MAX_OUTPUT_TOKENS = 16_000;

export function createAnthropicAdapter(
  apiKey: string | undefined,
  model: string = ANTHROPIC_DEFAULT_MODEL,
  { maxRetries }: AdapterOptions = {},
): LLMAdapter {
  const client = new Anthropic({
    apiKey: requireApiKey("anthropic", "ANTHROPIC_API_KEY", apiKey),
    ...(maxRetries === undefined ? {} : { maxRetries }),
  });

  return {
    provider: "anthropic",
    model,
    async complete({ system, messages, jsonSchema, signal }) {
      try {
        const response = await client.beta.messages.create(
          {
            model,
            max_tokens: MAX_OUTPUT_TOKENS,
            system,
            messages,
            output_config: {
              effort: "low",
              format: { type: "json_schema", schema: jsonSchema },
            },
            ...(FALLBACK_MODELS.includes(model)
              ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
              : {}),
          },
          { signal },
        );

        if (response.stop_reason === "refusal") {
          throw new LLMError("anthropic", "refusal", "Claude declined to score this pull request");
        }
        if (response.stop_reason === "max_tokens") {
          throw new LLMError("anthropic", "truncated", "Claude response hit the output token limit");
        }

        const { usage } = response;
        return {
          text: response.content
            .map((block) => (block.type === "text" ? block.text : ""))
            .join(""),
          model: response.model,
          inputTokens:
            usage.input_tokens +
            (usage.cache_creation_input_tokens ?? 0) +
            (usage.cache_read_input_tokens ?? 0),
          outputTokens: usage.output_tokens,
        };
      } catch (error) {
        if (error instanceof Anthropic.APIError) {
          throw errorFromStatus("anthropic", error.status, error.message);
        }
        throw error;
      }
    },
  };
}
