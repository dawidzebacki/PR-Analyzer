import type { LLMCallMetadata } from "@/types/scoring";

export interface LLMCallLog extends LLMCallMetadata {
  prNumber: number;
  outcome: "ok" | "invalid_response" | "error";
  error?: string;
}

// One JSON object per line, so logs can be filtered in Vercel or piped to jq.
export function logLLMCall(entry: LLMCallLog): void {
  console.info(JSON.stringify({ event: "llm_call", at: new Date().toISOString(), ...entry }));
}
