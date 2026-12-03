import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildUserPrompt, MAX_DESCRIPTION_CHARS, MAX_DIFF_CHARS, PROMPT_VERSION } from "@/lib/prompts";

import { createLLMClient } from "./client";
import { LLMError } from "./errors";
import { createAdapter, resolveProvider } from "./index";
import { makePR } from "./testFixtures";
import type { LLMAdapter } from "./types";

function fakeAdapter(text: string): LLMAdapter {
  return {
    provider: "groq",
    model: "test-model",
    complete: vi.fn(async () => ({ text, model: "served-model", inputTokens: 100, outputTokens: 20 })),
  };
}

const valid = JSON.stringify({ impact: 80, aiLeverage: 40, quality: 60, summary: "Good." });

describe("createLLMClient", () => {
  beforeEach(() => {
    vi.spyOn(console, "info").mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it("computes the weighted total and records call metadata", async () => {
    const result = await createLLMClient(fakeAdapter(valid)).scorePR(makePR());

    expect(result.scores).toEqual({ impact: 80, aiLeverage: 40, quality: 60, total: 62 });
    expect(result.llm).toMatchObject({
      provider: "groq",
      model: "served-model",
      promptVersion: PROMPT_VERSION,
      inputTokens: 100,
      outputTokens: 20,
    });
  });

  it("logs one JSON line per call", async () => {
    await createLLMClient(fakeAdapter(valid)).scorePR(makePR());

    const line = JSON.parse(vi.mocked(console.info).mock.calls[0][0] as string);
    expect(line).toMatchObject({ event: "llm_call", prNumber: 7, outcome: "ok" });
  });

  it("rejects an out-of-range score and logs it as invalid", async () => {
    const bad = JSON.stringify({ impact: 180, aiLeverage: 40, quality: 60, summary: "x" });

    await expect(createLLMClient(fakeAdapter(bad)).scorePR(makePR())).rejects.toThrow();
    const line = JSON.parse(vi.mocked(console.info).mock.calls[0][0] as string);
    expect(line.outcome).toBe("invalid_response");
  });
});

describe("provider selection", () => {
  it("defaults to groq", () => {
    expect(resolveProvider({})).toBe("groq");
  });

  it("selects the provider and model from env", () => {
    const adapter = createAdapter({ LLM_PROVIDER: "gemini", GEMINI_API_KEY: "k", GEMINI_MODEL: "m" });
    expect(adapter).toMatchObject({ provider: "gemini", model: "m" });
  });

  it("rejects unknown providers and missing keys", () => {
    expect(() => resolveProvider({ LLM_PROVIDER: "nope" })).toThrow(LLMError);
    expect(() => createAdapter({ LLM_PROVIDER: "anthropic" })).toThrow("ANTHROPIC_API_KEY");
  });
});

describe("buildUserPrompt", () => {
  it("bounds the diff and description size", () => {
    const files = Array.from({ length: 30 }, (_, i) => ({ filename: `f${i}.ts`, patch: "x".repeat(5_000) }));
    const prompt = buildUserPrompt(makePR({ files, description: "d".repeat(50_000) }));

    expect(prompt.length).toBeLessThan(MAX_DIFF_CHARS + MAX_DESCRIPTION_CHARS + 2_000);
    expect(prompt).toContain("more files not shown");
  });
});
