import { z } from "zod/v4";

import { PR_SCOPES, PR_TYPE_PREFIXES } from "@/constants";

// --- Primitives ---

export const repoUrlSchema = z
  .url({ error: "Please enter a valid URL" })
  .regex(
    /github\.com\/[\w.-]+\/[\w.-]+/,
    "URL must be a valid GitHub repository or pull request (e.g. github.com/owner/repo or github.com/owner/repo/pull/123)",
  );

export const prScopeSchema = z.enum(PR_SCOPES);

export const prTypeFilterSchema = z.array(z.enum(PR_TYPE_PREFIXES));

export const scoreSchema = z.number().min(0).max(100);

// --- Composite Scores ---

export const prScoreSchema = z.object({
  impact: scoreSchema,
  aiLeverage: scoreSchema,
  quality: scoreSchema,
  total: scoreSchema,
});

// --- Author Stats ---

export const authorStatSchema = z.object({
  author: z.string(),
  prCount: z.number().int().min(0),
  avgScores: prScoreSchema,
  prs: z.array(z.number().int()),
});

export const prStateSchema = z.enum(["open", "closed"]);

// --- LLM call metadata ---

export const llmCallSchema = z.object({
  provider: z.enum(["groq", "gemini", "anthropic"]),
  model: z.string(),
  promptVersion: z.string(),
  latencyMs: z.number().min(0),
  inputTokens: z.number().int().min(0),
  outputTokens: z.number().int().min(0),
  attempts: z.number().int().min(1),
});

// --- PR Analysis ---

export const prAnalysisSchema = z.object({
  number: z.number().int(),
  title: z.string(),
  author: z.string(),
  description: z.string(),
  state: prStateSchema,
  mergedAt: z.string().nullable(),
  filesChanged: z.number().int().min(0),
  additions: z.number().int().min(0),
  deletions: z.number().int().min(0),
  scores: prScoreSchema,
  summary: z.string(),
  llm: llmCallSchema.optional(),
});

// --- Failed PRs ---

export const PR_FAILURE_REASONS = [
  "invalid_response",
  "rate_limit",
  "too_large",
  "refusal",
  "timeout",
  "error",
] as const;

export const failedPRSchema = z.object({
  number: z.number().int(),
  title: z.string(),
  author: z.string(),
  reason: z.enum(PR_FAILURE_REASONS),
});

// --- Repo Analysis ---

export const repoAnalysisSchema = z.object({
  repoUrl: z.url(),
  repoName: z.string(),
  analyzedAt: z.iso.datetime(),
  totalScore: scoreSchema,
  scores: prScoreSchema,
  prs: z.array(prAnalysisSchema),
  recommendations: z.array(z.string()),
  authorStats: z.array(authorStatSchema),
  failedPRs: z.array(failedPRSchema).optional(),
});

// --- Request ---

export const analyzeRequestSchema = z.object({
  repoUrl: repoUrlSchema,
  scope: prScopeSchema.default("merged"),
  typeFilter: prTypeFilterSchema.optional(),
});
