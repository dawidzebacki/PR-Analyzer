// Renders the results dashboard from synthetic sample data and saves docs/dashboard.png.
// The data below is invented for illustration: it is not an analysis of a real repository.
// Usage: start `bun run dev`, then `bun run docs:screenshot` (runs under Node via tsx: Playwright hangs under Bun on Windows).
import { chromium } from "playwright";

import { calculateTotal } from "../src/lib/score";
import type { PRAnalysis, RepoAnalysis } from "../src/types/scoring";

const BASE_URL = process.argv[2] ?? "http://localhost:3000";
const RESULT_ID = "sample";

function pr(
  number: number,
  title: string,
  author: string,
  size: [number, number, number],
  dims: [number, number, number],
  summary: string,
): PRAnalysis {
  const [impact, aiLeverage, quality] = dims;
  return {
    number,
    title,
    author,
    description: "",
    state: "closed",
    mergedAt: "2026-11-20T10:00:00.000Z",
    filesChanged: size[0],
    additions: size[1],
    deletions: size[2],
    scores: { impact, aiLeverage, quality, total: calculateTotal(impact, aiLeverage, quality) },
    summary,
  };
}

const prs: PRAnalysis[] = [
  pr(41, "feat: add CSV export for reports", "sample-author-a", [9, 240, 18], [78, 55, 84],
    "Adds a user-facing export with tests for the happy path and an empty report. Description explains the format choice."),
  pr(40, "fix: handle empty response from search API", "sample-author-b", [2, 14, 3], [42, 10, 70],
    "Small, focused fix with a regression test. Limited reach, but clear and clean."),
  pr(39, "refactor: split settings module", "sample-author-a", [14, 310, 295], [58, 30, 66],
    "Reasonable restructuring with no behaviour change, but few tests and a thin description."),
  pr(38, "chore: bump dependencies", "sample-author-c", [3, 60, 58], [18, 5, 45],
    "Routine dependency update. Little value beyond maintenance; no notes on risk."),
];

const average = (pick: (p: PRAnalysis) => number, list: PRAnalysis[]) =>
  Math.round(list.reduce((sum, p) => sum + pick(p), 0) / list.length);

const avgScores = (list: PRAnalysis[]) => {
  const impact = average((p) => p.scores.impact, list);
  const aiLeverage = average((p) => p.scores.aiLeverage, list);
  const quality = average((p) => p.scores.quality, list);
  return { impact, aiLeverage, quality, total: calculateTotal(impact, aiLeverage, quality) };
};

const scores = avgScores(prs);
const authors = [...new Set(prs.map((p) => p.author))];

const sample: RepoAnalysis = {
  repoUrl: "https://github.com/example/sample-repo",
  repoName: "example/sample-repo",
  analyzedAt: "2026-12-01T12:00:00.000Z",
  totalScore: scores.total,
  scores,
  prs,
  recommendations: [
    "Add a short test plan to PR descriptions; the lowest quality scores came from PRs with no description.",
    "Group routine dependency bumps so reviewers spend attention on changes that matter.",
  ],
  authorStats: authors.map((author) => {
    const own = prs.filter((p) => p.author === author);
    return { author, prCount: own.length, avgScores: avgScores(own), prs: own.map((p) => p.number) };
  }),
};

async function main(): Promise<void> {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 1800 }, deviceScaleFactor: 1 });
    await page.addInitScript(
      ([key, value]) => sessionStorage.setItem(key, value),
      [`pr-analyzer:result:${RESULT_ID}`, JSON.stringify(sample)] as const,
    );
    await page.goto(`${BASE_URL}/en/results/${RESULT_ID}`, { waitUntil: "networkidle" });
    await page.getByText("example/sample-repo").first().waitFor();
    await page.waitForTimeout(1500); // let entry animations finish
    await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" }); // hide the dev-mode indicator
    await page.screenshot({ path: "docs/dashboard.png" }); // top of the dashboard only, keeps the README image short
    console.log("Saved docs/dashboard.png");
  } finally {
    await browser.close();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
