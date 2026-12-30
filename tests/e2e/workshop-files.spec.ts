import { readFileSync } from "node:fs";
import { button, expect, heading, test } from "./helpers";

/* What leaves the cabinet for the saw and the workshop floor. */

test("the saw gets a DXF and every board gets one sticker", async ({ page }) => {
  await page.goto("/usta");
  await button(page, "Namuna buyurtmalar qoʻshish").click();
  await expect(heading(page, "Navbatdagi ishlar")).toBeVisible({ timeout: 30_000 });
  const id = await page.evaluate(
    () => (JSON.parse(localStorage.getItem("xonabop.demo.orders")!) as { id: string; number: string }[]).find(({ number }) => number === "X-1004")!.id,
  );
  await page.goto(`/usta/buyurtma/${id}`);
  const [file] = await Promise.all([page.waitForEvent("download"), button(page, "Stanok uchun (DXF)").click()]);
  expect(file.suggestedFilename()).toBe("X-1004-kesish.dxf");
  const sawn = readFileSync(await file.path(), "latin1").match(/^POLYLINE\r\n {2}8\r\nDETAL\r$/gm)!.length;

  await page.getByRole("link", { name: "Yorliqlar", exact: true }).click();
  await expect(heading(page, "Detal yorliqlari")).toBeVisible();
  const labels = page.locator("[data-label]");
  await expect(labels.first().locator("img")).toBeVisible();
  expect(await labels.filter({ hasText: /\d-list/ }).count()).toBe(sawn);
  // Nothing runs over the edge of its sticker, not even with every line there is and the edges on two of them.
  await labels.first().evaluate((label) => {
    const lines = label.querySelectorAll("p");
    lines[lines.length - 1]!.textContent = "Kromka: A: 1 ta × 2 mm, A: 1 ta × 0,4 mm, B: 1 ta × 2 mm, B: 1 ta × 0,4 mm";
    if (lines.length < 6) lines[2]!.after(lines[3]!.cloneNode(true));
  });
  expect(await labels.evaluateAll((all) => all.filter((label) => label.scrollHeight > label.clientHeight + 1).map((label) => label.textContent))).toEqual([]);

  const pages = await page.locator(".label-sheet").count();
  if (test.info().project.name === "desktop") {
    const pdf = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
    expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(pages);
  }
});
