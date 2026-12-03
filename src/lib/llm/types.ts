export const PROVIDERS = ["groq", "gemini", "anthropic"] as const;

export type ProviderName = (typeof PROVIDERS)[number];

export interface LLMMessage {
  role: "user" | "assistant";
  content: string;
}

export interface LLMRequest {
  system: string;
  messages: LLMMessage[];
  /** For providers that can constrain output to a schema. The response is validated either way. */
  jsonSchema: Record<string, unknown>;
  signal?: AbortSignal;
}

export interface LLMResponse {
  text: string;
  /** Model that actually answered, as reported by the provider. */
  model: string;
  inputTokens: number;
  outputTokens: number;
}

export interface AdapterOptions {
  /** Retries for transient failures. The eval harness sets 0 and paces calls itself. */
  maxRetries?: number;
}

export interface LLMAdapter {
  provider: ProviderName;
  model: string;
  complete(request: LLMRequest): Promise<LLMResponse>;
}
