import { z } from "zod/v4";

import { calculateTotal } from "@/lib/score";

export const MAX_SUMMARY_CHARS = 600;

const dimensionSchema = z.number().int().min(0).max(100);

// What the model must return. The total is never taken from the model.
export const llmScoreSchema = z.object({
  impact: dimensionSchema,
  aiLeverage: dimensionSchema,
  quality: dimensionSchema,
  /** Short rationale shown on the PR card. */
  summary: z.string().trim().min(1).max(MAX_SUMMARY_CHARS),
});

// Handed to providers that can constrain output. Ranges and lengths are enforced by Zod above.
export const llmScoreJsonSchema: Record<string, unknown> = {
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

// The validated result of scoring one PR.
export const scoreResultSchema = llmScoreSchema
  .pick({ summary: true })
  .extend({
    scores: z
      .object({
        impact: dimensionSchema,
        aiLeverage: dimensionSchema,
        quality: dimensionSchema,
        total: dimensionSchema,
      })
      .refine((s) => s.total === calculateTotal(s.impact, s.aiLeverage, s.quality), {
        error: "total does not match the weighted sum of the dimensions",
      }),
  });
