import type { Page } from "@playwright/test";
import { formatNumber } from "../../src/lib/format";
import { amountIn, button, expect, heading, test } from "./helpers";

/* The maker's cabinet with the six sample orders that the maker adds by hand. */

const isPhone = (page: Page) => page.viewportSize()!.width < 1024;

async function addSamples(page: Page) {
  await page.goto("/usta");
  await button(page, "Namuna buyurtmalar qoʻshish").click();
  await expect(heading(page, "Navbatdagi ishlar")).toBeVisible({ timeout: 30_000 });
}
const orders = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("xonabop.demo.orders")!) as { id: string; number: string; status: string; quote: { total: number }; customer: { name: string }; spec: { width: number } }[]);
const statusOf = async (page: Page, number: string) => (await orders(page)).find((order) => order.number === number)!.status;
const card = (page: Page, number: string) => page.getByTestId("board-card").filter({ hasText: number }).locator("visible=true");

test("the board moves an order with a mouse or a thumb, and takes it back", async ({ page }) => {
  await addSamples(page);
  await page.goto("/usta/buyurtmalar");
  if (isPhone(page)) {
    await page.getByRole("group", { name: "Bosqichlar" }).getByRole("button", { name: /Yigʻildi/ }).click();
    await card(page, "X-1002").getByRole("button", { name: "Yoʻlda deb belgilash" }).click();
  } else {
    const from = (await card(page, "X-1002").boundingBox())!;
    const to = (await page.locator('section[data-lane="delivering"]').boundingBox())!;
    await page.mouse.move(from.x + 40, from.y + 40);
    await page.mouse.down();
    await page.mouse.move(to.x + 60, to.y + 120, { steps: 8 });
    await page.mouse.up();
  }
  await expect.poll(() => statusOf(page, "X-1002")).toBe("delivering");
  await button(page, "Qaytarish").locator("visible=true").click();
  await expect.poll(() => statusOf(page, "X-1002")).toBe("assembled");
});

test("the board works from the keyboard and never cuts what is not measured", async ({ page }) => {
  await addSamples(page);
  await page.goto("/usta/buyurtmalar");
  if (isPhone(page)) await page.getByRole("group", { name: "Bosqichlar" }).getByRole("button", { name: /Yigʻildi/ }).press("Enter");
  await card(page, "X-1002").getByRole("button", { name: /Yoʻlda deb belgilash|Yoʻlga chiqdi/ }).press("Enter");
  await expect.poll(() => statusOf(page, "X-1002")).toBe("delivering");
  if (isPhone(page)) return;
  const from = (await card(page, "X-1005").boundingBox())!;
  const to = (await page.locator('section[data-lane="cut"]').boundingBox())!;
  await page.mouse.move(from.x + 40, from.y + 40);
  await page.mouse.down();
  await page.mouse.move(to.x + 60, to.y + 120, { steps: 8 });
  await page.mouse.up();
  expect(await statusOf(page, "X-1005")).toBe("accepted");
});

test("two windows: the later one is told, nothing is lost", async ({ page, context }) => {
  // This window never hears of a change, like one that slept in a pocket.
  await page.addInitScript(() => {
    const listen = window.addEventListener.bind(window) as (...args: unknown[]) => void;
    window.addEventListener = (...args: unknown[]) => (args[0] === "storage" ? undefined : listen(...args));
  });
  await addSamples(page);
  const id = (await orders(page)).find(({ number }) => number === "X-1006")!.id;
  await page.goto(`/usta/buyurtma/${id}`);
  await expect(button(page, "Qabul qilish")).toBeEnabled();
  const other = await context.newPage();
  await other.goto(`/usta/buyurtma/${id}`);
  await button(other, "Qabul qilish").click();
  await button(other, "Kesildi deb belgilash").click();
  await expect(button(other, "Yigʻildi deb belgilash")).toBeVisible();

  await button(page, "Qabul qilish").click();
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
  expect(await statusOf(page, "X-1006")).toBe("cut");
  await expect(button(page, "Yigʻildi deb belgilash")).toBeVisible();
});

test("joint cutting takes a shelf piece, saves a sheet and puts the new offcuts away", async ({ page }) => {
  await addSamples(page);
  await page.goto("/usta/qoldiqlar");
  await button(page, "Qoldiq qoʻshish").click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Material").selectOption({ label: "Yogʻoch naqshli LDSP" });
  await form.getByLabel("A, naqsh boʻylab").fill("2300");
  await form.getByLabel("B, koʻndalang").fill("800");
  await button(page, "Saqlash").click();
  await expect(page.getByRole("button", { name: /Tuzatish: 2\s300 × 800/ })).toBeVisible();

  await page.goto("/usta/kesish");
  for (const number of ["X-1003", "X-1004"]) await page.getByRole("checkbox", { name: new RegExp(number) }).check();
  const figures = page.locator("dl").first();
  await expect(figures).toContainText("Ombordagi qoldiq bilan");
  const [alone, joined, withShelf] = (await figures.locator("dd").allInnerTexts()).map((text) => parseInt(text, 10)) as [number, number, number];
  expect(joined).toBeLessThanOrEqual(alone);
  expect(withShelf).toBeLessThan(joined);
  await expect(page.locator('[data-sheet]:not([data-sheet*="shelf"])')).toHaveCount(withShelf);
  await expect(page.locator('[data-sheet*="shelf"]')).toHaveCount(1);

  // One press back: both orders and the shelf.
  await button(page, "Kesildi deb belgilash").locator("visible=true").click();
  await expect(page.getByText(/Kesildi: X-100\d, X-100\d/)).toBeVisible();
  await button(page, "Qaytarish").click();
  await expect(figures).toContainText("Ombordagi qoldiq bilan");
  await expect(figures.locator("dd").last()).toContainText(String(withShelf));
  expect([await statusOf(page, "X-1003"), await statusOf(page, "X-1004")]).toEqual(["accepted", "accepted"]);

  await button(page, "Kesildi deb belgilash").locator("visible=true").click();
  await expect(page.getByText(/Kesildi: X-100\d, X-100\d/)).toBeVisible();
  await expect(page.getByRole("link", { name: "X-1005: oʻlchamni yozish" })).toBeVisible();
  expect([await statusOf(page, "X-1003"), await statusOf(page, "X-1004")]).toEqual(["cut", "cut"]);
  await page.goto("/usta/qoldiqlar");
  await expect(page.getByRole("button", { name: /^Tuzatish/ }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Tuzatish: 2\s300 × 800/ })).toHaveCount(0);
});

test("a piece used from the shelf leaves it and can be put back", async ({ page }) => {
  await page.goto("/usta/qoldiqlar");
  await page.evaluate(() => localStorage.setItem("xonabop.demo.remnants", JSON.stringify([{ id: "a", material: "ldsp-white", a: 1400, b: 900, qty: 2, note: "", createdAt: new Date().toISOString() }])));
  await page.reload();
  const kept = () => page.evaluate(() => (JSON.parse(localStorage.getItem("xonabop.demo.remnants") ?? "[]") as { qty: number }[]).reduce((sum, { qty }) => sum + qty, 0));
  const use = page.getByRole("button", { name: /ishlatildi: 1/i });
  await use.click();
  await expect.poll(kept).toBe(1);
  await use.click();
  await expect(heading(page, "Omborda qoldiq yoʻq")).toBeVisible();
  await button(page, "Qaytarish").click();
  await expect.poll(kept).toBe(1);
  await expect(use).toBeVisible();
});

test("the calendar gives waiting work a day and takes it back", async ({ page }) => {
  await addSamples(page);
  await page.goto("/usta/kalendar");
  if (isPhone(page)) await page.getByRole("button", { name: /kun kutmoqda/ }).click();
  await page.getByRole("button", { name: /X-1004.*Yetkazish/ }).locator("visible=true").click();
  const day = await page.evaluate(() => new Date(Date.now() + 5 * 3_600_000 + 2 * 86_400_000).toISOString().slice(0, 10));
  await page.getByRole("dialog").getByLabel("Kun").fill(day);
  await page.getByRole("dialog").getByLabel("Soat").fill("11:30");
  await button(page, "Saqlash").click();
  const cell = page.locator(`[data-day="${day}"]`).locator("visible=true");
  await expect(cell).toContainText("11:30");
  await cell.getByRole("button", { name: /11:30/ }).click();
  await button(page, "Oʻchirish").click();
  await expect(cell.filter({ hasText: "11:30" })).toHaveCount(0);
  await button(page, "Qaytarish").click();
  await expect(cell).toContainText("11:30");
});

test("the printed set, the table and the fastener rules agree", async ({ page }) => {
  await addSamples(page);
  const { id } = (await orders(page)).find(({ number }) => number === "X-1004")!;
  await page.goto(`/usta/buyurtma/${id}`);
  await expect(heading(page, "Detallar roʻyxati")).toBeVisible();
  const said = await page.getByRole("main").innerText();
  await page.goto(`/usta/buyurtma/${id}/hujjatlar`);
  await expect(page.locator("[data-part-row]").first()).toBeAttached();
  const rows = await page.locator("[data-part-row]").count();
  expect(said).toMatch(new RegExp(`${rows} xil`));
  await expect(page.getByRole("main")).toContainText("tasdiqlanmagan");
  // The general drawing and the fastener list say the same about the rules, before and after.
  const note = page.locator("#general text", { hasText: "usta hali tasdiqlamagan" });
  await expect(note).toHaveCount(1);
  await expect(page.locator("#hardware")).toContainText("tasdiqlanmagan");

  await page.goto("/usta/qoidalar");
  await page.getByRole("switch", { name: "Qoidalarni tasdiqlayman" }).click();
  await expect(page.getByRole("switch")).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: /^Mixlar orasi.*koʻpaytirish/ }).click();
  await expect(page.getByText("Saqlandi", { exact: true })).toBeVisible();
  await page.goto(`/usta/buyurtma/${id}`);
  await expect(heading(page, "Detallar roʻyxati")).toBeVisible();
  await expect(page.getByText("tasdiqlanmagan")).toHaveCount(0);
  await page.goto(`/usta/buyurtma/${id}/hujjatlar`);
  await expect(page.locator("#hardware")).toBeAttached();
  await expect(page.locator("#hardware")).not.toContainText("tasdiqlanmagan");
  await expect(note).toHaveCount(0);
});

test("the A4 set: one general drawing on its side, numbered pages, nothing cut off", async ({ page }) => {
  await addSamples(page);
  const { id } = (await orders(page)).find(({ number }) => number === "X-1003")!;
  const docs = `/usta/buyurtma/${id}/hujjatlar`;
  const print = page.getByRole("button", { name: "Chop etish yoki PDF" });
  await page.goto(docs);
  await expect(print).toBeEnabled({ timeout: 30_000 });
  const pages = page.locator("[data-document-page]");
  const count = await pages.count();
  await expect(page.getByRole("status").filter({ hasText: "varaq" })).toHaveText(`${count} varaq, A4`);
  for (const view of ["front", "inside", "cut", "above"]) await expect(page.locator(`#general [data-view=${view}]`)).toHaveCount(1);
  await expect(page.locator("#general")).toContainText(`2 / ${count}`);
  await expect(pages.last()).toContainText(new RegExp(`oʻzgarish 0.*${count} / ${count}-varaq`));

  // "Detal chizmalari" leads to a drawing, not to the table of what has none.
  const link = page.getByRole("link", { name: /^Detal chizmalari/ });
  await expect(page.locator((await link.getAttribute("href"))!).locator("[data-drawing]").first()).toBeAttached();

  // The list sends the reader to the page where the part really is.
  for (const cell of await page.locator("[data-drawn-on]").all()) {
    const [no, at] = [await cell.getAttribute("data-drawn-on"), (await cell.textContent())!];
    if (at === "–") continue;
    await expect(pages.nth(parseInt(at) - 1).locator(`[id="part-${no}"], [data-plain-row="${no}"]`).first()).toBeAttached();
  }
  // Nothing is cut off, on any page.
  const cut = () => [...document.querySelectorAll(".a4-table :is(td, th), .a4-piece, .a4-piece h3, .a4-line")].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2).length;
  expect(await page.evaluate(cut)).toBe(0);
  if (isPhone(page)) {
    // A page fits the screen, and one tap makes its letters large enough to read.
    await page.getByRole("button", { name: "Kattalashtirish" }).nth(1).click();
    expect((await page.locator("#general").boundingBox())!.width).toBeGreaterThan(1000);
    await page.getByRole("button", { name: "Kichraytirish" }).click();
  }
  await expect(page.locator("[data-offcut]").first()).toBeAttached();
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
  const sizes = [...pdf.matchAll(/\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]/g)].map(([, w, h]) => Number(w) > Number(h));
  expect(sizes).toHaveLength(count);
  expect(sizes.filter(Boolean)).toHaveLength(1);
  expect(sizes[1]).toBe(true);

});

test("measuring for the first time is not a change of the drawings, measuring again is", async ({ page }) => {
  await addSamples(page);
  const { id } = (await orders(page)).find(({ number }) => number === "X-1005")!;
  const print = page.getByRole("button", { name: "Chop etish yoki PDF" });
  const cover = page.locator("#cover");
  const printed = async (revision: number, width: string) => {
    await page.goto(`/usta/buyurtma/${id}/hujjatlar`);
    await expect(print).toBeEnabled({ timeout: 30_000 });
    await expect(cover).toContainText(`oʻzgarish ${revision} ·`);
    await expect(cover).toContainText(`${width} × `);
    await page.goto(`/usta/buyurtma/${id}`);
  };
  await page.goto(`/usta/buyurtma/${id}`);
  for (const [name, value] of [["Pastda", "2705"], ["Tepada", "2705"], ["Chapda", "2550"], ["Oʻngda", "2550"], ["Joyning chuqurligi", "620"], ["Shift balandligi", "2700"]] as const)
    await page.getByLabel(name).fill(value);
  for (const [i, value] of ["2705", "2550"].entries()) await page.getByLabel("Oʻrtada").nth(i).fill(value);
  await button(page, "Yakuniy oʻlchamni saqlash").click();
  const again = button(page, "Oʻlchamni tuzatish");
  await expect(again).toBeVisible();
  const { width } = (await orders(page)).find((order) => order.id === id)!.spec;
  await printed(0, formatNumber(width));
  await again.click();
  await page.getByRole("group", { name: "Shkafning yakuniy oʻlchami" }).getByLabel("Eni").fill(String(width - 40));
  await button(page, "Yakuniy oʻlchamni saqlash").click();
  await expect(again).toBeVisible();
  await printed(1, formatNumber(width - 40));
});

test("one or two orders stand in a low scene, and all of today's work is on the first screen", async ({ page }) => {
  await addSamples(page);
  const scene = page.locator("[data-scene]");
  await expect(scene).toHaveAttribute("data-scene", "full");
  const full = (await scene.boundingBox())!.height;
  await page.evaluate(() => {
    const key = "xonabop.demo.orders";
    const all = JSON.parse(localStorage.getItem(key)!) as { number: string }[];
    localStorage.setItem(key, JSON.stringify(all.filter(({ number }) => ["X-1003", "X-1006"].includes(number))));
    localStorage.removeItem("xonabop.demo.events");
  });
  await page.reload();
  await expect(scene).toHaveAttribute("data-scene", "low");
  expect((await scene.boundingBox())!.height).toBeLessThan(full * 0.62);
  await expect(button(page, "Qabul qilish")).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("main").getByRole("link", { name: "Kesish sxemasi" })).toBeInViewport({ ratio: 1 });
});

test("the report is exactly the sum of the accepted orders, and a customer is found by phone", async ({ page }) => {
  await addSamples(page);
  const all = await orders(page);
  const sum = (list: typeof all) => list.reduce((money, order) => money + order.quote.total, 0);
  const waiting = all.filter(({ status }) => status === "new");
  expect(waiting.length).toBeGreaterThan(0);
  await page.goto("/usta/hisobot");
  await expect(page.locator("dl")).toBeVisible();
  // The sum holds what the maker agreed to; a request without an answer stands beside it.
  const figures = await page.locator("dl").innerText();
  expect(amountIn(figures)).toBe(sum(all) - sum(waiting));
  expect(amountIn(figures.slice(figures.indexOf("Javob kutmoqda") + 20))).toBe(sum(waiting));
  await page.goto("/usta/mijozlar");
  await page.getByRole("searchbox").fill("000 00 04");
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Nodira, namuna"]);
});

test("the maker's own page is kept with its colour and samples", async ({ page }) => {
  await page.goto("/usta/sahifa");
  await page.getByLabel("Sarlavha").fill("Oshxona va shkaf");
  await page.locator('label[title="Koʻk"]').click();
  await page.getByRole("checkbox", { name: /Mat yashil oshxona/ }).check();
  await button(page, "Saqlash").click();
  await expect(page.getByText("Saqlandi", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Sarlavha")).toHaveValue("Oshxona va shkaf");
  await expect(page.getByRole("radio", { name: "Koʻk" })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: /Mat yashil oshxona/ })).toBeChecked();
});

test("the order opens in the exploded view with its own number and sheets", async ({ page }) => {
  await addSamples(page);
  const { id } = (await orders(page)).find(({ number }) => number === "X-1004")!;
  await page.goto(`/usta/buyurtma/${id}/detallar`);
  await expect(page.locator("[data-explode]")).toBeVisible({ timeout: 30_000 });
  const rows = await page.locator("[data-explode] button[data-row]").count();
  await page.getByRole("link", { name: /X-1004/ }).first().click();
  await expect(page.getByRole("main")).toContainText(`${rows} xil`);
});

const PAGES = ["", "/buyurtmalar", "/kalendar", "/kesish", "/qoldiqlar", "/narxlar", "/qoidalar", "/mijozlar", "/hisobot", "/sahifa", "/havola"];
for (const full of [false, true])
  test(`no page of the ${full ? "full" : "empty"} cabinet is wider than its screen`, async ({ page }) => {
    const paths = PAGES.map((path) => `/usta${path}`);
    if (full) {
      await addSamples(page);
      const { id } = (await orders(page)).find(({ number }) => number === "X-1004")!;
      paths.push(`/usta/buyurtma/${id}`, `/usta/buyurtma/${id}/hujjatlar`, `/usta/buyurtma/${id}/yorliqlar`);
    }
    for (const path of paths) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      for (const width of isPhone(page) ? [360, 390, 430] : [768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${path} at ${width}`).toBeLessThanOrEqual(0);
      }
    }
  });

test("/admin does not exist in production without a login", async ({ request }) => {
  const answer = await request.get("/admin");
  expect(answer.status()).toBe(404);
  const html = await answer.text();
  for (const secret of ["Sayt egasi", "Soʻrovlar"]) expect(html).not.toContain(`>${secret}<`);
});
