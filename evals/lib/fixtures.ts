import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { fetchSinglePR } from "@/lib/github";
import type { ParsedPR } from "@/types/github";

import type { EvalCase } from "./dataset";

export const FIXTURES_DIR = "evals/fixtures";

// Well above what the current prompt reads, so a later prompt can use more.
const MAX_STORED_PATCH_CHARS = 8_000;
const MAX_STORED_DESCRIPTION_CHARS = 20_000;

export interface Fixture {
  fetchedAt: string;
  pr: ParsedPR;
}

export function fixturePath(c: Pick<EvalCase, "repo" | "pr">, dir = FIXTURES_DIR): string {
  return join(dir, `${c.repo.replace("/", "__")}__${c.pr}.json`);
}

export function trimPR(pr: ParsedPR): ParsedPR {
  return {
    ...pr,
    description: pr.description.slice(0, MAX_STORED_DESCRIPTION_CHARS),
    files: pr.files.map((f) => ({ filename: f.filename, patch: f.patch.slice(0, MAX_STORED_PATCH_CHARS) })),
  };
}

/** Reads the committed snapshot; calls GitHub only when there is none yet. */
export async function loadFixture(
  c: Pick<EvalCase, "repo" | "pr">,
  token = process.env.GITHUB_TOKEN,
  dir = FIXTURES_DIR,
): Promise<Fixture> {
  const path = fixturePath(c, dir);
  if (existsSync(path)) return JSON.parse(readFileSync(path, "utf8")) as Fixture;

  const [owner, repo] = c.repo.split("/");
  const [pr] = await fetchSinglePR(owner, repo, c.pr, token);
  const fixture: Fixture = { fetchedAt: new Date().toISOString(), pr: trimPR(pr) };
  mkdirSync(dir, { recursive: true });
  writeFileSync(path, `${JSON.stringify(fixture, null, 2)}\n`);
  return fixture;
}
