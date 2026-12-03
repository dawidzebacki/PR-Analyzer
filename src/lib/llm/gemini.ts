import { z } from "zod/v4";

import { errorFromStatus, LLMError, requireApiKey } from "./errors";
import type { AdapterOptions, LLMAdapter } from "./types";

export const GEMINI_DEFAULT_MODEL = "gemini-3.6-flash";

const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta";

const RETRYABLE_STATUSES = [429, 500, 502, 503, 504];
const DEFAULT_MAX_RETRIES = 2;

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

// The Groq and Anthropic SDKs retry transient failures; plain fetch needs it spelled out.
async function fetchWithRetry(
  url: string,
  init: RequestInit,
  baseDelayMs: number,
  maxRetries: number,
): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, init);
    if (res.ok || attempt >= maxRetries || !RETRYABLE_STATUSES.includes(res.status)) return res;
    const retryAfter = Number(res.headers.get("retry-after"));
    const delay = retryAfter > 0 ? retryAfter * 1000 : baseDelayMs * 2 ** attempt;
    await sleep(delay, init.signal ?? undefined);
  }
}

const geminiResponseSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z
          .object({
            parts: z
              .array(z.object({ text: z.string().optional(), thought: z.boolean().optional() }))
              .optional(),
          })
          .optional(),
        finishReason: z.string().optional(),
      }),
    )
    .optional(),
  usageMetadata: z
    .object({
      promptTokenCount: z.number().optional(),
      candidatesTokenCount: z.number().optional(),
      thoughtsTokenCount: z.number().optional(),
    })
    .optional(),
  modelVersion: z.string().optional(),
});

export function createGeminiAdapter(
  apiKey: string | undefined,
  model: string = GEMINI_DEFAULT_MODEL,
  {
    retryDelayMs = 2_000,
    maxRetries = DEFAULT_MAX_RETRIES,
  }: AdapterOptions & { retryDelayMs?: number } = {},
): LLMAdapter {
  const key = requireApiKey("gemini", "GEMINI_API_KEY", apiKey);

  return {
    provider: "gemini",
    model,
    async complete({ system, messages, signal }) {
      const res = await fetchWithRetry(`${GEMINI_API_BASE}/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: messages.map((m) => ({
            role: m.role === "assistant" ? "model" : "user",
            parts: [{ text: m.content }],
          })),
          generationConfig: { responseMimeType: "application/json" },
        }),
        signal,
      }, retryDelayMs, maxRetries);

      if (!res.ok) {
        const body = await res.text();
        throw errorFromStatus("gemini", res.status, `Gemini API error ${res.status}: ${body.slice(0, 500)}`);
      }

      const data = geminiResponseSchema.parse(await res.json());
      const candidate = data.candidates?.[0];

      if (candidate?.finishReason === "MAX_TOKENS") {
        throw new LLMError("gemini", "truncated", "Gemini response hit the output token limit");
      }
      if (!candidate?.content) {
        throw new LLMError(
          "gemini",
          "refusal",
          `Gemini returned no content (finish reason: ${candidate?.finishReason ?? "none"})`,
        );
      }

      const usage = data.usageMetadata;
      return {
        text: (candidate.content.parts ?? [])
          .filter((part) => !part.thought)
          .map((part) => part.text ?? "")
          .join(""),
        model: data.modelVersion ?? model,
        inputTokens: usage?.promptTokenCount ?? 0,
        // Thinking tokens are billed as output.
        outputTokens: (usage?.candidatesTokenCount ?? 0) + (usage?.thoughtsTokenCount ?? 0),
      };
    },
  };
}
