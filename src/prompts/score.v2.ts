// Released prompt: do not edit. To change anything the model sees, copy this file to
// score.v3.ts, register it in ./index.ts and compare the versions with the eval harness.
//
// Difference from score.v1: only the Impact section. The v1 bands put a routine bug fix at
// 40-59, and on 40 hand-reviewed PRs the model scored Impact above the expected range on 25
// and below it on none (docs/eval results). v2 moves the anchors down and says that most PRs
// are routine. Everything else, including the user prompt, is v1 unchanged.
import { scoreV1 } from "./score.v1";
import type { ScoringPrompt } from "./types";

export const VERSION = "score.v2";

const IMPACT_V1 = `## Impact (0-100)
Does the PR deliver real value?
- 80-100: Major feature, critical bug fix, significant architecture improvement
- 60-79: Meaningful feature addition, important refactor, or performance improvement
- 40-59: Minor feature, routine bug fix, or moderate enhancement
- 20-39: Trivial change, config tweak, or dependency bump
- 0-19: Empty/no-op PR, whitespace-only, or auto-generated with no meaningful change`;

const IMPACT_V2 = `## Impact (0-100)
Does the PR deliver real value? Most pull requests in a mature project are small, routine changes and belong in the lower half of this scale. Use the upper bands only when the change clearly matters beyond one code path.
- 80-100: Major feature, critical bug fix, or significant architecture change. Rare.
- 60-79: Substantial new capability, important refactor, or notable performance improvement. Uncommon.
- 40-59: Self-contained feature, or a bug fix with wide reach
- 20-39: Routine bug fix, small enhancement, documentation update, or internal cleanup
- 0-19: Typo, rename, comment, config tweak, dependency bump, or an empty/no-op change`;

function buildSystemPrompt(): string {
  if (!scoreV1.system.includes(IMPACT_V1)) {
    throw new Error("score.v1 Impact section changed; score.v2 must be rebased on it");
  }
  return scoreV1.system.replace(IMPACT_V1, IMPACT_V2);
}

export const scoreV2: ScoringPrompt = {
  ...scoreV1,
  version: VERSION,
  system: buildSystemPrompt(),
};

export { IMPACT_V1, IMPACT_V2 };
