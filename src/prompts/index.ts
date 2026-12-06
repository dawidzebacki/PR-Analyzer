import { scoreV1 } from "./score.v1";
import { scoreV2 } from "./score.v2";
import type { ScoringPrompt } from "./types";

export type { ScoringPrompt } from "./types";

export const PROMPTS: readonly ScoringPrompt[] = [scoreV1, scoreV2];

/** The prompt used in production. */
export const ACTIVE_PROMPT: ScoringPrompt = scoreV1;

export function getPrompt(version: string): ScoringPrompt {
  const prompt = PROMPTS.find((p) => p.version === version);
  if (!prompt) {
    const known = PROMPTS.map((p) => p.version).join(", ");
    throw new Error(`Unknown prompt version "${version}". Known: ${known}`);
  }
  return prompt;
}
