import { describe, expect, it, vi } from "vitest";

import { LLMError, type LLMClient } from "@/lib/llm";
import { makePR } from "@/lib/llm/testFixtures";

import { createPacer, DailyQuotaError, runJob } from "./runner";

const job = { id: "o/r#7", run: 1, pr: makePR() };
const ok = {
  number: 7,
  scores: { impact: 1, aiLeverage: 2, quality: 3, total: 2 },
  summary: "s",
  llm: { provider: "groq" as const, model: "m", promptVersion: "score.v1", latencyMs: 5, inputTokens: 6, outputTokens: 7, attempts: 1 },
};
const quiet = { wait: async () => {}, log: () => {} };

describe("runJob", () => {
  it("retries rate limits instead of counting them against the model", async () => {
    const scorePR = vi
      .fn<LLMClient["scorePR"]>()
      .mockRejectedValueOnce(new LLMError("groq", "rate_limit", "tokens per minute", 429))
      .mockResolvedValue(ok);

    await expect(runJob({ scorePR }, job, quiet)).resolves.toMatchObject({ outcome: "ok", latencyMs: 5 });
    expect(scorePR).toHaveBeenCalledTimes(2);
  });

  it("stops on a daily quota so the run can be resumed", async () => {
    const scorePR = vi
      .fn<LLMClient["scorePR"]>()
      .mockRejectedValue(new LLMError("groq", "rate_limit", "Limit on tokens per day (TPD)", 429));

    await expect(runJob({ scorePR }, job, quiet)).rejects.toThrow(DailyQuotaError);
    expect(scorePR).toHaveBeenCalledTimes(1);
  });

  it("records an invalid response with the tokens it cost", async () => {
    const error = new LLMError("groq", "invalid_response", "twice");
    error.usage = { ...ok.llm, attempts: 2, inputTokens: 900 };

    const record = await runJob({ scorePR: vi.fn().mockRejectedValue(error) }, job, quiet);

    expect(record).toMatchObject({ outcome: "invalid_response", attempts: 2, inputTokens: 900 });
  });

  it("gives up on a persistent outage", async () => {
    const scorePR = vi.fn<LLMClient["scorePR"]>().mockRejectedValue(new LLMError("gemini", "api", "busy", 503));

    await expect(runJob({ scorePR }, job, quiet)).rejects.toThrow("busy");
    expect(scorePR).toHaveBeenCalledTimes(6);
  });
});

describe("createPacer", () => {
  it("waits for the window to clear before exceeding the token budget", async () => {
    let time = 0;
    const waits: number[] = [];
    const reserve = createPacer(8000, {
      now: () => time,
      wait: async (ms) => {
        waits.push(ms);
        time += ms;
      },
    });

    await reserve(5000);
    await reserve(2000);
    expect(waits).toEqual([]);
    await reserve(5000);
    expect(waits).toEqual([60_050]);
    await reserve(20_000);
    expect(waits).toHaveLength(2);
  });
});
