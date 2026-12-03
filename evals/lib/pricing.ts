import type { ProviderName } from "@/lib/llm";

interface Price {
  provider: ProviderName;
  model: string;
  inputPerMillion: number;
  outputPerMillion: number;
  source: string;
  checkedOn: string;
}

// Paid list prices in USD. Free-tier calls cost nothing; this estimates what they would cost.
export const PRICES: Price[] = [
  { provider: "groq", model: "openai/gpt-oss-120b", inputPerMillion: 0.33, outputPerMillion: 0.71, source: "https://console.groq.com/docs/model/openai/gpt-oss-120b", checkedOn: "2026-12-03" },
  // Gemini 3.6 Flash list price doubles on 2027-01-01.
  { provider: "gemini", model: "gemini-3.6-flash", inputPerMillion: 0.75, outputPerMillion: 3.75, source: "https://aistudio.google.com/docs/pricing", checkedOn: "2026-12-03" },
  { provider: "gemini", model: "gemini-3.5-flash-lite", inputPerMillion: 0.3, outputPerMillion: 2.5, source: "https://aistudio.google.com/docs/pricing", checkedOn: "2026-12-03" },
  { provider: "anthropic", model: "claude-opus-5-5", inputPerMillion: 4, outputPerMillion: 20, source: "https://platform.claude.com/docs/en/about-claude/pricing", checkedOn: "2026-11-03" },
  { provider: "anthropic", model: "claude-sonnet-5-5", inputPerMillion: 2, outputPerMillion: 10, source: "https://platform.claude.com/docs/en/about-claude/pricing", checkedOn: "2026-11-03" },
];

export function findPrice(provider: ProviderName, model: string): Price | undefined {
  return PRICES.find((p) => p.provider === provider && p.model === model);
}
