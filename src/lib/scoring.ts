import { ANALYSIS_TIMEOUT_MS } from "@/constants";
import { getLLMClient, LLMError, type LLMClient } from "@/lib/llm";
import { calculateTotal } from "@/lib/score";
import type { ParsedPR } from "@/types/github";
import type {
  PRAnalysis,
  RepoAnalysis,
  AuthorStats,
  FailedPR,
  PRFailureReason,
  ScoreResult,
} from "@/types/scoring";

// --- Per-PR scoring ---

// Rejects as soon as the deadline passes, even if an SDK is still sleeping between retries.
function withDeadline<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(new Error("TIMEOUT"));
    if (signal.aborted) onAbort();
    signal.addEventListener("abort", onAbort, { once: true });
    promise
      .then(resolve, reject)
      .finally(() => signal.removeEventListener("abort", onAbort));
  });
}

// A bad key or provider setup would fail every PR the same way.
function isFatal(error: unknown): boolean {
  return error instanceof LLMError && (error.kind === "auth" || error.kind === "config");
}

function failureReason(error: unknown): PRFailureReason {
  if (!(error instanceof LLMError)) return "error";
  switch (error.kind) {
    case "invalid_response":
    case "truncated":
      return "invalid_response";
    case "rate_limit":
    case "too_large":
    case "refusal":
      return error.kind;
    default:
      return "error";
  }
}

// --- Author stats ---

export function calculateAuthorStats(analyses: PRAnalysis[]): AuthorStats[] {
  const byAuthor = new Map<string, PRAnalysis[]>();

  for (const pr of analyses) {
    const existing = byAuthor.get(pr.author) ?? [];
    existing.push(pr);
    byAuthor.set(pr.author, existing);
  }

  return Array.from(byAuthor.entries()).map(([author, prs]) => {
    const avgImpact = Math.round(prs.reduce((s, p) => s + p.scores.impact, 0) / prs.length);
    const avgAiLeverage = Math.round(prs.reduce((s, p) => s + p.scores.aiLeverage, 0) / prs.length);
    const avgQuality = Math.round(prs.reduce((s, p) => s + p.scores.quality, 0) / prs.length);
    const avgTotal = calculateTotal(avgImpact, avgAiLeverage, avgQuality);

    return {
      author,
      prCount: prs.length,
      avgScores: {
        impact: avgImpact,
        aiLeverage: avgAiLeverage,
        quality: avgQuality,
        total: avgTotal,
      },
      prs: prs.map((p) => p.number),
    };
  });
}

// --- Recommendations ---

export function generateRecommendations(analyses: PRAnalysis[]): string[] {
  const recommendations: string[] = [];
  const avgScores = {
    impact: Math.round(analyses.reduce((s, p) => s + p.scores.impact, 0) / analyses.length),
    aiLeverage: Math.round(analyses.reduce((s, p) => s + p.scores.aiLeverage, 0) / analyses.length),
    quality: Math.round(analyses.reduce((s, p) => s + p.scores.quality, 0) / analyses.length),
  };

  if (avgScores.quality < 50) {
    recommendations.push(
      "Code quality scores are low. Consider enforcing PR templates, requiring tests, and using linters.",
    );
  } else if (avgScores.quality < 70) {
    recommendations.push(
      "Code quality is decent but has room for improvement. Focus on test coverage and PR descriptions.",
    );
  }

  if (avgScores.impact < 40) {
    recommendations.push(
      "Many PRs have low impact. Consider batching trivial changes and prioritizing meaningful features.",
    );
  }

  if (avgScores.aiLeverage < 30) {
    recommendations.push(
      "Low AI tool adoption detected. Consider introducing AI coding assistants to boost productivity.",
    );
  } else if (avgScores.aiLeverage >= 70) {
    recommendations.push(
      "Strong AI tool usage detected. Ensure human review remains thorough to maintain code quality.",
    );
  }

  const largePRs = analyses.filter((p) => p.filesChanged > 20);
  if (largePRs.length > analyses.length * 0.3) {
    recommendations.push(
      "Over 30% of PRs touch 20+ files. Break down large PRs into smaller, focused changesets.",
    );
  }

  const noDesc = analyses.filter((p) => !p.description || p.description.length < 20);
  if (noDesc.length > analyses.length * 0.3) {
    recommendations.push(
      "Many PRs lack meaningful descriptions. Adopt PR templates to improve documentation.",
    );
  }

  if (recommendations.length === 0) {
    recommendations.push(
      "Great work! PR quality, impact, and AI usage are all at healthy levels.",
    );
  }

  return recommendations;
}

// --- Main entry ---

export async function scorePullRequests(
  prs: ParsedPR[],
  repoUrl: string,
  repoName: string,
  client: LLMClient = getLLMClient(),
  signal: AbortSignal = AbortSignal.timeout(ANALYSIS_TIMEOUT_MS),
): Promise<RepoAnalysis> {
  const analyses: PRAnalysis[] = [];
  const failedPRs: FailedPR[] = [];
  let firstError: unknown;

  // One request per PR, in sequence, to stay within free-tier tokens-per-minute limits.
  for (const pr of prs) {
    let result: ScoreResult;
    try {
      if (signal.aborted) throw new Error("TIMEOUT");
      result = await withDeadline(client.scorePR(pr, { signal }), signal);
    } catch (error) {
      if (isFatal(error)) throw error;
      const reason: PRFailureReason = signal.aborted ? "timeout" : failureReason(error);
      firstError ??= signal.aborted ? new Error("TIMEOUT") : error;
      failedPRs.push({ number: pr.number, title: pr.title, author: pr.author, reason });
      continue;
    }

    analyses.push({
      number: pr.number,
      title: pr.title,
      author: pr.author,
      description: pr.description,
      state: pr.state,
      mergedAt: pr.mergedAt,
      filesChanged: pr.filesChanged,
      additions: pr.additions,
      deletions: pr.deletions,
      scores: result.scores,
      summary: result.summary,
      llm: result.llm,
    });
  }

  // Nothing to show: surface the cause as an analysis-level error.
  if (analyses.length === 0) throw firstError;

  // Aggregate scores
  const avgImpact = Math.round(analyses.reduce((s, p) => s + p.scores.impact, 0) / analyses.length);
  const avgAiLeverage = Math.round(analyses.reduce((s, p) => s + p.scores.aiLeverage, 0) / analyses.length);
  const avgQuality = Math.round(analyses.reduce((s, p) => s + p.scores.quality, 0) / analyses.length);

  return {
    repoUrl,
    repoName,
    analyzedAt: new Date().toISOString(),
    totalScore: calculateTotal(avgImpact, avgAiLeverage, avgQuality),
    scores: {
      impact: avgImpact,
      aiLeverage: avgAiLeverage,
      quality: avgQuality,
      total: calculateTotal(avgImpact, avgAiLeverage, avgQuality),
    },
    prs: analyses,
    recommendations: generateRecommendations(analyses),
    authorStats: calculateAuthorStats(analyses),
    ...(failedPRs.length > 0 ? { failedPRs } : {}),
  };
}
