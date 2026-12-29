import { expect, test } from "@playwright/test";

for (const path of ["/", "/demo", "/usta"]) {
  test(`${path} opens`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator("#main")).toBeAttached();
  });
}
