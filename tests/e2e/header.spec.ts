import { expect, test } from "./helpers";

const PAGES = ["/", "/katalog", "/katalog/shkaf", "/namunalar", "/namunalar/mat-yashil-shkaf", "/materiallar", "/konstruktor", "/ustalar", "/olchash", "/savollar", "/hisobim"];

test("after scrolling the menu and the main button stay on screen, and no page is wider than it", async ({ page }) => {
  test.setTimeout(90_000);
  const width = page.viewportSize()!.width;
  for (const path of PAGES) {
    await page.goto(path);
    await page.waitForTimeout(150);
    await page.evaluate(() => window.scrollTo(0, 900));
    const build = page.locator("header").getByRole("link", { name: "Mebel yigʻish" }).last();
    await expect(build, path).toBeInViewport();
    // A phone zooms out when something hangs over the edge, so both numbers matter.
    expect(await page.evaluate(() => [window.innerWidth, document.documentElement.scrollWidth]), path).toEqual([width, expect.any(Number)]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(width);
  }
});

test("all seven kinds are one press away from the main button", async ({ page }) => {
  await page.goto("/konstruktor");
  await expect(page.locator("main li a")).toHaveCount(7);
  await page.locator("main").getByRole("link", { name: /Oshxona/ }).click();
  await expect(page).toHaveURL(/\/konstruktor\/oshxona$/);
});
