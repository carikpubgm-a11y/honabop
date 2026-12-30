import type { Page } from "@playwright/test";
import { button, expect, openInCabinet, placeOrder, test } from "./helpers";

/** All routes with two accepted orders, so that no page is an empty state. */
async function routesWithData(page: Page) {
  const paths: string[] = [];
  let status = "";
  for (let i = 0; i < 2; i++) {
    const order = await placeOrder(page);
    status = order.link;
    await openInCabinet(page, order.number);
    paths[0] = new URL(page.url()).pathname;
    await button(page, "Qabul qilish").click();
    await expect(button(page, "Kesildi deb belgilash")).toBeVisible();
  }
  return { order: paths[0]!, status, maker: ["/usta", paths[0]!, "/usta/kesish", "/usta/narxlar", "/usta/havola"] };
}

/**
 * `overflow-x: clip` on the body hides overflow, so elements are measured, not the scroll width.
 * Text buttons hang up to 4 px of empty padding over the left edge, which nobody can see.
 */
const tooWide = () => {
  const limit = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > limit) return [`document ${document.documentElement.scrollWidth}`];
  const scrolls = (el: Element | null): boolean =>
    el !== null && el !== document.body && (/(auto|scroll|hidden|clip)/.test(getComputedStyle(el).overflowX) || scrolls(el.parentElement));
  return [...document.body.querySelectorAll("*")]
    .filter((el) => {
      const box = el.getBoundingClientRect();
      return box.width > 1 && box.height > 1 && (box.right > limit + 1 || box.left < -8) && !scrolls(el.parentElement);
    })
    .slice(0, 5)
    .map((el) => `${el.tagName} ${el.textContent?.slice(0, 40)}`);
};

test("no sideways scroll at 360, 390, 768 and 1440 on every route", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "sets its own widths");
  test.setTimeout(240_000);
  const { maker, status } = await routesWithData(page);
  for (const path of ["/", "/demo", status, ...maker, "/m/yoq-usta", "/b/yoq"]) {
    for (const width of [360, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      if (width === 360) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        // Loads what waits below the fold, such as the live sample of the landing page.
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await page.waitForTimeout(300);
        if (path === "/") {
          const live = page.locator("section", { has: page.getByRole("heading", { name: "Enini oʻzgartirib koʻring" }) });
          await live.scrollIntoViewIfNeeded();
          await expect(live.getByRole("link", { name: "Oʻzimga moslash" })).toBeVisible();
        }
      }
      await expect.poll(() => page.evaluate(tooWide), { message: `${path} at ${width}` }).toEqual([]);
    }
  }
  // Each step of the configurator is a page of its own for the eye.
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/demo");
  for (const next of ["Namuna oʻlcham bilan koʻrib chiqish", "Byudjet tanlash", "Oʻlchamni tasdiqlashga oʻtish"]) {
    await button(page, next).click();
    await expect.poll(() => page.evaluate(tooWide), { message: `/demo after "${next}"` }).toEqual([]);
  }
});

test("demo banner on every configurator and maker page, sample tag next to every price", async ({ page }) => {
  test.setTimeout(150_000);
  const { maker, status } = await routesWithData(page);
  for (const path of ["/demo", status, ...maker]) {
    await page.goto(path);
    await expect(page.getByTestId("demo-banner"), path).toBeVisible();
  }

  /** The lines a total is made of stand in one table with the tagged total, so they are left out. */
  const amounts = () =>
    page.locator("span:visible").evaluateAll((elements) =>
      elements
        .filter((el) => /^\d[\d\s]*soʻm/.test(el.textContent ?? "") && !el.closest("tbody"))
        .map((el) => `${el.textContent} ${el.closest("label, dd, a, td, div")?.querySelector('[data-testid="sample-price"]') ? "tagged" : "bare"}`),
    );
  for (const path of [status, "/usta", maker[1]!, "/usta/narxlar"]) {
    await page.goto(path);
    await expect(page.getByTestId("sample-price").first(), path).toBeVisible();
    const found = await amounts();
    expect(found.length, path).toBeGreaterThan(0);
    expect(found.filter((amount) => amount.endsWith("bare")), path).toEqual([]);
  }
  await page.goto("/demo");
  await button(page, "Namuna oʻlcham bilan koʻrib chiqish").click();
  await button(page, "Byudjet tanlash").click();
  await expect(page.getByTestId("sample-price")).toHaveCount(9);
  await button(page, "Oʻlchamni tasdiqlashga oʻtish").click();
  await expect(page.getByTestId("sample-price")).toHaveCount(1);
});

test("confirming the prices removes the sample tag everywhere", async ({ page }) => {
  await page.goto("/usta/narxlar");
  await page.getByRole("switch", { name: "Narxlarimni tasdiqlayman" }).click();
  await expect(page.getByText("Narxlar tasdiqlangan")).toBeVisible();
  const tags = page.getByText("namuna narx", { exact: true });
  await expect(tags).toHaveCount(0);

  await page.goto("/demo");
  await button(page, "Namuna oʻlcham bilan koʻrib chiqish").click();
  await button(page, "Byudjet tanlash").click();
  await expect(page.getByText(/soʻm$/).first()).toBeVisible();
  await expect(tags).toHaveCount(0);
  await page.evaluate(() => localStorage.removeItem("xonabop.draft.v1.namuna-usta"));

  const order = await placeOrder(page);
  await expect(tags).toHaveCount(0);
  await openInCabinet(page, order.number);
  await expect(tags).toHaveCount(0);
});

test("unknown addresses explain themselves", async ({ page }) => {
  await page.goto("/m/yoq-usta");
  await expect(page.getByRole("heading", { name: "Bunday usta topilmadi" })).toBeVisible();
  await page.goto("/b/yoq");
  await expect(page.getByRole("heading", { name: "Bunday buyurtma topilmadi" })).toBeVisible();
  await page.goto("/usta/buyurtma/yoq");
  await expect(page.getByRole("heading", { name: "Bu buyurtma topilmadi" })).toBeVisible();
});
