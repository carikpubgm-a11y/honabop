import type { Page } from "@playwright/test";
import { expect, test } from "./helpers";

const story = "[data-story]";

async function openStory(page: Page) {
  await page.goto("/");
  await expect(page.locator(`${story} canvas`)).toBeAttached();
  // The frames are fetched at the first movement.
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 40));
  await page.waitForSelector('[data-complete="true"]', { timeout: 60_000 });
}

const scrollTo = (page: Page, share: number) =>
  page.evaluate(
    ([selector, at]) => {
      const section = document.querySelector<HTMLElement>(selector)!;
      window.scrollTo(0, section.offsetTop + (section.offsetHeight - window.innerHeight) * at);
    },
    [story, share] as const,
  );

/** The picture eases after the scroll: wait until two in a row are identical. */
async function settled(page: Page): Promise<Buffer> {
  await page.waitForTimeout(500);
  await page.waitForSelector('[data-moving="false"]');
  let previous = await page.screenshot();
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(250);
    const next = await page.screenshot();
    if (next.equals(previous)) return next;
    previous = next;
  }
  throw new Error("The scene did not come to rest");
}

test("scrolling back returns exactly the same pictures", async ({ page }) => {
  await openStory(page);
  // In the middle of every movement and at rest.
  const points = [0, 0.09, 0.22, 0.35, 0.48, 0.65, 0.78, 0.9, 0.95];
  const down: Buffer[] = [];
  for (const point of points) {
    await scrollTo(page, point);
    down.push(await settled(page));
  }
  await scrollTo(page, 1);
  await settled(page);
  for (const i of [8, 7, 6, 5, 4, 3, 2, 1, 0]) {
    await scrollTo(page, points[i]!);
    expect((await settled(page)).equals(down[i]!), `picture at ${points[i]! * 100}%`).toBe(true);
  }
});

test("scene texts never show two at once", async ({ page }) => {
  await openStory(page);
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

test("the story is short, never without words for long, and can be left at any time", async ({ page }) => {
  await openStory(page);
  const screens = await page.locator(story).evaluate((section) => section.getBoundingClientRect().height / window.innerHeight);
  expect(screens).toBeLessThanOrEqual(3.6);
  let empty = 0;
  for (let share = 0; share <= 1.0001; share += 0.02) {
    await scrollTo(page, share);
    await page.waitForTimeout(80);
    await page.waitForSelector('[data-moving="false"]');
    const words = await page.locator("[data-copy]").evaluateAll((copies) => Math.max(...copies.map((copy) => Number(getComputedStyle(copy).opacity))));
    empty = words < 0.05 ? empty + 1 : 0;
    expect(empty, `without words at ${Math.round(share * 100)}%`).toBeLessThanOrEqual(1);
  }
  await scrollTo(page, 0.4);
  await page.getByRole("link", { name: "Oʻtkazib yuborish" }).click();
  await expect(page.getByRole("heading", { name: "Nima yigʻamiz?" })).toBeInViewport();
});

test("all seven kinds are links on the first screen and pictures with a price below", async ({ page }) => {
  await page.goto("/");
  const row = page.getByRole("navigation", { name: "Hamma turlar" });
  await expect(row.getByRole("link")).toHaveCount(7);
  await expect(row).toBeInViewport();
  const kinds = page.locator("section", { has: page.getByRole("heading", { name: "Nima yigʻamiz?" }) });
  await expect(kinds.locator("img")).toHaveCount(7);
  await expect(kinds.getByText("namuna narx")).toHaveCount(7);
});

test("a name under the large picture changes the room, its price and where the button leads", async ({ page }) => {
  await page.goto("/");
  const rooms = page.locator("section", { has: page.getByRole("heading", { name: "Tayyor loyihadan boshlang" }) });
  const button = rooms.getByRole("link", { name: "Oʻzimga moslash" });
  await expect(rooms.getByText("namuna narx")).toBeVisible();
  const before = await button.getAttribute("href");
  await rooms.getByRole("radio", { name: "Oshxona" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(rooms.getByText("Devordan devorgacha oq shkaf.")).toBeVisible();
  await expect(button).not.toHaveAttribute("href", before!);
});

test("a surface chosen under the live piece changes it on the spot", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("heading", { name: "Enini oʻzgartirib koʻring" }).scrollIntoViewIfNeeded();
  const live = page.locator("section", { has: page.getByRole("heading", { name: "Enini oʻzgartirib koʻring" }) });
  const price = live.locator("dd").nth(2);
  const before = await price.textContent();
  await live.getByText("Oq LDSP").click();
  await expect(price).not.toHaveText(before!);
  await expect(page).toHaveURL(/\/$/);
});

test("every number of the list is seen in the drawing, on a phone too, and a chosen one is coloured", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("heading", { name: /^Ustalar uchun/ }).scrollIntoViewIfNeeded();
  const section = page.locator("section", { has: page.getByRole("heading", { name: /^Ustalar uchun/ }) });
  await section.getByRole("button", { name: /^Hamma 17/ }).click();
  await expect(section.locator("tbody tr:visible")).toHaveCount(17);
  // Seen whole inside the sheet it is drawn on.
  const seen = () =>
    section.locator(".bubble:visible").evaluateAll((bubbles) =>
      [...new Set(bubbles.filter((bubble) => {
        const [own, paper] = [bubble.getBoundingClientRect(), bubble.closest(".mm-paper")!.getBoundingClientRect()];
        return own.left >= paper.left - 1 && own.right <= paper.right + 1 && own.top >= paper.top - 1 && own.bottom <= paper.bottom + 1;
      }).map((bubble) => Number((bubble as SVGElement).dataset.no)))].toSorted((a, b) => a - b),
    );
  await expect.poll(seen).toEqual(Array.from({ length: 17 }, (_, i) => i + 1));
  await section.getByRole("button", { name: /^17, / }).click();
  await expect(section.locator('[data-part^="door"][data-picked]:visible')).toHaveCount(5);
});

/** Four different pictures, really decoded, one under the other, each with its text. */
async function expectStaticStory(page: Page) {
  const pictures = page.locator("[data-scene] img");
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
  for (const title of ["Oʻlchamingizga mos mebel", "Siz tanlaysiz, dastur hisoblaydi", "Har biri hisoblangan", "Xonangizda shunday turadi"])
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

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("four static pictures and the first button", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-scene] img")).toHaveCount(4);
    for (const scene of await page.locator("[data-scene]").all()) {
      await scene.scrollIntoViewIfNeeded();
      await expect(scene.locator("img")).toBeVisible();
      await expect(scene.getByRole("heading")).toBeVisible();
    }
    await expect(page.locator(story).getByRole("link", { name: "Mebel yigʻish" })).toBeVisible();
  });
});

test("frames that cannot be had give way to four static pictures", async ({ page }) => {
  // What a public network answers before one has signed in.
  await page.route("**/hero/**/*.webp", (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<p>Wi-Fi</p>" }));
  await page.goto("/");
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 40));
  await expect(page.locator('[data-mode="static"]')).toBeVisible({ timeout: 15_000 });
  await expectStaticStory(page);
});

test("no frame is fetched before the first movement", async ({ page }) => {
  const frames: string[] = [];
  page.on("request", (request) => request.url().includes("/hero/") && frames.push(request.url()));
  await page.goto("/", { waitUntil: "networkidle" });
  expect(frames).toEqual([]);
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
  test("the story moves all the same and the piece to try is a picture", async ({ page }) => {
    await openStory(page);
    await page.getByRole("heading", { name: "Enini oʻzgartirib koʻring" }).scrollIntoViewIfNeeded();
    const live = page.locator("section", { has: page.getByRole("heading", { name: "Enini oʻzgartirib koʻring" }) });
    const picture = live.getByRole("img", { name: /^Eni/ });
    await expect(picture).toHaveJSProperty("complete", true);
    const parts = live.locator("dd").first();
    const before = await parts.textContent();
    await live.getByRole("slider", { name: "Shkaf eni" }).fill("2600");
    await expect(parts).not.toHaveText(before!);
    await expect(picture).toHaveAttribute("src", /-2600\.webp$/);
    await expect(page.locator("canvas")).toHaveCount(1);
  });
  test("the configurator draws the front view instead", async ({ page }) => {
    await page.goto("/demo");
    const drawing = page.getByRole("main").locator("section svg").first();
    await expect(drawing).toBeVisible();
    await expect(page.getByRole("main").locator("canvas")).toHaveCount(0);
  });
});
