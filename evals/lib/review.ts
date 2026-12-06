import type { ParsedPR } from "@/types/github";

import { caseId, DIMENSIONS, evalCaseSchema, type EvalCase } from "./dataset";

type Range = [number, number];

export interface ReviewIO {
  print: (text: string) => void;
  /** Resolves to null when input ends. */
  ask: (question: string) => Promise<string | null>;
}

/**
 * PR titles, descriptions and diffs are written by strangers. Control characters are removed so
 * they cannot move the cursor, recolour text or fake the prompt in the reviewer's terminal.
 */
export function sanitize(text: string): string {
  return text.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "");
}

export function parseRange(input: string): Range | null {
  const match = input.trim().match(/^(\d{1,3})\s*[-\s,]\s*(\d{1,3})$/);
  if (!match) return null;
  const [low, high] = [Number(match[1]), Number(match[2])];
  return low <= high && high <= 100 ? [low, high] : null;
}

function changedLines(patch: string): string[] {
  return patch.split("\n").filter((line) => /^[+-]/.test(line));
}

const isSupportFile = (name: string) => /test|spec|__tests__|\.mdx?$|\.changeset|lock/i.test(name);

function excerpt(pr: ParsedPR, maxLines: number): string {
  const withPatch = pr.files.filter((f) => f.patch);
  const source = withPatch.filter((f) => !isSupportFile(f.filename));
  const main = (source.length ? source : withPatch).sort(
    (a, b) => changedLines(b.patch).length - changedLines(a.patch).length,
  )[0];
  if (!main) return "  (no text diff)";
  const lines = changedLines(main.patch);
  const shown = lines.slice(0, maxLines).map((l) => `  ${l.slice(0, 140)}`);
  const rest = lines.length > maxLines ? `\n  ... ${lines.length - maxLines} more changed lines` : "";
  return `  ${main.filename}\n${shown.join("\n")}${rest}`;
}

export function describeCase(c: EvalCase, pr: ParsedPR, { full = false } = {}): string {
  const state = pr.mergedAt ? "merged" : pr.state;
  const files = pr.files.slice(0, full ? pr.files.length : 10).map((f) => {
    const lines = changedLines(f.patch);
    const added = lines.filter((l) => l.startsWith("+")).length;
    return `  ${f.filename}  (+${added} -${lines.length - added} in excerpt)`;
  });
  if (pr.filesChanged > files.length) files.push(`  ... ${pr.filesChanged - files.length} more files`);
  const description = pr.description.replace(/<!--[\s\S]*?-->/g, "").replace(/\n{3,}/g, "\n\n").trim();

  return sanitize(
    [
      `${caseId(c)}  https://github.com/${c.repo}/pull/${c.pr}`,
      pr.title,
      `${state} by ${pr.author} | files: ${pr.filesChanged}, +${pr.additions} -${pr.deletions} | tags: ${c.tags.join(", ")}`,
      "",
      "Description:",
      description ? (full || description.length <= 600 ? description : `${description.slice(0, 600)} ...`) : "(empty)",
      "",
      "Files:",
      ...files,
      "",
      "Diff excerpt:",
      excerpt(pr, full ? 150 : 20),
    ].join("\n"),
  );
}

export function describeLabels(c: EvalCase): string {
  const ranges = DIMENSIONS.map((d) => `  ${d.padEnd(11)} ${c.expected[d][0]}-${c.expected[d][1]}`);
  return sanitize(["Expected ranges:", ...ranges, `Reason: ${c.reason}`].join("\n"));
}

async function editLabels(c: EvalCase, io: ReviewIO): Promise<EvalCase | null> {
  const expected = { ...c.expected };
  for (const d of DIMENSIONS) {
    for (;;) {
      const input = await io.ask(`${d} [${expected[d].join("-")}], Enter keeps: `);
      if (input === null) return null;
      if (!input.trim()) break;
      const range = parseRange(input);
      if (range) {
        expected[d] = range;
        break;
      }
      io.print("Enter two numbers from 0 to 100, low first, e.g. 40-60.");
    }
  }
  const reason = await io.ask("reason, Enter keeps: ");
  if (reason === null) return null;
  return { ...c, expected, reason: sanitize(reason).trim() || c.reason };
}

export interface ReviewOptions {
  io: ReviewIO;
  loadPR: (c: EvalCase) => Promise<ParsedPR>;
  /** Limits which draft cases are offered. */
  include?: (c: EvalCase) => boolean;
  /** Called after every accepted case, so quitting never loses work. */
  save: (cases: EvalCase[]) => void;
  now?: () => Date;
}

export async function reviewCases(
  cases: EvalCase[],
  { io, loadPR, save, include = () => true, now = () => new Date() }: ReviewOptions,
): Promise<{ accepted: number; skipped: number; remaining: number }> {
  const result = [...cases];
  const pending = result.flatMap((c, index) => (c.needs_human_review && include(c) ? [index] : []));
  let accepted = 0;
  let skipped = 0;

  outer: for (const [position, index] of pending.entries()) {
    let draft = result[index];
    const pr = await loadPR(draft);
    io.print(`\n=== ${position + 1} of ${pending.length} ===\n${describeCase(draft, pr)}`);

    for (;;) {
      io.print(`\n${describeLabels(draft)}`);
      const answer = await io.ask("[a]ccept  [e]dit  [m]ore  [s]kip  [q]uit > ");
      const action = answer?.trim().toLowerCase() ?? "q";

      if (action === "a") {
        result[index] = evalCaseSchema.parse({ ...draft, needs_human_review: false, reviewed_at: now().toISOString() });
        save(result);
        accepted++;
        break;
      }
      if (action === "e") {
        const edited = await editLabels(draft, io);
        if (!edited) break outer;
        draft = edited;
        io.print("Edited. Accept to save; skipping discards the edit.");
      } else if (action === "m") {
        io.print(`\n${describeCase(draft, pr, { full: true })}`);
      } else if (action === "s") {
        skipped++;
        break;
      } else if (action === "q") {
        break outer;
      }
    }
  }

  return { accepted, skipped, remaining: result.filter((c) => c.needs_human_review).length };
}
