import type { Page } from "@playwright/test";
import { addItem, moveTo } from "../../src/features/xona/logic/place";
import { emptyPlan } from "../../src/features/xona/logic/start";
import type { Plan } from "../../src/lib/projects";
import { amountIn, button, expect, heading, test } from "./helpers";
import { PROJECTS, storage } from "./xona-data";

const KEY = "xonabop.projects.rooms.v1";
const field = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });
const body = (page: Page, n: number) => page.getByRole("button", { name: new RegExp(`^${n}\\. `) });
const kept = async (page: Page): Promise<Plan> => JSON.parse((await page.evaluate((key) => localStorage.getItem(key), KEY))!)[0];
const at = async (page: Page) => {
  const { items } = await kept(page);
  return { x: items[0]!.x, y: items[0]!.y, turn: items[0]!.turn };
};
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** The browser starts with these plans in it. */
const seed = (page: Page, plans: Plan[]) => page.addInitScript(([data]) => sessionStorage.getItem("seeded") ?? (Object.entries(data!).forEach(([key, value]) => localStorage.setItem(key, value)), sessionStorage.setItem("seeded", "1")), [storage(PROJECTS, plans)]);

/** A bare room with one chest of drawers in the middle of it, far from everything that could hold it. */
function lonely(): Plan {
  const { spec, selection } = PROJECTS[2]!;
  const room = { ...emptyPlan("Sinov"), id: "test", width: 5000, length: 5000, openings: [] };
  const added = addItem(room, "Komod", { spec, selection })!;
  return moveTo(added.plan, added.id, { x: 1800, y: 2000 });
}

test("dragging, arrow keys and a typed number put a piece in the same place, and undo takes each back", async ({ page }) => {
  await seed(page, [lonely()]);
  await page.goto("/xona");
  const piece = body(page, 1);
  await piece.click();
  await expect(field(page, "Chapda, mm")).toHaveValue(/^1\s800$/);
  const start = await at(page);
  const undo = page.getByRole("button", { name: "Orqaga qaytarish" }).filter({ visible: true });

  // One pixel of the picture in millimetres, from the piece itself.
  const box = (await piece.locator("rect[fill=transparent]").boundingBox())!;
  const u = PROJECTS[2]!.spec.width / box.width;
  const from = { x: box.x + box.width / 4, y: box.y + box.height / 2 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 200 / u, from.y, { steps: 4 });
  await page.mouse.move(from.x + 430 / u, from.y, { steps: 4 });
  await page.mouse.up();
  const dragged = await at(page);
  expect(dragged.x - start.x).toBeGreaterThan(350);
  expect(dragged.x - start.x).toBeLessThan(500);
  expect((dragged.x - start.x) % 10).toBe(0);
  expect(dragged.y).toBe(start.y);
  const left = await field(page, "Chapda, mm").inputValue();
  expect(Number(left.replace(/\s/g, ""))).toBe(1800 + dragged.x - start.x);

  await undo.click();
  await expect(field(page, "Chapda, mm")).toHaveValue(/^1\s800$/);
  expect(await at(page)).toEqual(start);

  await field(page, "Chapda, mm").fill(left);
  await field(page, "Chapda, mm").press("Enter");
  await expect.poll(() => at(page)).toEqual(dragged);
  await undo.click();
  await expect.poll(() => at(page)).toEqual(start);

  await piece.focus();
  const by = dragged.x - start.x;
  for (let i = 0; i < Math.floor(by / 100); i++) await page.keyboard.press("Shift+ArrowRight");
  for (let i = 0; i < (by % 100) / 10; i++) await page.keyboard.press("ArrowRight");
  await expect.poll(() => at(page)).toEqual(dragged);
  // Every press is a step of its own.
  for (let i = 0; i < Math.floor(by / 100) + (by % 100) / 10; i++) await undo.click();
  await expect.poll(() => at(page)).toEqual(start);

  // What is kept is what is seen after a reload.
  await page.reload();
  await body(page, 1).click();
  await expect(field(page, "Chapda, mm")).toHaveValue(/^1\s800$/);
});

test("says what is wrong, shows it and finds a place", async ({ page }) => {
  await page.goto("/xona?reja=namuna");
  await expect(heading(page, "Hammasi sigʻadi")).toBeVisible();
  await body(page, 2).focus();
  for (let i = 0; i < 11; i++) await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("Escape");
  await expect(heading(page, "1 ta xato")).toBeVisible();
  await expect(page.getByRole("button", { name: "Yozuv stoli eshik yoʻlida turibdi" })).toBeVisible();
  await page.getByRole("button", { name: "Yozuv stoli: boʻsh joy topish" }).click();
  await expect(heading(page, "Hammasi sigʻadi")).toBeVisible();

  // A passage under 600 mm is a warning, not an error.
  await body(page, 4).focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("Escape");
  await expect(heading(page, "1 ta ogohlantirish")).toBeVisible();
  await expect(page.getByRole("main").getByRole("button", { name: /oldi tor: 450\smm/ })).toBeVisible();
});

test("an empty room is furnished with one tap and printed on one A4 at a round scale", async ({ page }) => {
  await page.goto("/xona?reja=yangi");
  await expect(heading(page, "Nima turadi?")).toBeVisible();
  // Nothing is kept before something is done.
  expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toBeNull();
  await button(page, "Shkaf").click();
  await button(page, "Tayyor").click();
  await expect(page.getByTestId("room-total")).not.toHaveText(/^0/);
  await expect(page.getByTestId("room-total")).not.toHaveCSS("opacity", "0.45");
  const total = amountIn(await page.getByTestId("room-total").innerText());
  expect(total).toBeGreaterThan(1_000_000);

  await page.emulateMedia({ media: "print" });
  const sheet = page.locator(".room-sheet");
  await expect(sheet).toBeVisible();
  await expect(page.getByRole("main")).toBeHidden();
  await expect(sheet).toContainText(/Masshtab 1:\d+/);
  await expect(sheet).toContainText("namuna narx");
  expect((await sheet.innerText()).replace(/\s/g, "")).toContain(String(total));
  const scale = Number((await sheet.innerText()).match(/Masshtab 1:(\d+)/)![1]);
  // The inside of the room is 4200 mm wide, so on paper it is 4200 / scale millimetres.
  const line = await sheet.locator("svg").first().evaluate((svg: SVGSVGElement) => (4200 / svg.viewBox.baseVal.width) * svg.getBoundingClientRect().width);
  expect((line * 25.4) / 96).toBeCloseTo(4200 / scale, 0);
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
  expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
});

test("a piece goes to the constructor and comes back with its new size and price", async ({ page }) => {
  await page.goto("/xona?reja=namuna");
  await body(page, 1).click();
  await page.getByRole("link", { name: "Konstruktorda ochish" }).click();
  await expect(page).toHaveURL(/\/konstruktor\/shkaf/);
  const width = field(page, "Eni, mm");
  await expect(width).toHaveValue(/^2\s200$/, { timeout: 20_000 });
  await width.fill("1900");
  await width.press("Enter");
  await expect(page.getByTestId("total")).not.toHaveCSS("opacity", "0.45");
  await expect.poll(async () => amountIn(await page.getByTestId("total").innerText())).not.toBe(7_293_084);
  const price = amountIn(await page.getByTestId("total").innerText());
  expect(await sideways(page)).toBeLessThanOrEqual(0);

  await page.getByRole("link", { name: "Xonaga qaytish" }).click();
  await expect(page).toHaveURL(/\/xona$/);
  await expect(page.getByText(/Shkaf konstruktordagidek yangilandi: 1\s900 × 2\s300 × 600/)).toBeVisible();
  await body(page, 1).click();
  await expect(page.getByRole("region", { name: "Shkaf" })).toContainText(/1\s900 × 2\s300 × 600/);
  await expect.poll(async () => amountIn(await page.getByRole("region", { name: "Shkaf" }).innerText())).toBe(price);
});

test("without WebGL the plan works and 3D says so", async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return kind.startsWith("webgl") ? null : (real as (...all: unknown[]) => unknown).call(this, kind, ...rest);
    } as typeof real;
  });
  await page.goto("/xona?reja=namuna");
  await page.getByRole("tab", { name: "3D" }).click();
  await expect(page.getByText("Bu qurilmada 3D ochilmadi. Reja toʻliq ishlaydi.")).toBeVisible();
  await page.getByRole("tab", { name: "Reja" }).click();
  await body(page, 2).click();
  await field(page, "Chapda, mm").fill("900");
  await field(page, "Chapda, mm").press("Enter");
  await expect(field(page, "Chapda, mm")).toHaveValue("900");
});

test("the 3D view is drawn", async ({ page }) => {
  await page.goto("/xona?reja=namuna");
  await page.getByRole("tab", { name: "3D" }).click();
  await expect(page.locator("canvas[data-settled]")).toBeVisible({ timeout: 75_000 });
  await expect(page.getByText("3D tasvir", { exact: true })).toBeVisible();
});

test("damaged data does not break the page", async ({ page }) => {
  await page.addInitScript((key) => localStorage.setItem(key, '[{"id":1},"x"]'), KEY);
  await page.goto("/xona");
  await expect(heading(page, "Nima turadi?")).toBeVisible();
});

test("fits every width from 360 to 1440", async ({ page }) => {
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/xona?reja=namuna");
    await expect(page.getByTestId("plan").locator("[data-body]")).toHaveCount(4);
    expect(await sideways(page), `${width}`).toBeLessThanOrEqual(0);
  }
});
