import { describe, expect, it, vi } from "vitest";

import type { LLMClient } from "@/lib/llm";
import { makePR } from "@/lib/llm/testFixtures";
import type { ScoreResult } from "@/types/scoring";

import { scorePullRequests } from "./scoring";

function result(number: number, value: number): ScoreResult {
  return {
    number,
    scores: { impact: value, aiLeverage: value, quality: value, total: value },
    summary: "ok",
    llm: { provider: "groq", model: "m", promptVersion: "score.v1", latencyMs: 1, inputTokens: 1, outputTokens: 1 },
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

  it("retries once when the response is not valid JSON", async () => {
    const scorePR = vi
      .fn<LLMClient["scorePR"]>()
      .mockRejectedValueOnce(new SyntaxError("bad json"))
      .mockResolvedValue(result(7, 50));

    await scorePullRequests([makePR()], "https://github.com/o/r", "o/r", { scorePR });

    expect(scorePR).toHaveBeenCalledTimes(2);
  });

  it("does not retry provider errors", async () => {
    const scorePR = vi.fn<LLMClient["scorePR"]>().mockRejectedValue(new Error("down"));

    await expect(
      scorePullRequests([makePR()], "https://github.com/o/r", "o/r", { scorePR }),
    ).rejects.toThrow("down");
    expect(scorePR).toHaveBeenCalledTimes(1);
  });
});
