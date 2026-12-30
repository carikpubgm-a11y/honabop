import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

const open = async (page: Page, slug = "eman-yotoqxona-shkafi") => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/demo/detallar?namuna=${slug}`);
  await page.waitForSelector("[data-stage=ready], [data-stage=flat]", { timeout: 60_000 });
};
const settled = (page: Page) => page.waitForSelector("[data-stage]:not([data-moving]) [data-label]", { timeout: 30_000 });
const row = (page: Page, no: number) => page.locator(`button[data-row="${no}"]`);

test("the picture holds as many boards and fasteners as the list says", async ({ page }) => {
  await open(page);
  const counts = JSON.parse((await page.locator("[data-stage]").getAttribute("data-counts"))!) as { parts: Record<string, number>; hardware: Record<string, number> };
  const rows = await page.locator("button[data-row]").all();
  expect(rows.length).toBe(Object.keys(counts.parts).length);
  for (const [no, count] of Object.entries(counts.parts)) await expect(row(page, Number(no))).toContainText(`${count} ta`);
  await page.getByText("Mahkamlagich", { exact: true }).first().click();
  for (const [key, count] of Object.entries(counts.hardware)) await expect(page.locator(`button[data-row=${JSON.stringify(key)}]`)).toContainText(`${count} ta`);
});

test("a row lights its part, and a number on the picture opens its row", async ({ page }) => {
  await open(page);
  await settled(page);
  await row(page, 2).click();
  await expect(row(page, 2)).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator('[data-card="2"]')).toContainText("Kesish oʻlchami");
  await settled(page);
  await page.locator('[data-label="5"]').click();
  await expect(row(page, 5)).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator('[data-card="5"]')).toBeVisible();
});

test("slider and list answer to the keyboard", async ({ page }) => {
  await open(page);
  const slider = page.getByRole("slider");
  await expect(slider).toHaveValue("100");
  await slider.focus();
  await page.keyboard.press("Home");
  await expect(slider).toHaveValue("0");
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveValue("1");
  await row(page, 1).focus();
  await page.keyboard.press("ArrowDown");
  await expect(row(page, 2)).toBeFocused();
  await expect(row(page, 2)).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("End");
  await expect(page.locator("button[data-row]").last()).toBeFocused();
});

test("steps go forward and say what to take", async ({ page }) => {
  await open(page, "yashil-komod");
  await page.getByText("Yigʻish tartibi", { exact: true }).first().click();
  await expect(row(page, 1)).toHaveAttribute("aria-current", "step");
  await page.getByRole("button", { name: "Keyingi" }).click();
  await expect(page.getByText("jami 9 qadam", { exact: false })).toBeInViewport();
  await expect(row(page, 2)).toHaveAttribute("aria-current", "step");
});

test("the table opens in Excel and the drawing carries its letters with it", async ({ page }) => {
  await open(page, "yashil-komod");
  const take = async (name: string) => {
    const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name }).click()]);
    return readFile(await file.path(), "utf8");
  };
  const csv = await take("Excel jadvali (CSV)");
  expect(csv.startsWith("\uFEFF")).toBe(true);
  expect(csv.split("\r\n").length).toBeGreaterThan(20);
  const svg = await take("Chizma (SVG)");
  expect(svg).toContain("@font-face");
  expect(svg).toContain("data-part=");
  expect(svg).not.toContain("https://");
});

test("without WebGL the exact drawing and the table are still there", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await open(page);
  await expect(page.locator("[data-stage=flat] svg")).toBeVisible();
  await row(page, 3).click();
  await expect(page.locator('[data-card="3"]')).toBeVisible();
  await page.locator('[data-stage=flat] [data-no="5"]').first().dispatchEvent("click");
  await expect(row(page, 5)).toHaveAttribute("aria-expanded", "true");
});

test("nothing sticks out sideways on narrow and wide screens", async ({ page }) => {
  const sizes = [[360, 740], [390, 844], [768, 1024], [1440, 900]] as const;
  await open(page);
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    for (const tab of ["Detallar", "Mahkamlagich", "Yigʻish tartibi"]) {
      await page.getByText(tab, { exact: true }).first().click();
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(over, `${width} px, ${tab}`).toBeLessThanOrEqual(0);
    }
  }
});

test("a kitchen on a small phone: one row at a time, over the whole width", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/demo/detallar?namuna=yashil-oshxona");
  const rows = page.getByRole("group", { name: "Oshxona qatori" });
  const spread = async () => {
    await expect(page.locator("[data-stage]:not([data-moving]) [data-label]").nth(5)).toBeVisible({ timeout: 20_000 });
    const boxes = await page.locator("[data-label]").evaluateAll((all) => all.map((own) => own.getBoundingClientRect()).map(({ left, right }) => [left, right]));
    return (Math.max(...boxes.map((b) => b[1]!)) - Math.min(...boxes.map((b) => b[0]!))) / 360;
  };
  await expect(rows.getByRole("button", { name: "Pastki qator" })).toHaveAttribute("aria-pressed", "true");
  expect(await spread()).toBeGreaterThan(0.8);
  // The list knows more than the picture shows: what is chosen brings its own row.
  const door = page.locator("button[data-row]", { hasText: /Eshik6, 8-korpus/ });
  await door.click();
  await expect(rows.getByRole("button", { name: "Tepa qator" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(`[data-label="${await door.getAttribute("data-row")}"]`)).toBeVisible();
  // With the whole screen for the picture both rows are there again.
  await page.getByRole("button", { name: "Rasmni kattalashtirish" }).click();
  await expect(rows).toHaveCount(0);
});

test("the print starts with one general drawing and its title block, and lists undrilled parts once", async ({ page }) => {
  await open(page);
  await expect(page.locator("button[data-row]").first()).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
  const first = page.locator("[data-paper] > article").first();
  for (const view of ["front", "inside", "cut", "above"]) await expect(first.locator(`[data-view=${view}]`)).toHaveCount(1);
  await expect(first.locator("text", { hasText: "Tasdiqladi (imzo)" })).toHaveCount(1);
  await expect(page.locator("[data-paper] [data-letter]").first()).toBeAttached();
  // Letters belong to the steps only.
  await expect(page.locator("[data-paper] > article").nth(1).locator("[data-letter]")).toHaveCount(0);
  await expect(page.locator("[data-paper] > article").nth(1).locator(".bubble")).toHaveCount(await page.locator("button[data-row]").count());
  const plain = await page.locator("[data-plain] tbody tr").count();
  expect(plain).toBeGreaterThan(0);
});
