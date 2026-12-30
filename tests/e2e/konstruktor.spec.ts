import type { Locator, Page } from "@playwright/test";
import { amountIn, button, choose, expect, fillSizes, heading, openInCabinet, test } from "./helpers";

const PATH = "/konstruktor/shkaf";
const field = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });
const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true });
const width = (page: Page) => field(page, "Eni, mm");
const total = async (page: Page) => amountIn(await page.getByTestId("total").innerText());

async function start(page: Page, path = PATH) {
  await page.goto(path);
  await expect(page.getByTestId("total")).not.toHaveText(/^0/, { timeout: 20_000 });
}
/** What an input shows once the change has gone through the engine. */
async function type(input: Locator, value: string) {
  await input.fill(value);
  await input.press("Enter");
}
const middle = async (handle: Locator) => {
  // The camera glides to its place: wait until the handle stands still.
  let last = "";
  await expect
    .poll(async () => {
      const now = JSON.stringify(await handle.boundingBox());
      const still = now === last;
      last = now;
      return still;
    }, { intervals: [250], timeout: 20_000 })
    .toBe(true);
  const box = (await handle.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

test("from an empty page to an order", async ({ page }) => {
  await start(page);
  await expect(page.getByText("namuna narx").first()).toBeVisible();
  await type(width(page), "2 metr");
  await expect(width(page)).toHaveValue(/^2\s000$/);
  // Read with a space, edited without one.
  await width(page).click();
  await expect(width(page)).toHaveValue("2000");
  await tab(page, "Ichi").click();
  await choose(page, "Ilgich");
  await tab(page, "Koʻrinishi").click();
  await choose(page, "Oʻrta");
  await expect(page.getByTestId("total")).not.toHaveCSS("opacity", "0.45");
  await expect.poll(() => total(page)).toBeGreaterThan(1_000_000);

  await button(page, "Buyurtma berish").click();
  await expect(heading(page, "Joyingizga sigʻadimi?")).toBeVisible();
  // The place is 1840 mm at its narrowest, so the 2 metre wardrobe does not go in.
  await fillSizes(page);
  await page.getByRole("button", { name: /^Joyga moslash/ }).click();
  await expect(page.getByText("Sigʻadi. Mebel joyga mos.")).toBeVisible();
  await button(page, "Tekshirishga oʻtish").click();
  await expect(heading(page, "Tekshirib chiqing")).toBeVisible();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(/1\s800\smm/);
  const price = amountIn(await dialog.innerText());
  await page.getByRole("checkbox", { name: /Oʻlchamlarni tekshirdim/ }).check();
  await button(page, "Manzil va telefonni yozish").click();
  await page.getByLabel("Ismingiz").fill("Gʻulom Oʻktamov");
  await page.getByLabel("Telefon raqamingiz").fill("90 123 45 67");
  await page.getByLabel("Manzil").fill("Toshkent, Chilonzor, 5-uy, 12-xonadon");
  await page.getByLabel("Nechanchi qavat?").fill("4");
  await dialog.locator("label").filter({ hasText: "Yoʻq" }).first().click();
  await dialog.getByRole("button", { name: "Buyurtma berish" }).click();
  const title = heading(page, /^Buyurtma X-\d+$/);
  await expect(title).toBeVisible({ timeout: 20_000 });
  expect(amountIn(await page.getByRole("main").innerText())).toBe(price);
  await openInCabinet(page, (await title.innerText()).replace("Buyurtma ", ""));
});

test("a finger, the arrow keys and a typed number put a divider in the same place", async ({ page }) => {
  await start(page);
  await tab(page, "Ichi").click();
  const inside = field(page, "Ichki eni, mm");
  const divider = page.getByRole("slider", { name: "1 va 2-boʻlim orasidagi devorcha" });
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("xonabop.konstruktor.v1.shkaf")!).spec);

  await type(inside, "640");
  const typed = await saved();
  await button(page, "Orqaga qaytarish").click();
  await expect(inside).toHaveValue("579");

  // 579, then six steps up to 639 and one fine step.
  await divider.focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  await expect(inside).toHaveValue("640");
  expect(await saved()).toEqual(typed);
  while ((await inside.inputValue()) !== "579") await button(page, "Orqaga qaytarish").click();

  const from = await middle(divider);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let step = 1; step < 60 && (await inside.inputValue()) !== "640"; step++) await page.mouse.move(from.x + 3 * step, from.y);
  await page.mouse.up();
  await expect(inside).toHaveValue("640");
  expect(await saved()).toEqual(typed);
  // The whole drag is one step back.
  await button(page, "Orqaga qaytarish").click();
  await expect(inside).toHaveValue("579");
});

test("the engine says why a board stops", async ({ page }) => {
  await start(page);
  await tab(page, "Ichi").click();
  await type(field(page, "Ichki eni, mm"), "1500");
  await expect(page.getByRole("status").filter({ hasText: "2-boʻlim" })).toBeVisible();
  await expect(field(page, "Ichki eni, mm")).toHaveValue("958");
});

test("the work is there after a reload, undo and redo are exact", async ({ page }) => {
  await start(page);
  await type(width(page), "2100");
  await type(field(page, "Boʻyi, mm"), "2400");
  await button(page, "Orqaga qaytarish").click();
  await expect(field(page, "Boʻyi, mm")).toHaveValue(/^2\s300$/);
  await button(page, "Qaytadan qilish").click();
  await expect(field(page, "Boʻyi, mm")).toHaveValue(/^2\s400$/);
  await page.reload();
  await expect(width(page)).toHaveValue(/^2\s100$/);
  await expect(field(page, "Boʻyi, mm")).toHaveValue(/^2\s400$/);
});

test("a link opens the same design for someone else, a broken one says so", async ({ page, browser, baseURL }) => {
  await start(page);
  await type(width(page), "1500");
  await expect(width(page)).toHaveValue(/^1\s500$/);
  const price = async (where: Page) => {
    // Busy until the price belongs to the sizes on the screen. The fading alone starts a moment too late to tell.
    await expect(where.locator("[aria-busy]", { has: where.getByTestId("total") })).toHaveAttribute("aria-busy", "false");
    return where.getByTestId("total").innerText();
  };
  const mine = await price(page);
  await button(page, "Ulashish").click();
  const link = await page.getByRole("textbox", { name: "Dizayn havolasi" }).inputValue();
  expect(link).toContain("/konstruktor/shkaf?d=");

  // Two rooms at once are too much for a processor that draws without a graphics card.
  await page.goto("about:blank");
  const other = await browser.newContext({ baseURL });
  const guest = await other.newPage();
  await start(guest, link);
  await expect(width(guest)).toHaveValue(/^1\s500$/);
  await expect.poll(() => price(guest)).toBe(mine);
  await guest.goto(link.slice(0, -9));
  await expect(guest.getByText("Havoladagi dizayn ochilmadi")).toBeVisible();
  // One's own work is still there.
  await expect(width(guest)).toHaveValue(/^1\s500$/);
  await other.close();
});

test("variants are compared side by side", async ({ page }) => {
  await start(page);
  await button(page, "Variantlar").click();
  await button(page, "Hozirgisini saqlash").click();
  await expect(button(page, "Saqlangan")).toBeDisabled();
  await page.getByRole("dialog").getByRole("button", { name: "Yopish" }).click();
  await type(width(page), "1200");
  await button(page, "Variantlar").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(/1\s200 × 2\s300 × 600 mm/);
  await expect(dialog).toContainText(/1\s800 × 2\s300 × 600 mm/);
  await expect(dialog).toContainText(/soʻm qimmat/);
  await button(page, "Shuni ochish").click();
  await expect(width(page)).toHaveValue(/^1\s800$/);
});

test("the assistant builds from words and can be undone", async ({ page, isMobile }) => {
  await start(page);
  if (isMobile) await button(page, "Yordamchi").click();
  const words = field(page, "Qanday mebel kerakligini yozing");
  await words.fill("2 metrli shkaf, ko'p kiyim uchun");
  await words.press("Enter");
  await expect(page.getByText(/Hozir 2\s000 × 2\s300 × 600 mm/)).toBeVisible();
  // The picture stays in sight while they talk.
  await expect(page.locator("canvas")).toBeInViewport({ ratio: 0.9 });
  await button(page, "Bekor qilish").click();
  if (isMobile) await button(page, "Yopish").click();
  await expect(width(page)).toHaveValue(/^1\s800$/);
});

test("every kind can be made: a chest is changed and offered, a sample opens", async ({ page }) => {
  await start(page, "/konstruktor/komod");
  await tab(page, "Ichi").click();
  await expect(heading(page, "1-ustun")).toBeVisible();
  const rows = field(page, "Tortma qatorlari");
  await type(rows, "3");
  await expect(rows).toHaveValue("3");
  await choose(page, "Eshik");
  await expect(page.getByTestId("total")).not.toHaveCSS("opacity", "0.45");
  await start(page, "/konstruktor/shkaf?namuna=eman-yotoqxona-shkafi");
  await expect(width(page)).toHaveValue(/^2\s200$/);
  await expect(page).toHaveURL(/\/konstruktor\/shkaf$/);
});

test("dragging on a phone moves the board, not the page", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phones only");
  await start(page);
  await tab(page, "Ichi").click();
  const divider = page.getByRole("slider", { name: "1 va 2-boʻlim orasidagi devorcha" });
  const at = await middle(divider);
  const touch = await page.context().newCDPSession(page);
  const send = (kind: "touchStart" | "touchMove" | "touchEnd", x = 0, y = 0) =>
    touch.send("Input.dispatchTouchEvent", { type: kind, touchPoints: kind === "touchEnd" ? [] : [{ x, y }] });
  await send("touchStart", at.x, at.y);
  for (let i = 1; i <= 10; i++) await send("touchMove", at.x + 2 * i, at.y + 6 * i);
  await send("touchEnd");
  await expect(field(page, "Ichki eni, mm")).not.toHaveValue("579");
  expect(await page.evaluate(() => [window.scrollY, document.querySelector('[role="tabpanel"]')!.scrollTop])).toEqual([0, 0]);
  await expect(page.locator("canvas")).toBeInViewport({ ratio: 0.9 });
});

test("without WebGL the drawing and the numbers still work", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return kind.startsWith("webgl") ? null : (original as (...args: unknown[]) => unknown).call(this, kind, ...rest);
    } as typeof original;
  });
  await start(page);
  await expect(page.getByText("Tekis chizma", { exact: true })).toBeVisible();
  await tab(page, "Ichi").click();
  const divider = page.getByRole("slider", { name: "1 va 2-boʻlim orasidagi devorcha" });
  const from = await middle(divider);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 12, from.y, { steps: 4 });
  await page.mouse.up();
  await expect(field(page, "Ichki eni, mm")).not.toHaveValue("579");
  await type(width(page), "2000");
  await expect(width(page)).toHaveValue(/^2\s000$/);
});

test("the changed design comes apart, part by part, with the price in sight", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await start(page);
  await tab(page, "Detallar").click();
  const stage = page.locator("[data-stage=ready], [data-stage=flat]");
  await expect(stage).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole("slider")).toHaveValue("100");

  // The bottom board follows the width: two sides of 16 mm stand outside of it.
  const bottom = page.locator("button[data-row]", { hasText: /^\d+Tagi/ });
  await expect(bottom).toContainText(/1\s768\s×/);
  await bottom.click();
  await expect(bottom).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("[data-card]")).toContainText("Kesish oʻlchami");
  const before = await total(page);
  await type(width(page), "2000");
  await expect(bottom).toContainText(/1\s968\s×/);
  await expect(bottom).toHaveAttribute("aria-expanded", "true");
  await expect.poll(() => total(page)).not.toBe(before);
  await expect(page.getByTestId("total")).toBeInViewport();
  await expect(button(page, "Buyurtma berish")).toBeInViewport();

  // The picture follows the list. Without WebGL it is a drawing, which counts nothing.
  const rows = await page.locator("button[data-row][aria-expanded]").count();
  const drawn = async () => {
    const counts = await page.locator("[data-stage]").getAttribute("data-counts");
    return counts ? Object.keys((JSON.parse(counts) as { parts: object }).parts).length : rows;
  };
  await expect.poll(drawn, { timeout: 30_000 }).toBe(rows);

  // The room is still there, with the same furniture.
  await tab(page, "Koʻrinishi").click();
  await expect(page.locator("[data-stage]")).toHaveCount(0);
  await expect(width(page)).toHaveValue(/^2\s000$/);
  // The list was scrolled down to its line; the next view starts from its top.
  expect(await page.evaluate(() => [window.scrollY, document.querySelector('[role="tabpanel"]')!.scrollTop])).toEqual([0, 0]);
});

test("a number on the picture opens its line, a fastener lights up", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await start(page, "/konstruktor/komod");
  await tab(page, "Detallar").click();
  const label = page.locator("[data-stage]:not([data-moving]) [data-label]").first();
  await expect(label).toBeVisible({ timeout: 60_000 });
  const no = await label.getAttribute("data-label");
  await label.click();
  await expect(page.locator(`button[data-row="${no}"]`)).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(`button[data-row="${no}"]`)).toBeInViewport();
  await page.getByText(/^[\d\s]+ ta mahkamlagich$/).click();
  const screw = page.locator("button[data-row][aria-pressed]").first();
  await screw.click();
  await expect(screw).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-card]")).toHaveCount(0);
  await expect(page.getByText("usta hali tasdiqlamagan")).toBeVisible();
});

test("all four views fit on the narrowest phone", async ({ page, isMobile }) => {
  test.skip(!isMobile);
  await page.setViewportSize({ width: 360, height: 640 });
  await start(page);
  for (const one of [tab(page, "Detallar"), button(page, "Ulashish")]) {
    const box = (await one.boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(360);
  }
  // The picture doesn't push the list off the screen.
  await tab(page, "Detallar").click();
  await expect(page.locator('button[data-row="2"]')).toBeInViewport({ ratio: 1, timeout: 30_000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});

test("another kind of furniture is one step away and the first one is kept", async ({ page }) => {
  await start(page);
  await type(width(page), "2000");
  await page.getByRole("button", { name: /Boshqa mebel$/ }).filter({ visible: true }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Oshxona" }).click();
  await expect(page).toHaveURL(/\/konstruktor\/oshxona$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Oshxona");
  await page.goBack();
  await expect(width(page)).toHaveValue(/^2\s000$/);
});

test("the picture that is pressed on the start page is what opens, one's own work comes first", async ({ page }) => {
  await page.goto("/konstruktor");
  await expect(heading(page, "Nima yigʻamiz?")).toBeVisible();
  const chest = page.getByRole("link", { name: /Komod/ });
  const from = amountIn((await chest.innerText()).match(/[\d\s]+soʻm/)![0]);
  await chest.click();
  await expect(page).toHaveURL(/\/konstruktor\/komod$/);
  await expect(width(page)).toHaveValue(/^1\s400$/, { timeout: 20_000 });
  await expect(page.getByTestId("total")).not.toHaveText(/^0/, { timeout: 20_000 });
  expect(await total(page)).toBeGreaterThanOrEqual(from);
  await type(width(page), "1300");
  await expect(width(page)).toHaveValue(/^1\s300$/);
  await page.goto("/konstruktor");
  await page.getByRole("link", { name: /Komod/ }).click();
  await expect(width(page)).toHaveValue(/^1\s300$/, { timeout: 20_000 });
  // It says why, and the pressed one is one step away with one's own work kept.
  await page.getByRole("button", { name: "Rasmdagini ochish" }).click();
  await expect(width(page)).toHaveValue(/^1\s400$/);
  await expect(page.getByRole("button", { name: "Rasmdagini ochish" })).toHaveCount(0);
  await page.getByRole("button", { name: "Variantlar" }).click();
  await expect(page.getByRole("textbox", { name: /Avvalgi ishim/ })).toBeVisible();
});

test("somebody stands beside the furniture in the sizes only, the help opens beside the work", async ({ page, context }) => {
  await start(page);
  await expect(page.getByTestId("person")).toHaveCount(0);
  await type(width(page), "2000");
  await tab(page, "Oʻlchamlar").click();
  await expect(page.getByTestId("person")).toContainText(/1\s700 mm/, { timeout: 20_000 });
  const opened = context.waitForEvent("page");
  await page.getByRole("link", { name: /Qanday oʻlchayman/ }).click();
  await expect(await opened).toHaveURL(/\/olchash$/);
  await expect(width(page)).toHaveValue(/^2\s000$/);
  await tab(page, "Ichi").click();
  await expect(page.getByTestId("person")).toHaveCount(0);
  await tab(page, "Koʻrinishi").click();
  await expect(page.getByRole("link", { name: /Yuzalarni solishtirish/ })).toHaveAttribute("target", "_blank");
});
