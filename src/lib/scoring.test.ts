import { describe, expect, it, vi } from "vitest";

import { LLMError, type LLMClient } from "@/lib/llm";
import { makePR } from "@/lib/llm/testFixtures";
import type { ScoreResult } from "@/types/scoring";

import { scorePullRequests } from "./scoring";

function result(number: number, value: number): ScoreResult {
  return {
    number,
    scores: { impact: value, aiLeverage: value, quality: value, total: value },
    summary: "ok",
    llm: { provider: "groq", model: "m", promptVersion: "score.v1", latencyMs: 1, inputTokens: 1, outputTokens: 1, attempts: 1 },
  };
}

describe("scorePullRequests", () => {
  it("scores each PR with its own call and averages the results", async () => {
    const client: LLMClient = {
      scorePR: vi.fn(async (pr) => result(pr.number, pr.number === 1 ? 40 : 80)),
    };

    const analysis = await scorePullRequests(
      [makePR({ number: 1 }), makePR({ number: 2 })],
      "https://github.com/o/r",
      "o/r",
      client,
    );

    expect(client.scorePR).toHaveBeenCalledTimes(2);
    expect(analysis.totalScore).toBe(60);
    expect(analysis.prs[1].llm?.provider).toBe("groq");
  });

  const run = (scorePR: LLMClient["scorePR"], signal?: AbortSignal) =>
    scorePullRequests(
      [makePR({ number: 1 }), makePR({ number: 2 })],
      "https://github.com/o/r",
      "o/r",
      { scorePR },
      signal,
    );

  it("keeps the scored PRs and lists the failed one", async () => {
    const analysis = await run(async (pr) => {
      if (pr.number === 2) throw new LLMError("groq", "invalid_response", "bad twice");
      return result(1, 60);
    });

    expect(analysis.prs.map((p) => p.number)).toEqual([1]);
    expect(analysis.totalScore).toBe(60);
    expect(analysis.failedPRs).toMatchObject([{ number: 2, reason: "invalid_response" }]);
  });

  it("throws the cause when no PR could be scored", async () => {
    await expect(
      run(async () => {
        throw new LLMError("groq", "rate_limit", "slow down");
      }),
    ).rejects.toMatchObject({ kind: "rate_limit" });
  });

  it("stops at once on an authentication error", async () => {
    const scorePR = vi.fn<LLMClient["scorePR"]>().mockRejectedValue(new LLMError("groq", "auth", "no"));

    await expect(run(scorePR)).rejects.toMatchObject({ kind: "auth" });
    expect(scorePR).toHaveBeenCalledTimes(1);
  });

  it("returns partial results when the deadline passes mid-analysis", async () => {
    const controller = new AbortController();

    const analysis = await run(async (pr) => {
      if (pr.number === 1) return result(1, 50);
      controller.abort();
      return new Promise<never>(() => {});
    }, controller.signal);

    expect(analysis.failedPRs).toMatchObject([{ number: 2, reason: "timeout" }]);
  });

  it("reports a timeout when nothing finished in time", async () => {
    await expect(run(async () => result(1, 50), AbortSignal.abort())).rejects.toThrow("TIMEOUT");
  });
});
