import Groq from "groq-sdk";
import { z } from "zod/v4";

import { errorFromStatus, requireApiKey } from "./errors";
import type { AdapterOptions, LLMAdapter } from "./types";

export const GROQ_DEFAULT_MODEL = "openai/gpt-oss-120b";

const jsonFailureSchema = z.object({
  error: z.object({
    code: z.literal("json_validate_failed"),
    failed_generation: z.string().optional(),
  }),
});

function failedGeneration(error: InstanceType<typeof Groq.APIError>): string | undefined {
  const parsed = jsonFailureSchema.safeParse(error.error);
  return parsed.success ? (parsed.data.error.failed_generation ?? "") : undefined;
}

export function createGroqAdapter(
  apiKey: string | undefined,
  model: string = GROQ_DEFAULT_MODEL,
  { maxRetries }: AdapterOptions = {},
): LLMAdapter {
  const client = new Groq({
    apiKey: requireApiKey("groq", "GROQ_API_KEY", apiKey),
    ...(maxRetries === undefined ? {} : { maxRetries }),
  });

  return {
    provider: "groq",
    model,
    async complete({ system, messages, signal }) {
      try {
        const completion = await client.chat.completions.create(
          {
            model,
            response_format: { type: "json_object" },
            messages: [{ role: "system", content: system }, ...messages],
          },
          { signal },
        );

        return {
          text: completion.choices[0]?.message?.content ?? "",
          model: completion.model ?? model,
          inputTokens: completion.usage?.prompt_tokens ?? 0,
          outputTokens: completion.usage?.completion_tokens ?? 0,
        };
      } catch (error) {
        if (error instanceof Groq.APIError) {
          const failed = failedGeneration(error);
          if (failed !== undefined) return { text: failed, model, inputTokens: 0, outputTokens: 0 };
          throw errorFromStatus("groq", error.status, error.message);
        }
        throw error;
      }
    },
  };
}
