import { amountIn, button, expect, fillSizes, fillUntilSubmit, heading, openInCabinet, placeOrder, stepTab, submitOrder, test } from "./helpers";

/* What the customer agreed to is what the maker gets. */

const firstWidth = "Joyning eni: pastda";

test("sizes changed after the confirmation cannot be ordered unconfirmed", async ({ page }) => {
  await fillUntilSubmit(page);
  await stepTab(page, "Oʻlcham").click();
  await page.getByRole("textbox", { name: firstWidth, exact: true }).fill("1200");
  // The phone's back button returns to the last step, past the confirmation.
  await page.goBack();
  await page.waitForTimeout(500);
  const submit = button(page, "Buyurtma berish");
  if (await submit.isVisible()) await submit.click();
  await page.waitForTimeout(1500);
  expect(page.url(), "no order without a new confirmation").toContain("/demo");
});

test("example sizes cannot be ordered", async ({ page }) => {
  await fillUntilSubmit(page);
  await stepTab(page, "Oʻlcham").click();
  await fillSizes(page, { widths: ["", "", ""], heights: ["", "", ""], ceiling: "" });
  await page.goBack();
  await page.waitForTimeout(500);
  const submit = button(page, "Buyurtma berish");
  if (await submit.isVisible()) await submit.click();
  await page.waitForTimeout(1500);
  expect(page.url(), "nobody measured this wardrobe").toContain("/demo");
});

test("an order from a second tab is not swallowed by the first one", async ({ page, context }) => {
  await fillUntilSubmit(page);
  await expect.poll(() => page.evaluate(() => JSON.stringify(localStorage))).toContain("12-xonadon");
  const second = await context.newPage();
  await second.goto("/demo");
  await stepTab(second, "Oʻlcham").click();
  await fillSizes(second, { widths: ["1240", "1240", "1240"] });
  for (const next of ["Ichki qismga oʻtish", "Byudjet tanlash", "Oʻlchamni tasdiqlashga oʻtish"]) await button(second, next).click();
  await second.getByRole("checkbox", { name: "Oʻlchamlarni tekshirdim, ular toʻgʻri" }).check();
  await button(second, "Manzil va telefonni yozish").click();
  await submitOrder(page);
  await submitOrder(second);
  await expect(second.getByRole("main")).toContainText(/1\s200\smm/);
});

test("a price that changed meanwhile is shown before the order is accepted", async ({ page, context }) => {
  const agreed = await fillUntilSubmit(page, { variant: "Yogʻoch naqshli LDSP" });
  const cabinet = await context.newPage();
  await cabinet.goto("/usta/narxlar");
  await cabinet.getByRole("listitem").filter({ hasText: "Yogʻoch naqshli LDSP" }).getByLabel("Narx").fill("5400000");
  await button(cabinet, "Narxlarni saqlash").click();
  await expect(cabinet.getByText("Saqlandi", { exact: true })).toBeVisible();
  await button(page, "Buyurtma berish").click();
  await page.waitForTimeout(2000);
  const text = await page.getByRole("main").innerText();
  expect(amountIn(text) === agreed || /narx\S* (oʻzgar|yangilan)/i.test(text), "a new price without a word").toBe(true);
});

test("an unfinished phone number is refused", async ({ page }) => {
  await fillUntilSubmit(page);
  await page.getByLabel("Telefon raqamingiz").fill("+998 90 12 34");
  await button(page, "Buyurtma berish").click();
  await expect(page.getByText("Raqam toʻliq emas")).toBeVisible();
});

test("a mirror door has no edge banding and is not cut smaller", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "the table is shown on wide screens");
  const order = await placeOrder(page, { variant: "Koʻzguli eshik" });
  await openInCabinet(page, order.number);
  const door = page.getByRole("row").filter({ hasText: "Eshik" }).first();
  const cells = await door.getByRole("cell").allInnerTexts();
  expect(cells[5], "banding of a mirror").toBe("yoʻq");
  expect(cells[2], "ordered size equals finished size").toBe(cells[4]);
});

test("an open wardrobe without doors reaches the cabinet as chosen", async ({ page }) => {
  const order = await placeOrder(page, { variant: "Ochiq, eshiksiz" });
  await openInCabinet(page, order.number);
  await expect(heading(page, "Detallar roʻyxati")).toBeVisible();
  await expect(page.getByText("Petlya")).toHaveCount(0);
  await expect(button(page, "Eshiklarni ochish")).toHaveCount(0);
});

test("unsaved prices are not lost without a warning", async ({ page }) => {
  await page.goto("/usta/narxlar");
  const price = page.getByRole("textbox", { name: "Narx" }).first();
  await price.fill("500000");
  let warned = false;
  page.on("dialog", (dialog) => {
    warned = true;
    void dialog.dismiss();
  });
  await page.getByRole("link", { name: "Buyurtmalar" }).click();
  await page.waitForTimeout(800);
  if (!warned) {
    await page.getByRole("link", { name: "Narxlar", exact: true }).click();
    await expect(price).toHaveValue(/^500\s?000$/);
  }
});
