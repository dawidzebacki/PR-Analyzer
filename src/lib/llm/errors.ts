import type { LLMCallMetadata } from "@/types/scoring";

import type { ProviderName } from "./types";

export type LLMErrorKind =
  | "rate_limit"
  | "too_large"
  | "auth"
  | "refusal"
  | "truncated"
  | "invalid_response"
  | "config"
  | "api";

export class LLMError extends Error {
  /** Set when tokens were spent before the failure, e.g. two invalid responses. */
  usage?: LLMCallMetadata;

  constructor(
    public provider: ProviderName,
    public kind: LLMErrorKind,
    message: string,
    public status?: number,
  ) {
    super(message);
    this.name = "LLMError";
  }
}

export function errorFromStatus(
  provider: ProviderName,
  status: number | undefined,
  message: string,
): LLMError {
  const kind: LLMErrorKind =
    status === 429
      ? "rate_limit"
      : status === 413
        ? "too_large"
        : status === 401 || status === 403
          ? "auth"
          : "api";
  return new LLMError(provider, kind, message, status);
}

export function requireApiKey(
  provider: ProviderName,
  name: string,
  value: string | undefined,
): string {
  if (!value) throw new LLMError(provider, "config", `${name} is not set`);
  return value;
}
