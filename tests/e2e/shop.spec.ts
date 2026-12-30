import type { Page } from "@playwright/test";
import { button, expect, heading, placeOrder, test } from "./helpers";

const SITE = {
  headline: "Shkaf va komod, joyiga moslab",
  about: "Uch kunda oʻlchab beraman.",
  accent: "#2f5d50",
  logo: null,
  samples: ["eman-yotoqxona-shkafi", "sakkiz-tortmali-komod", "endi-yoq-namuna"],
  workHours: "Du-Sha, 9:00-18:00",
  telegram: "namuna_usta",
};
const openShop = async (page: Page, change: Partial<typeof SITE> = {}) => {
  await page.goto("/aloqa");
  await page.evaluate((site) => localStorage.setItem("xonabop.demo.site", site), JSON.stringify({ ...SITE, ...change }));
  await page.goto("/m/namuna-usta");
};

test("a maker without a shop keeps the order form at the old address, and the order goes through", async ({ page }) => {
  await page.goto("/m/namuna-usta");
  await expect(heading(page, "Joyni oʻlchang")).toBeVisible();
  await placeOrder(page, { path: "/m/namuna-usta" });
});

test("the shop shows the maker's samples at the maker's prices", async ({ page }) => {
  await openShop(page);
  await expect(page.getByRole("heading", { level: 1, name: "Namuna usta" })).toBeVisible();
  await expect(page.getByText(SITE.headline)).toBeVisible();
  await expect(page.getByText(SITE.workHours)).toBeVisible();
  await expect(page.getByRole("link", { name: "Telegramda yozish" })).toHaveAttribute("href", "https://t.me/namuna_usta");
  const pieces = page.getByRole("region", { name: "2 ta namuna" }).getByRole("listitem").getByRole("button");
  await expect(pieces).toHaveCount(2);
  for (const piece of await pieces.all()) await expect(piece).toContainText(/\d\ssoʻm/);

  await expect(heading(page, "Eman naqshli yotoqxona shkafi")).toBeVisible();
  await expect(page.getByText("namuna narx", { exact: true })).toHaveCount(2);

  await expect(button(page, "Oldingi namuna")).toBeDisabled();
  await pieces.nth(1).focus();
  await page.keyboard.press("Enter");
  await expect(heading(page, "Sakkiz tortmali komod")).toBeVisible();
  await expect(pieces.nth(1)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("1 400 × 850 × 450 mm")).toBeVisible();
  await expect(page.getByRole("link", { name: "Oʻzimga moslash" })).toHaveAttribute("href", "/konstruktor/komod?namuna=sakkiz-tortmali-komod&usta=namuna-usta");
  await button(page, "Oldingi namuna").click();
  await expect(pieces.nth(0)).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), "no sideways scroll").toBe(true);
});

test("an order from the shop goes through, and the shop remembers it", async ({ page }) => {
  await openShop(page);
  await page.getByRole("link", { name: "Shkaf buyurtma berish" }).first().click();
  await expect(page).toHaveURL(/\/m\/namuna-usta\/buyurtma$/);
  const order = await placeOrder(page, { path: "/m/namuna-usta/buyurtma" });
  await page.goto("/m/namuna-usta");
  await page.getByRole("link", { name: `${order.number} buyurtmangiz holati` }).click();
  await expect(page).toHaveURL(/\/b\//);
});

test("a half-filled order is offered again, and an empty shop is still a page", async ({ page }) => {
  await openShop(page, { samples: [], about: "", headline: "", workHours: "", telegram: "" });
  await expect(page.getByRole("region", { name: /namuna/ })).toHaveCount(0);
  await page.goto("/m/namuna-usta/buyurtma");
  await button(page, "Namuna oʻlcham bilan koʻrib chiqish").click();
  await expect(heading(page, "Ichini tanlang")).toBeVisible();
  await page.goto("/m/namuna-usta");
  await page.getByRole("link", { name: "Boshlagan shkafingizni davom ettirish" }).click();
  await expect(heading(page, "Ichini tanlang")).toBeVisible();
});

test("a sample from the shop opens in the constructor with its own sizes, for the same maker", async ({ page }) => {
  await openShop(page);
  await page.getByRole("region", { name: "2 ta namuna" }).getByRole("listitem").getByRole("button").nth(1).click();
  await page.getByRole("link", { name: "Oʻzimga moslash" }).click();
  await expect(page).toHaveURL(/\/konstruktor\/komod/);
  await expect(page.getByRole("textbox", { name: "Eni, mm", exact: true })).toHaveValue(/^1\s?400$/);
  await expect(page).toHaveURL(/usta=namuna-usta/);
});
