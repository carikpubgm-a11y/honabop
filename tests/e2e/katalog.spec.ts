import type { Page } from "@playwright/test";
import { samples } from "../../src/content/samples";
import { KIND_SLUGS } from "../../src/lib/contracts";
import { expect, test } from "./helpers";

const cards = (page: Page) => page.getByTestId("sample-card");
const kinds = Object.values(KIND_SLUGS);
const pages = ["/katalog", ...kinds.map((slug) => `/katalog/${slug}`), "/namunalar", "/materiallar"];

/** Elements over the right edge, except inside a strip that scrolls by itself. */
const tooWide = () => {
  const limit = document.documentElement.clientWidth;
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

test("nothing hangs over the edge and every price is tagged, 360 to 1440", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "sets its own widths");
  for (const path of [...pages, "/namunalar/eman-yotoqxona-shkafi", "/namunalar/eman-oshxona-tosh-usti"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    for (const width of [360, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await expect.poll(() => page.evaluate(tooWide), { message: `${path} at ${width}` }).toEqual([]);
    }
    const bare = await page.locator("span.display:visible").evaluateAll((spans) =>
      spans.filter((el) => /^\d[\d\s]*soʻm/.test(el.textContent ?? "") && !el.parentElement?.querySelector('[data-testid="sample-price"]')).map((el) => el.textContent),
    );
    expect(bare, path).toEqual([]);
  }
});

test("every link of the catalogue opens", async ({ page, request }, info) => {
  test.skip(info.project.name === "phone", "same links");
  const seen = new Set<string>();
  for (const path of [...pages, ...samples.map(({ slug }) => `/namunalar/${slug}`)]) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    for (const href of await page.locator("a[href^='/']").evaluateAll((links) => links.map((link) => link.getAttribute("href")!))) seen.add(href.split("#")[0]!);
  }
  expect(seen.size).toBeGreaterThan(samples.length * 2);
  for (const href of seen) expect((await request.get(href)).status(), href).toBe(200);
});

test("filter: the address keeps it, back undoes it, the count is said", async ({ page }) => {
  await page.goto("/katalog/shkaf");
  await expect(cards(page)).toHaveCount(9);
  await page.getByRole("button", { name: /^yogʻoch/ }).click();
  await expect(page).toHaveURL(/\?rang=yogoch$/);
  await expect(page.getByRole("status")).toHaveText(/^[1-8] ta namuna topildi$/);
  const wood = await cards(page).count();
  expect(wood).toBeLessThan(9);
  await page.getByLabel("Eni", { exact: true }).selectOption("2000");
  await expect(page).toHaveURL(/\?joy=2000&rang=yogoch$/);
  await expect.poll(() => cards(page).count()).toBeLessThan(wood);
  const narrow = await cards(page).count();
  await expect(page.getByRole("status")).toHaveText(`${narrow} ta namuna topildi`);
  await page.reload();
  await expect(cards(page)).toHaveCount(narrow);
  await expect(page.getByRole("button", { name: /^yogʻoch/ })).toHaveAttribute("aria-pressed", "true");
  await page.goBack();
  await expect(cards(page)).toHaveCount(wood);
  await page.goBack();
  await expect(cards(page)).toHaveCount(9);
  await expect(page.getByRole("button", { name: /^yogʻoch/ })).toHaveAttribute("aria-pressed", "false");
  await page.getByLabel("Eni", { exact: true }).selectOption("2000");
  await page.getByRole("button", { name: "Eni, 2 metrgacha: olib tashlash" }).click();
  await expect(cards(page)).toHaveCount(9);
  await expect(page).toHaveURL(/\/katalog\/shkaf$/);
});

test("one row of tabs leads through the whole catalogue, pictures before drawings", async ({ page }) => {
  await page.goto("/katalog");
  const tabs = page.getByRole("navigation", { name: "Katalog turlari" });
  await expect(tabs.getByRole("link")).toHaveCount(kinds.length + 2);
  await expect(tabs.getByRole("link", { name: "Turlar" })).toHaveAttribute("aria-current", "page");
  await tabs.getByRole("link", { name: "Hammasi" }).click();
  await expect(page).toHaveURL(/\/namunalar$/);
  await expect(tabs.getByRole("link", { name: "Hammasi" })).toHaveAttribute("aria-current", "page");
  const labels = await cards(page).locator("figcaption").allTextContents();
  expect(labels).toEqual([...labels].sort((a, b) => Number(b === "3D tasvir") - Number(a === "3D tasvir")));
  await tabs.getByRole("link", { name: "Oshxona" }).click();
  await expect(page).toHaveURL(/\/katalog\/oshxona$/);
  await expect(tabs.getByRole("link", { name: "Oshxona" })).toHaveAttribute("aria-current", "page");
});

test("filter by keyboard; nothing fits: the closest is offered with the reason", async ({ page }, info) => {
  await page.goto("/namunalar?tur=oshxona&byudjet=5&uslub=klassik");
  await expect(page.getByRole("status")).toHaveText("Aynan shundayi yoʻq");
  await expect(cards(page)).toHaveCount(2);
  await expect(cards(page).first()).toContainText("byudjetdan");
  await page.getByRole("button", { name: "Hammasini koʻrsatish" }).click();
  await expect(cards(page)).toHaveCount(samples.length);
  await expect(page).toHaveURL(/\/namunalar$/);
  if (info.project.name === "phone") return;
  await page.getByLabel("Uslub", { exact: true }).focus();
  await page.keyboard.press("l");
  await expect(page).toHaveURL(/uslub=loft/);
  await expect.poll(() => cards(page).count()).toBeLessThan(samples.length);
});

test("from the catalogue to the constructor with the same furniture", async ({ page }) => {
  await page.goto("/katalog");
  await page.getByRole("article").getByRole("link", { name: "Kitob javoni", exact: true }).click();
  await expect(page).toHaveURL(/\/katalog\/kitob-javoni$/);
  await cards(page).getByRole("link", { name: "Tor kitob javoni" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Tor kitob javoni" })).toBeVisible();
  await expect(page).toHaveTitle(/Tor kitob javoni/);
  const price = await page.getByText(/^\d[\d\s]*soʻm$/).first().innerText();
  await page.getByRole("link", { name: "Shuni oʻzimga moslash" }).click();
  await expect(page).toHaveURL(/\/konstruktor\/kitob-javoni/);
  await expect(page.getByText(price.replace(/\s*soʻm$/, "")).first()).toBeVisible();
});

test("a sample can be turned and taken apart", async ({ page }) => {
  await page.goto("/namunalar/yotoq-tumbasi");
  await page.getByText("Aylantirish", { exact: true }).click();
  await expect(page.locator("[data-mode]")).toHaveAttribute("data-mode", /3d|flat/, { timeout: 40_000 });
  await page.getByRole("button", { name: "Oʻzim ajratib koʻraman" }).click();
  await expect(page.locator("[data-stage]")).toHaveAttribute("data-stage", /ready|flat/, { timeout: 40_000 });
  await page.getByRole("slider", { name: "Qancha ajratilgan" }).fill("40");
  await expect(page.getByRole("slider")).toHaveAttribute("aria-valuetext", "40 foiz ajratilgan");
  await page.getByRole("button", { name: "Rasmga qaytish" }).click();
  await expect(page.getByRole("slider")).toHaveCount(0);
});

test("two materials are compared and the pair is in the address", async ({ page }) => {
  await page.goto("/materiallar");
  await page.getByLabel("Oʻngdagi material").selectOption("mirror");
  await expect(page).toHaveURL(/a=ldsp-white&b=mirror/);
  await expect(page.getByRole("table").first()).toContainText("Koʻzgu");
  await page.getByText("Yana: nima ekani").click();
  await expect(page.getByRole("table").last()).toContainText("buyurtma qilinadigan koʻzgu");
  await page.goto("/materiallar?a=hazil&b=veneer-oak");
  await expect(page.getByLabel("Chapdagi material")).toHaveValue("ldsp-white");
});

test("unknown sample and kind explain themselves with a 404", async ({ browser, baseURL }) => {
  // A page of its own: the browser itself writes every 404 to the console.
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();
  expect((await page.goto("/namunalar/yoq-namuna"))!.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Bunday namuna yoʻq" })).toBeVisible();
  await page.locator("main a[href='/namunalar']").first().click();
  await expect(page).toHaveURL(/\/namunalar$/);
  expect((await page.goto("/katalog/divan"))!.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Bunday mebel turi yoʻq" })).toBeVisible();
  await context.close();
});

test("sitemap and share pictures", async ({ request, page }) => {
  const map = await (await request.get("/sitemap.xml")).text();
  for (const path of ["/katalog", "/katalog/oshxona", "/namunalar/past-javon", "/materiallar"]) expect(map).toContain(`${path}</loc>`);
  expect(map).not.toContain("/usta<");
  await page.goto("/namunalar/past-javon");
  const image = await page.locator('meta[property="og:image"]').getAttribute("content");
  const answer = await request.get(new URL(image!).pathname);
  expect(answer.headers()["content-type"]).toBe("image/jpeg");
  expect((await answer.body()).length).toBeGreaterThan(8000);
});
