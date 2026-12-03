import { afterEach, describe, expect, it, vi } from "vitest";

const groqCreate = vi.fn();
const anthropicCreate = vi.fn();

vi.mock("groq-sdk", () => {
  class APIError extends Error {
    constructor(public status: number) {
      super("groq failed");
    }
  }
  class Groq {
    static APIError = APIError;
    chat = { completions: { create: groqCreate } };
  }
  return { default: Groq };
});

vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error {
    constructor(public status: number) {
      super("anthropic failed");
    }
  }
  class Anthropic {
    static APIError = APIError;
    beta = { messages: { create: anthropicCreate } };
  }
  return { default: Anthropic };
});

import Groq from "groq-sdk";

import { createAnthropicAdapter } from "./anthropic";
import { createGeminiAdapter } from "./gemini";
import { createGroqAdapter } from "./groq";

const request = { system: "sys", messages: [{ role: "user" as const, content: "hi" }], jsonSchema: {} };

afterEach(() => {
  vi.restoreAllMocks();
  groqCreate.mockReset();
  anthropicCreate.mockReset();
});

describe("groq adapter", () => {
  it("maps text and token usage", async () => {
    groqCreate.mockResolvedValue({
      model: "m",
      choices: [{ message: { content: "{}" } }],
      usage: { prompt_tokens: 11, completion_tokens: 3 },
    });

    await expect(createGroqAdapter("k").complete(request)).resolves.toEqual({
      text: "{}",
      model: "m",
      inputTokens: 11,
      outputTokens: 3,
    });
  });

  it("returns Groq's rejected JSON so it can be repaired", async () => {
    const ErrorClass = Groq.APIError as unknown as new (status: number) => Error;
    groqCreate.mockRejectedValue(
      Object.assign(new ErrorClass(400), {
        error: { error: { code: "json_validate_failed", failed_generation: "{oops" } },
      }),
    );

    await expect(createGroqAdapter("k").complete(request)).resolves.toMatchObject({ text: "{oops" });
  });

  it("normalizes rate limit errors", async () => {
    const ErrorClass = Groq.APIError as unknown as new (status: number) => Error;
    groqCreate.mockRejectedValue(new ErrorClass(429));

    await expect(createGroqAdapter("k").complete(request)).rejects.toMatchObject({
      kind: "rate_limit",
      provider: "groq",
    });
  });
});

describe("gemini adapter", () => {
  it("counts thinking tokens as output and keeps the key out of the URL", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      Response.json({
        candidates: [{ content: { parts: [{ text: "{}" }] }, finishReason: "STOP" }],
        usageMetadata: { promptTokenCount: 9, candidatesTokenCount: 2, thoughtsTokenCount: 5 },
      }),
    );

    const result = await createGeminiAdapter("secret").complete(request);

    expect(result).toMatchObject({ text: "{}", inputTokens: 9, outputTokens: 7 });
    expect(String(spy.mock.calls[0][0])).not.toContain("secret");
  });

  const fast = () => createGeminiAdapter("k", "m", { retryDelayMs: 0 });

  it("retries a transient error and then succeeds", async () => {
    const spy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("busy", { status: 503 }))
      .mockResolvedValue(Response.json({ candidates: [{ content: { parts: [{ text: "{}" }] } }] }));

    await expect(fast().complete(request)).resolves.toMatchObject({ text: "{}" });
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it("gives up after two retries with a normalized error", async () => {
    const spy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => new Response("slow down", { status: 429 }));

    await expect(fast().complete(request)).rejects.toMatchObject({ kind: "rate_limit" });
    expect(spy).toHaveBeenCalledTimes(3);
  });

  it("does not retry client errors", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("bad", { status: 400 }));

    await expect(fast().complete(request)).rejects.toMatchObject({ kind: "api", status: 400 });
    expect(spy).toHaveBeenCalledTimes(1);
  });
});

describe("anthropic adapter", () => {
  const reply = {
    model: "claude-opus-5-5",
    stop_reason: "end_turn",
    content: [{ type: "thinking", thinking: "" }, { type: "text", text: "{}" }],
    usage: { input_tokens: 12, output_tokens: 4, cache_read_input_tokens: 1 },
  };

  it("reads text blocks and opts into refusal fallbacks", async () => {
    anthropicCreate.mockResolvedValue(reply);

    await expect(createAnthropicAdapter("k").complete(request)).resolves.toMatchObject({
      text: "{}",
      inputTokens: 13,
      outputTokens: 4,
    });
    expect(anthropicCreate.mock.calls[0][0]).toMatchObject({ fallbacks: "default" });
  });

  it("surfaces refusals", async () => {
    anthropicCreate.mockResolvedValue({ ...reply, stop_reason: "refusal", content: [] });

    await expect(createAnthropicAdapter("k").complete(request)).rejects.toMatchObject({ kind: "refusal" });
  });
});
