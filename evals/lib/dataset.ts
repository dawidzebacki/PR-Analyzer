import { readFileSync } from "node:fs";
import { z } from "zod/v4";

export const DIMENSIONS = ["impact", "aiLeverage", "quality"] as const;

export type Dimension = (typeof DIMENSIONS)[number];

const rangeSchema = z
  .tuple([z.number().int().min(0).max(100), z.number().int().min(0).max(100)])
  .refine(([low, high]) => low <= high, { error: "range must be [low, high]" });

export const evalCaseSchema = z
  .object({
  repo: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
  pr: z.number().int().positive(),
  tags: z.array(z.string()),
  expected: z.object({ impact: rangeSchema, aiLeverage: rangeSchema, quality: rangeSchema }),
  reason: z.string().min(1),
  /** True until a person has checked the labels. Draft labels are not ground truth. */
  needs_human_review: z.boolean(),
  /** Set when a person accepts the labels. */
  reviewed_at: z.iso.datetime().optional(),
  /** Member of the 10-PR subset used for the stability runs and the CI gate. */
  subset: z.boolean(),
  })
  .refine((c) => c.needs_human_review === (c.reviewed_at === undefined), {
    error: "reviewed_at must be set exactly when needs_human_review is false",
  });

export type EvalCase = z.infer<typeof evalCaseSchema>;

export function caseId(c: Pick<EvalCase, "repo" | "pr">): string {
  return `${c.repo}#${c.pr}`;
}

export function parseDataset(text: string): EvalCase[] {
  const cases = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const parsed = evalCaseSchema.safeParse(JSON.parse(line));
      if (!parsed.success) {
        throw new Error(`dataset line ${index + 1}: ${z.prettifyError(parsed.error)}`);
      }
      return parsed.data;
    });
  const ids = new Set(cases.map(caseId));
  if (ids.size !== cases.length) throw new Error("dataset contains duplicate pull requests");
  return cases;
}

export function serializeDataset(cases: EvalCase[]): string {
  return cases.map((c) => `${JSON.stringify(c)}\n`).join("");
}

export const DATASET_PATH = "evals/dataset.jsonl";

export function loadDataset(path = DATASET_PATH): EvalCase[] {
  return parseDataset(readFileSync(path, "utf8"));
}
