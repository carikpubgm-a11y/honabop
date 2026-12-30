import { expect, test } from "./helpers";

/** axe-core comes with the lint rules, so no new library is needed. */
const axe = require.resolve("axe-core/axe.min.js");

for (const path of ["/katalog", "/katalog/shkaf", "/katalog/oshxona?joy=2000&uslub=klassik&rang=oq", "/namunalar", "/namunalar/mat-yashil-shkaf", "/namunalar/kichik-oq-oshxona", "/materiallar"])
  test(`no accessibility faults on ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.addScriptTag({ path: axe });
    const faults = await page.evaluate(async () => {
      const { violations } = await (window as unknown as { axe: { run(): Promise<{ violations: { id: string; impact: string; nodes: { html: string; failureSummary: string }[] }[] }> } }).axe.run();
      return violations.map(({ id, impact, nodes }) => `${impact} ${id} ×${nodes.length}: ${nodes[0]!.html.slice(0, 160)} ${nodes[0]!.failureSummary.slice(0, 200)}`);
    });
    expect(faults).toEqual([]);
  });
