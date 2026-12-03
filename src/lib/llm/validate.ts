import { z } from "zod/v4";

import { llmScoreSchema } from "@/schemas/score";

export type LLMScore = z.infer<typeof llmScoreSchema>;

export type ValidationResult = { ok: true; data: LLMScore } | { ok: false; error: string };

export function validateScore(text: string): ValidationResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { ok: false, error: `Response is not valid JSON: ${reason}` };
  }

  const parsed = llmScoreSchema.safeParse(json);
  return parsed.success
    ? { ok: true, data: parsed.data }
    : { ok: false, error: z.prettifyError(parsed.error) };
}
