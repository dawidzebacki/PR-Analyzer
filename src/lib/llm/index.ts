import { createAnthropicAdapter } from "./anthropic";
import { createLLMClient, type LLMClient } from "./client";
import { LLMError } from "./errors";
import { createGeminiAdapter } from "./gemini";
import { createGroqAdapter } from "./groq";
import { PROVIDERS, type AdapterOptions, type LLMAdapter, type ProviderName } from "./types";

export { createLLMClient } from "./client";
export type { LLMClient, ScoreOptions } from "./client";
export { LLMError } from "./errors";
export { PROVIDERS } from "./types";
export type { LLMAdapter, ProviderName } from "./types";

type Env = Record<string, string | undefined>;

export function resolveProvider(env: Env = process.env): ProviderName {
  const name = env.LLM_PROVIDER?.trim().toLowerCase() || "groq";
  const provider = PROVIDERS.find((p) => p === name);
  if (!provider) {
    throw new LLMError(
      "groq",
      "config",
      `Unknown LLM_PROVIDER "${name}". Use one of: ${PROVIDERS.join(", ")}`,
    );
  }
  return provider;
}

export function createAdapter(env: Env = process.env, options: AdapterOptions = {}): LLMAdapter {
  switch (resolveProvider(env)) {
    case "groq":
      return createGroqAdapter(env.GROQ_API_KEY, env.GROQ_MODEL || undefined, options);
    case "gemini":
      return createGeminiAdapter(env.GEMINI_API_KEY, env.GEMINI_MODEL || undefined, options);
    case "anthropic":
      return createAnthropicAdapter(env.ANTHROPIC_API_KEY, env.ANTHROPIC_MODEL || undefined, options);
  }
}

let defaultClient: LLMClient | undefined;

// Created on first use, so `next build` works without any API key.
export function getLLMClient(): LLMClient {
  defaultClient ??= createLLMClient(createAdapter());
  return defaultClient;
}
