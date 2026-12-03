import type { z } from "zod/v4";

import type {
  prScoreSchema,
  prAnalysisSchema,
  repoAnalysisSchema,
  authorStatSchema,
  llmCallSchema,
  failedPRSchema,
} from "@/schemas";

export type PRScore = z.infer<typeof prScoreSchema>;

export type PRAnalysis = z.infer<typeof prAnalysisSchema>;

export type RepoAnalysis = z.infer<typeof repoAnalysisSchema>;

export type AuthorStats = z.infer<typeof authorStatSchema>;

export type LLMCallMetadata = z.infer<typeof llmCallSchema>;

export interface ScoreResult {
  number: number;
  scores: PRScore;
  summary: string;
  llm: LLMCallMetadata;
}

export type FailedPR = z.infer<typeof failedPRSchema>;

export type PRFailureReason = FailedPR["reason"];
