// Saves docs/example-report.png: the saved example report as the app renders it, banner included.
// The report is real eval data (see scripts/build-example-report.ts), not an invented sample.
// Usage: start `bun run dev`, then `bun run docs:screenshot` (runs under Node via tsx:
// Playwright hangs under Bun on Windows). An optional argument sets the base URL.
import { chromium } from "playwright";

const BASE_URL = process.argv[2] ?? "http://localhost:3000";

async function main(): Promise<void> {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 1 });
    await page.goto(`${BASE_URL}/en/results/example`, { waitUntil: "networkidle" });
    await page.getByRole("note").waitFor();
    await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" }); // hide the dev-mode indicator
    await page.waitForTimeout(1500); // let entry animations finish
    await page.screenshot({ path: "docs/example-report.png" }); // top of the report only
    console.log("Saved docs/example-report.png");
  } finally {
    await browser.close();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
