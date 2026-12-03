import { describe, expect, it } from "vitest";

import { validateScore } from "@/lib/llm/validate";
import { calculateTotal } from "@/lib/score";

import { MAX_SUMMARY_CHARS, scoreResultSchema } from "./score";

const valid = { impact: 70, aiLeverage: 20, quality: 90, summary: "Solid change." };

describe("validateScore", () => {
  it("accepts a valid response", () => {
    expect(validateScore(JSON.stringify(valid))).toEqual({ ok: true, data: valid });
  });

  it.each([
    ["not JSON", "Sure! Here are the scores", "not valid JSON"],
    ["a missing dimension", JSON.stringify({ ...valid, quality: undefined }), "quality"],
    ["a score above 100", JSON.stringify({ ...valid, impact: 101 }), "impact"],
    ["a fractional score", JSON.stringify({ ...valid, impact: 70.5 }), "impact"],
    ["a score as a string", JSON.stringify({ ...valid, aiLeverage: "20" }), "aiLeverage"],
    ["an empty summary", JSON.stringify({ ...valid, summary: "  " }), "summary"],
    ["an overlong summary", JSON.stringify({ ...valid, summary: "a".repeat(MAX_SUMMARY_CHARS + 1) }), "summary"],
  ])("rejects %s and names the problem", (_label, text, mention) => {
    const result = validateScore(text);

    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toContain(mention);
  });
});

describe("weighted total", () => {
  it.each([
    [100, 100, 100, 100],
    [0, 0, 0, 0],
    [100, 0, 0, 35],
    [0, 100, 0, 25],
    [0, 0, 100, 40],
    [70, 20, 90, 66],
  ])("total(%i, %i, %i) = %i", (impact, aiLeverage, quality, total) => {
    expect(calculateTotal(impact, aiLeverage, quality)).toBe(total);
  });

  it("is enforced by the result schema", () => {
    const scores = { impact: 70, aiLeverage: 20, quality: 90, total: 66 };

    expect(scoreResultSchema.safeParse({ scores, summary: "ok" }).success).toBe(true);
    expect(scoreResultSchema.safeParse({ scores: { ...scores, total: 99 }, summary: "ok" }).success).toBe(false);
  });
});
