import Groq from "groq-sdk";

import { errorFromStatus, requireApiKey } from "./errors";
import type { LLMAdapter } from "./types";

export const GROQ_DEFAULT_MODEL = "openai/gpt-oss-120b";

export function createGroqAdapter(
  apiKey: string | undefined,
  model: string = GROQ_DEFAULT_MODEL,
): LLMAdapter {
  const client = new Groq({ apiKey: requireApiKey("groq", "GROQ_API_KEY", apiKey) });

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
          throw errorFromStatus("groq", error.status, error.message);
        }
        throw error;
      }
    },
  };
}
