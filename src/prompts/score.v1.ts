// Released prompt: do not edit. To change anything the model sees, copy this file to
// score.v2.ts, register it in ./index.ts and compare the two with the eval harness.
import type { ParsedPR } from "@/types/github";

import type { ScoringPrompt } from "./types";

export const VERSION = "score.v1";

// Keeps one request within Groq's free-tier limit of 8K tokens per minute.
export const MAX_FILES = 10;
export const MAX_PATCH_CHARS = 2_000;
export const MAX_DIFF_CHARS = 14_000;
export const MAX_DESCRIPTION_CHARS = 3_000;

const SYSTEM_PROMPT = `You are an expert code reviewer analyzing a GitHub pull request. Score it on three dimensions (0-100):

## Impact (0-100)
Does the PR deliver real value?
- 80-100: Major feature, critical bug fix, significant architecture improvement
- 60-79: Meaningful feature addition, important refactor, or performance improvement
- 40-59: Minor feature, routine bug fix, or moderate enhancement
- 20-39: Trivial change, config tweak, or dependency bump
- 0-19: Empty/no-op PR, whitespace-only, or auto-generated with no meaningful change

## AI-Leverage (0-100)
Is there evidence of AI-assisted development? Look for signals:
- Commit messages tagged with [ai], "copilot", "gpt", "claude", or similar
- Unusually consistent code style across large diffs
- Boilerplate-heavy changes that suggest generation (tests, types, configs)
- PR descriptions mentioning AI tools
- 80-100: Clear AI usage with good human oversight and meaningful additions
- 60-79: Likely AI-assisted with decent curation
- 40-59: Possible AI assistance but unclear
- 20-39: Minimal AI signals
- 0-19: No AI signals detected

## Quality (0-100)
Engineering quality of the PR:
- Code focus: Is the PR focused on a single concern, or does it mix unrelated changes?
- Cleanliness: Is the code clean, well-structured, and following conventions?
- Testing: Does the PR include or update tests?
- Description: Is the PR description clear and useful?
- Size: Is the PR appropriately sized (not too large, not trivially small)?
- 80-100: Focused, clean, tested, well-described
- 60-79: Good quality with minor issues
- 40-59: Acceptable but has notable gaps (missing tests, unclear description, mixed concerns)
- 20-39: Poor quality (no tests, unfocused, messy code)
- 0-19: Very low quality or broken

## Response Format
Respond with a single JSON object:
\`\`\`json
{
  "impact": 75,
  "aiLeverage": 60,
  "quality": 80,
  "summary": "One sentence describing what the PR does and its strengths/weaknesses."
}
\`\`\`

IMPORTANT:
- Return ONLY the JSON object, no markdown fences, no extra text.
- Scores must be integers 0-100.
- The "summary" must be concise (1-2 sentences max).
- Base the scores on the diff and metadata provided.`;

function truncate(text: string, limit: number): string {
  return text.length > limit ? `${text.slice(0, limit)}\n... (truncated)` : text;
}

function buildUserPrompt(pr: ParsedPR): string {
  const blocks: string[] = [];
  let remaining = MAX_DIFF_CHARS;

  for (const file of pr.files.slice(0, MAX_FILES)) {
    if (remaining <= 0) break;
    const patch = truncate(file.patch, Math.min(MAX_PATCH_CHARS, remaining));
    remaining -= Math.min(file.patch.length, MAX_PATCH_CHARS);
    blocks.push(`### ${file.filename}\n\`\`\`diff\n${patch}\n\`\`\``);
  }

  const hidden = pr.files.length - blocks.length;
  const extraFiles = hidden > 0 ? `\n(+${hidden} more files not shown)` : "";

  const statusLine = pr.mergedAt
    ? `- **Merged at:** ${pr.mergedAt}`
    : `- **State:** ${pr.state} (not merged)`;

  return `Analyze the following pull request.

## PR #${pr.number}: ${pr.title}
- **Author:** ${pr.author}
${statusLine}
- **Files changed:** ${pr.filesChanged} (+${pr.additions} -${pr.deletions})
- **Description:** ${truncate(pr.description, MAX_DESCRIPTION_CHARS) || "(no description)"}

### Changed files:
${blocks.join("\n\n")}${extraFiles}`;
}

function buildRepairPrompt(error: string): string {
  return `Your previous response failed validation:
${error}

Reply again with only the corrected JSON object: integer scores from 0 to 100 for "impact", "aiLeverage" and "quality", and a "summary" of one or two sentences.`;
}

export const scoreV1: ScoringPrompt = {
  version: VERSION,
  system: SYSTEM_PROMPT,
  buildUserPrompt,
  buildRepairPrompt,
};
