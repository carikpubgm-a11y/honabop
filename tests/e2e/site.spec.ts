import { FOOTER_GROUPS, HEADER_LINKS } from "../../src/lib/site-map";
import type { Page } from "@playwright/test";
import { button, expect, openInCabinet, placeOrder, test } from "./helpers";

/** axe-core comes with the lint rules, so no new library is needed. */
const axe = require.resolve("axe-core/axe.min.js");

const PUBLIC = [...new Set(["/", ...HEADER_LINKS.map((link) => link.href), ...FOOTER_GROUPS.flatMap((group) => group.links.map((link) => link.href))])];

test("every link on every public page leads to a page that opens without errors", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "the same links at every width");
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`${page.url()} ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`${page.url()} ${message.text()}`);
  });
  const from = new Map(PUBLIC.map((path) => [path, "menu"]));
  const dead: string[] = [];
  for (const [path, source] of from) {
    const answer = await page.goto(path);
    if (!answer || answer.status() >= 400) {
      dead.push(`${path} (${answer?.status()}) from ${source}`);
      continue;
    }
    await expect(page.getByRole("heading", { level: 1 }).first(), path).toBeAttached();
    const { links, anchors } = await page.evaluate(() => {
      const all = [...document.querySelectorAll<HTMLAnchorElement>("a[href]")];
      const here = all.filter((a) => a.origin === location.origin);
      return {
        links: here.map((a) => a.pathname + a.search),
        anchors: here.filter((a) => a.pathname === location.pathname && a.hash.length > 1 && !document.getElementById(decodeURIComponent(a.hash.slice(1)))).map((a) => a.hash),
      };
    });
    for (const anchor of anchors) dead.push(`${path}${anchor} has no target`);
    // One sample of each kind of page with its own settings is enough: the rest differ by the furniture alone.
    for (const link of links) {
      const page = link.split("?")[0]!;
      const known = [...from.keys()].filter((path) => path.split("?")[0] === page).length;
      if (!from.has(link) && known < 3) from.set(link, path);
    }
  }
  expect(dead).toEqual([]);
  expect(errors).toEqual([]);
});

async function faultsOn(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeAttached();
  await page.waitForLoadState("networkidle");
  // An old price is faded on purpose while the new one is counted.
  await page.waitForFunction(() => [...document.querySelectorAll("[data-testid=total]")].every((total) => getComputedStyle(total).opacity === "1"));
  await page.addScriptTag({ path: axe });
  return page.evaluate(async () => {
      const { violations } = await (window as unknown as { axe: { run(): Promise<{ violations: { id: string; impact: string; nodes: { html: string; failureSummary: string }[] }[] }> } }).axe.run();
      return violations.map(({ id, impact, nodes }) => `${impact} ${id} ×${nodes.length}: ${nodes[0]!.html.slice(0, 160)} ${nodes[0]!.failureSummary.slice(0, 200)}`);
  });
}

for (const path of [...PUBLIC, "/konstruktor/oshxona", "/konstruktor/shkaf"])
  test(`no accessibility faults on the whole page ${path}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    expect(await faultsOn(page, path)).toEqual([]);
  });

test("no accessibility faults on the maker's pages and the order link with a real order in them", async ({ page }) => {
  test.setTimeout(180_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const order = await placeOrder(page);
  await openInCabinet(page, order.number);
  const own = new URL(page.url()).pathname;
  await button(page, "Qabul qilish").click();
  await expect(button(page, "Kesildi deb belgilash")).toBeVisible();
  const faults: string[] = [];
  for (const path of ["/usta", own, "/usta/kesish", "/usta/narxlar", "/usta/havola", order.link, "/hisobim"])
    for (const fault of await faultsOn(page, path)) faults.push(`${path}: ${fault}`);
  expect(faults).toEqual([]);
});
