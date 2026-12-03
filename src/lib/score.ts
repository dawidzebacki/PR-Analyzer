import { SCORING_WEIGHTS } from "@/constants";

export function calculateTotal(impact: number, aiLeverage: number, quality: number): number {
  const raw =
    impact * SCORING_WEIGHTS.impact +
    aiLeverage * SCORING_WEIGHTS.aiLeverage +
    quality * SCORING_WEIGHTS.quality;
  return Math.round(raw);
}
