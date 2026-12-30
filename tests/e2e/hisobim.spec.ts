import type { Page } from "@playwright/test";
import { amountIn, button, expect, heading, placeOrder, test } from "./helpers";
import { storage } from "./xona-data";

const seed = (page: Page, data: Record<string, string> = storage()) => page.addInitScript(([all]) => sessionStorage.getItem("seeded") ?? (Object.entries(all!).forEach(([key, value]) => localStorage.setItem(key, value)), sessionStorage.setItem("seeded", "1")), [data]);
const names = (page: Page) => page.getByRole("button", { name: /ni tanlash$/ }).evaluateAll((all) => all.map((one) => one.getAttribute("aria-label")!.replace("ni tanlash", "")));
const amount = async (page: Page, id: string) => amountIn(await page.getByTestId(id).innerText());
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test("the comparison has the constructor's own sizes and prices, drawn at one scale", async ({ page }) => {
  await seed(page);
  await page.goto("/hisobim");
  for (const name of ["Yotoqxona shkafi", "Yashil variant", "Komod"]) await page.getByRole("checkbox", { name: new RegExp(`^${name}`) }).check();
  // A fourth one is refused with a reason.
  await page.getByRole("checkbox", { name: /^Yozuv stoli/ }).click();
  await expect(page.getByText("Bir vaqtda 3 tasi taqqoslanadi.")).toBeVisible();
  const table = page.getByRole("table");
  const prices: number[] = [];
  for (const i of [0, 1, 2]) {
    await expect.poll(() => amount(page, `compare-${i}`)).toBeGreaterThan(1_000_000);
    prices.push(await amount(page, `compare-${i}`));
  }
  const scales = await table.locator("thead tr:first-child svg").evaluateAll((all) => all.map((svg) => svg.getBoundingClientRect().width / (svg as SVGSVGElement).viewBox.baseVal.width));
  expect(scales).toHaveLength(3);
  for (const scale of scales) expect(scale / scales[0]!).toBeCloseTo(1, 2);

  for (const [i, name, size, width] of [[0, "Yotoqxona shkafi", "2 200 × 2 300 × 600", "2200"], [1, "Yashil variant", "2 400 × 2 400 × 600", "2400"]] as const) {
    await expect(table).toContainText(size);
    await page.goto("/hisobim");
    await page.getByRole("button", { name: `${name}ni tanlash` }).click();
    await expect.poll(() => amount(page, "piece-total")).toBe(prices[i]);
    await page.getByRole("link", { name: "Konstruktorda ochish", exact: true }).click();
    await expect(page).toHaveURL(/\/konstruktor\/shkaf/);
    await expect.poll(async () => amountIn(await page.getByTestId("total").innerText()), { timeout: 20_000 }).toBe(prices[i]);
    await expect(page.getByRole("textbox", { name: "Eni, mm", exact: true })).toHaveValue(new RegExp(`^${width.replace(/(?=\d{3}$)/, "\\s")}$`));
    await page.goto("/hisobim");
    for (const other of ["Yotoqxona shkafi", "Yashil variant"]) await page.getByRole("checkbox", { name: new RegExp(`^${other}`) }).check();
  }
});

test("a piece is renamed, copied, deleted and brought back", async ({ page }) => {
  await seed(page);
  await page.goto("/hisobim");
  await page.getByRole("button", { name: "Yashil variantni tanlash" }).click();
  await page.getByRole("textbox", { name: "Nomi" }).fill("Mehmonxona shkafi");
  await page.getByRole("textbox", { name: "Nomi" }).press("Enter");
  await expect.poll(() => names(page)).toEqual(["Yotoqxona shkafi", "Mehmonxona shkafi", "Komod", "Yozuv stoli", "TV devor"]);
  await button(page, "Nusxa olish").click();
  await expect.poll(() => names(page)).toEqual(["Yotoqxona shkafi", "Mehmonxona shkafi", "Mehmonxona shkafi, nusxa", "Komod", "Yozuv stoli", "TV devor"]);
  const piece = page.getByRole("region", { name: "Mehmonxona shkafi, nusxa" });
  await piece.getByRole("button", { name: "Oʻchirish" }).click();
  await expect(page.getByText("Mehmonxona shkafi, nusxa oʻchirildi.")).toBeVisible();
  expect(await names(page)).toHaveLength(5);
  await button(page, "Qaytarish").click();
  await expect.poll(() => names(page)).toHaveLength(6);
  await page.reload();
  await expect.poll(async () => (await names(page))[2]).toBe("Mehmonxona shkafi, nusxa");
});

test("two orders placed one after another are both here, and one from another device comes by its link", async ({ page }) => {
  const first = await placeOrder(page);
  const second = await placeOrder(page);
  expect(second.link).not.toBe(first.link);
  await page.goto("/hisobim");
  // Who has an order sees first how it is doing.
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Shkaf buyurtmangiz yuborildi");
  await expect(page.getByText(`Buyurtma ${second.number}`, { exact: true })).toBeVisible();
  for (const { number, price, link } of [first, second]) {
    const row = page.getByRole("listitem").filter({ has: page.getByRole("link", { name: `${number}: Batafsil` }) });
    await expect(row).toContainText("Yuborildi");
    expect(amountIn(await row.innerText())).toBe(price);
    await expect(row.getByRole("link")).toHaveAttribute("href", link);
  }
  // Both links are kept, not only the last one.
  const tokens = await page.evaluate(() => JSON.parse(localStorage.getItem("xonabop.last-order.all.v1")!).map((one: { token: string }) => `/b/${one.token}`));
  expect(tokens.sort()).toEqual([first.link, second.link].sort());

  await page.getByText("Buyurtma boshqa qurilmada berilganmi?").click();
  const link = page.getByRole("textbox", { name: "Buyurtma havolasi" });
  await link.fill("https://xonabop.uz/katalog");
  await button(page, "Qoʻshish").click();
  await expect(page.getByText("Bu buyurtma havolasi emas.", { exact: false })).toBeVisible();
  await link.fill(`https://xonabop.uz${first.link}`);
  await button(page, "Qoʻshish").click();
  await expect(page.getByText(`${first.number} qoʻshildi.`)).toBeVisible();
  await expect(page.getByRole("link", { name: /Batafsil$/ })).toHaveCount(2);
  await page.getByRole("link", { name: `${first.number}: Batafsil` }).click();
  await expect(heading(page, `Buyurtma ${first.number}`)).toBeVisible();
});

test("a saved piece is put into a room, and a deleted room comes back", async ({ page }) => {
  await seed(page);
  await page.goto("/hisobim");
  await page.getByRole("button", { name: "Komodni tanlash" }).click();
  await page.getByRole("link", { name: "Xonaga qoʻyish" }).click();
  await expect(page).toHaveURL(/\/xona$/);
  await expect(page.getByRole("region", { name: "Komod" })).toContainText("1 400 × 850 × 450");
  await page.goto("/hisobim");
  const rooms = page.getByRole("region", { name: "Xona rejalarim" });
  await expect(rooms).toContainText("4 ta mebel va karavot");
  await rooms.getByRole("button", { name: "Mehmonxona rejasini oʻchirish" }).click();
  await expect(rooms.getByRole("link", { name: "Mehmonxona rejasini ochish" })).toHaveCount(0);
  await rooms.getByRole("button", { name: "Qaytarish" }).click();
  await rooms.getByRole("link", { name: "Mehmonxona rejasini ochish" }).click();
  await expect(page.getByRole("textbox", { name: "Reja nomi" })).toHaveValue("Mehmonxona");
});

test("an empty account offers a start and says where things are kept", async ({ page }) => {
  await page.goto("/hisobim");
  await expect(heading(page, "Nimadan boshlaymiz?")).toBeVisible();
  await expect(page.getByText("Hammasi shu brauzerda saqlanadi", { exact: false })).toBeVisible();
  await expect(page.getByText("Shu brauzerdan hali buyurtma berilmagan.")).toBeVisible();
  await page.getByRole("link", { name: /^Komod/ }).click();
  await expect(page).toHaveURL(/\/konstruktor\/komod/);
});

test("damaged data does not hide what is whole", async ({ page }) => {
  const good = JSON.parse(storage()["xonabop.projects.v2"]!)[0];
  await seed(page, { "xonabop.projects.v2": JSON.stringify([{ id: 1 }, good, "x"]), "xonabop.projects.rooms.v1": "{", "xonabop.last-order.all.v1": "[1]" });
  await page.goto("/hisobim");
  await expect.poll(() => names(page)).toEqual(["Yotoqxona shkafi"]);
  await expect(page.getByText("Mebel xonangizga sigʻadimi?", { exact: false })).toBeVisible();
});

test("fits every width from 360 to 1440, full and empty", async ({ page }) => {
  for (const full of [false, true]) {
    if (full) await page.evaluate((all) => Object.entries(all).forEach(([key, value]) => localStorage.setItem(key, value)), storage());
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/hisobim");
      await expect(heading(page, full ? "Mebellarim" : "Nimadan boshlaymiz?")).toBeVisible();
      expect(await sideways(page), `${width}, ${full ? "full" : "empty"}`).toBeLessThanOrEqual(0);
    }
  }
});

test("the panel under the wall is about a piece that can be seen on it", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phones only");
  await seed(page);
  await page.goto("/hisobim");
  await expect(page.getByRole("region", { name: "Yotoqxona shkafi" })).toBeVisible();
  const wall = page.getByRole("button", { name: "TV devorni tanlash" }).locator("xpath=ancestor::ul/../..");
  await wall.evaluate((row) => row.scrollTo({ left: row.scrollWidth }));
  await expect(page.getByRole("region", { name: "TV devor" })).toBeVisible();
  await expect(page.getByRole("button", { name: "TV devorni tanlash" })).toHaveAttribute("aria-pressed", "true");
});

test("an order opens with its picture, whose doors open and close", async ({ page }) => {
  await placeOrder(page);
  await page.goto("/hisobim");
  const picture = page.getByRole("group", { name: /xonada$/ });
  await expect(picture).toBeVisible();
  await expect(picture).toContainText("3D tasvir");
  await button(page, "Eshikni ochish").click();
  await button(page, "Eshikni yopish").click();
  await expect(button(page, "Eshikni ochish")).toBeVisible();
});

test("on a phone two marked pieces are one tap away from their comparison", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phones only");
  await seed(page);
  await page.goto("/hisobim");
  await page.getByRole("checkbox").nth(0).check();
  await page.getByRole("checkbox").nth(1).check();
  const link = page.getByRole("link", { name: "Yonma-yon koʻrish" });
  await expect(link).toBeInViewport();
  await link.click();
  await expect(heading(page, "Yonma-yon")).toBeInViewport();
});
