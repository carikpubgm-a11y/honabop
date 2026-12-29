import { amountIn, button, choose, expect, fillUntilSubmit, heading, openInCabinet, placeOrder, test } from "./helpers";

test("sizes, inside, budget, confirmation, order, cabinet, cutting plan", async ({ page }) => {
  const order = await placeOrder(page, { variant: "Mat plyonkali MDF" });
  // 1840 mm is the smallest reading, minus 20 mm on both sides.
  await expect(page.getByRole("main")).toContainText(/1\s800\smm/);

  await page.goto("/usta");
  const row = page.getByRole("link", { name: new RegExp(order.number) });
  await expect(row).toContainText("Gʻulom Oʻktamov");
  expect(amountIn(await row.innerText())).toBe(order.price);

  await row.click();
  await expect(heading(page, `Buyurtma ${order.number}`)).toBeVisible();
  const lines = await page.locator("table").last().locator("tbody td").allInnerTexts();
  const total = amountIn(await page.locator("tfoot").last().innerText());
  expect(total).toBe(order.price);
  expect(lines.reduce((sum, line) => sum + amountIn(line), 0)).toBe(total);

  await button(page, "Qabul qilish").click();
  await expect(button(page, "Kesildi deb belgilash")).toBeEnabled();
  await expect(page.getByRole("img", { name: /ta detal joylashuvi/ }).first()).toBeVisible();

  await page.goto(order.link);
  await expect(page.locator('[aria-current="step"]')).toContainText("Usta qabul qildi");
});

test("wall-to-wall order keeps the cutting plan locked until measured on site", async ({ page }) => {
  const order = await placeOrder(page, { wallToWall: true });
  await expect(page.getByRole("main")).toContainText("Bu dastlabki oʻlcham");
  await openInCabinet(page, order.number);
  await button(page, "Qabul qilish").click();

  const drawings = page.getByRole("img", { name: /ta detal joylashuvi/ });
  await expect(page.getByText("Kesish sxemasi yopiq")).toBeVisible();
  await expect(button(page, "Kesildi deb belgilash")).toBeDisabled();
  await expect(drawings).toHaveCount(0);
  await page.goto("/usta/kesish");
  await expect(page.getByText("Avval joyida oʻlchash kerak")).toBeVisible();
  await expect(drawings).toHaveCount(0);

  await openInCabinet(page, order.number);
  for (const [group, value] of [["Joyning eni, 3 joydan", "1790"], ["Joyning boʻyi, 3 joydan", "2350"]] as const)
    for (const field of await page.getByRole("group", { name: group }).getByRole("textbox").all()) await field.fill(value);
  await page.getByLabel("Joyning chuqurligi").fill("620");
  await page.getByLabel("Shift balandligi").fill("2700");
  await button(page, "Yakuniy oʻlchamni saqlash").click();
  await expect(drawings.first()).toBeVisible();
  await expect(button(page, "Kesildi deb belgilash")).toBeEnabled();
  await expect(page.getByRole("main")).toContainText(/1\s790 × 2\s300 × 600\smm/);
});

test("typed data survives a reload and the back button walks through the steps", async ({ page }) => {
  await page.goto("/demo");
  await page.getByRole("textbox", { name: "Joyning eni: pastda", exact: true }).fill("2 metr 40");
  await page.getByRole("textbox", { name: "Joyning eni: oʻrtada", exact: true }).fill("240");
  await page.keyboard.press("Tab");
  await page.getByRole("button", { name: /^Ha, 2\s400\smm$/ }).click();
  await expect(page.getByRole("textbox", { name: "Joyning eni: oʻrtada", exact: true })).toHaveValue("2400");
  await expect.poll(() => page.evaluate(() => JSON.stringify(localStorage))).toContain("2 metr 40");
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Joyning eni: pastda", exact: true })).toHaveValue("2 metr 40");

  await page.evaluate(() => localStorage.clear());
  await page.goto("/demo");
  await button(page, "Namuna oʻlcham bilan koʻrib chiqish").click();
  await expect(heading(page, "Ichini tanlang")).toBeVisible();
  await button(page, "Byudjet tanlash").click();
  await choose(page, "Ochiq, eshiksiz");
  await page.goBack();
  await expect(heading(page, "Ichini tanlang")).toBeVisible();
  await page.goBack();
  await expect(heading(page, "Joyni oʻlchang")).toBeVisible();
});

test("a double submit creates one order", async ({ page }) => {
  await fillUntilSubmit(page);
  await page.locator("form").evaluate((form: HTMLFormElement) => {
    form.requestSubmit();
    form.requestSubmit();
  });
  await page.waitForURL("**/b/*");
  await page.goto("/usta");
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(1);
});

test("going back after an order still leads to that order", async ({ page }) => {
  const { number, link } = await placeOrder(page);
  // The phone's back button: first the emptied form, then one of its later steps with example sizes.
  for (let i = 0; i < 2; i++) {
    await page.goBack();
    await expect(page).toHaveURL(/\/demo$/);
    await expect(page.locator(`main a[href="${link}"]`), `link to ${number} after ${i + 1} steps back`).toBeVisible();
  }
});
