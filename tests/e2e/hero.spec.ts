import type { Page } from "@playwright/test";
import { expect, test } from "./helpers";

const story = "[data-canvas]";

async function openStory(page: Page) {
  await page.goto("/");
  await page.waitForSelector('[data-canvas="ready"]', { timeout: 60_000 });
}

const scrollTo = (page: Page, share: number) =>
  page.evaluate(
    ([selector, at]) => {
      const section = document.querySelector<HTMLElement>(selector)!;
      window.scrollTo(0, section.offsetTop + (section.offsetHeight - window.innerHeight) * at);
    },
    [story, share] as const,
  );

/** The scroll scrub eases out: wait until two pictures in a row are identical. */
async function settled(page: Page): Promise<Buffer> {
  await page.waitForTimeout(1200);
  let previous = await page.screenshot();
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(250);
    const next = await page.screenshot();
    if (next.equals(previous)) return next;
    previous = next;
  }
  throw new Error("The scene did not come to rest");
}

test("scrolling back returns exactly the same pictures", async ({ page }, info) => {
  test.setTimeout(150_000);
  // Same wide layout, a third of the pixels for the software renderer.
  if (info.project.name === "desktop") await page.setViewportSize({ width: 1000, height: 640 });
  await openStory(page);
  // Two moments in the middle of a movement and one at rest.
  const points = [0.1, 0.43, 0.62];
  const down: Buffer[] = [];
  for (const point of points) {
    await scrollTo(page, point);
    down.push(await settled(page));
  }
  await scrollTo(page, 1);
  await settled(page);
  for (const i of [2, 1, 0]) {
    await scrollTo(page, points[i]!);
    expect((await settled(page)).equals(down[i]!), `picture at ${points[i]! * 100}%`).toBe(true);
  }
});

test("scene texts never show two at once", async ({ page }) => {
  await openStory(page);
  // Only the text matters here: an invisible canvas is not drawn, which saves minutes.
  await page.addStyleTag({ content: `${story} canvas { display: none !important; }` });
  const seen = new Set<number>();
  for (let share = 0; share <= 1.0001; share += 0.02) {
    await scrollTo(page, share);
    // Not settled on purpose: the text must be right in the middle of a movement too.
    for (let frame = 0; frame < 3; frame++) {
      await page.waitForTimeout(50);
      const visible = await page.locator("[data-copy]").evaluateAll((copies) =>
        copies.flatMap((copy, i) => (Number(getComputedStyle(copy).opacity) > 0.01 ? [i] : [])),
      );
      expect(visible.length, `at ${Math.round(share * 100)}%`).toBeLessThanOrEqual(1);
      visible.forEach((i) => seen.add(i));
    }
  }
  expect([...seen].sort()).toEqual([0, 1, 2, 3]);
});

/** Four different pictures, really decoded, one under the other, each with its text. */
async function expectStaticStory(page: Page) {
  const pictures = page.locator("[data-copy] img");
  await expect(pictures).toHaveCount(4);
  const sources = new Set<string>();
  let bottom = -Infinity;
  for (const picture of await pictures.all()) {
    await picture.scrollIntoViewIfNeeded();
    await expect(picture).toBeVisible();
    await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    sources.add(await picture.evaluate((img: HTMLImageElement) => img.currentSrc));
    const top = await picture.evaluate((img) => img.getBoundingClientRect().top + window.scrollY);
    expect(top).toBeGreaterThanOrEqual(bottom);
    bottom = await picture.evaluate((img) => img.getBoundingClientRect().bottom + window.scrollY);
  }
  expect(sources.size).toBe(4);
  for (const title of ["Gʻoyangizni yuboring", "3D modelini quramiz", "Oʻzingizga moslang", "Tayyor mebelni oling"])
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.locator(`${story} canvas`)).toHaveCount(0);
}

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("four static pictures", async ({ page }) => {
    await page.goto("/");
    await expectStaticStory(page);
  });
});

test.describe("without WebGL", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        return type.includes("webgl") ? null : (original as (...args: unknown[]) => unknown).call(this, type, ...rest);
      } as typeof original;
    });
  });
  test("four static pictures", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('[data-mode="static"]')).toBeVisible({ timeout: 15_000 });
    await expectStaticStory(page);
  });
  test("the configurator draws the front view instead", async ({ page }) => {
    await page.goto("/demo");
    const drawing = page.getByRole("main").locator("section svg").first();
    await expect(drawing).toBeVisible();
    await expect(page.getByRole("main").locator("canvas")).toHaveCount(0);
  });
});
