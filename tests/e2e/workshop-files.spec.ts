import { readFileSync } from "node:fs";
import { accessibilityFaults, button, expect, heading, test } from "./helpers";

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
  await expect(labels.first().locator("img")).toBeVisible({ timeout: 20_000 });
  expect(await labels.filter({ hasText: /\d-list/ }).count()).toBe(sawn);
  expect(await accessibilityFaults(page)).toEqual([]);
  // Nothing runs over the edge of its sticker, not even the longest banding there is (labels-list.test.ts).
  await labels.first().evaluate((label) => {
    const line = label.querySelector<HTMLElement>("div:last-child > p:last-child")!;
    line.textContent = "Kromka 0,4 mm: 1 ta 2 300, 2 ta 600 tomon";
    // Long ones are written smaller, see Label.
    line.className = "whitespace-nowrap text-[1.25cqw]";
  });
  const outside = await labels.evaluateAll((all) =>
    all.flatMap((label) => {
      const box = label.getBoundingClientRect();
      // Printers leave the edge of the paper white: 5 mm of the 70 stay free on every side.
      const free = (box.width / 70) * 4.8;
      return [...label.querySelectorAll("p, img")]
        .filter((part) => {
          const range = document.createRange();
          range.selectNodeContents(part);
          // Up and down by the line, sideways by the letters: a line is as wide as its column.
          const r = part.getBoundingClientRect();
          const right = part instanceof HTMLImageElement ? r.right : range.getBoundingClientRect().right;
          const cut = getComputedStyle(part).textOverflow === "ellipsis" ? part.scrollWidth > part.clientWidth + 1 : right > box.right - free;
          return cut || r.left < box.left + free || r.top < box.top + free || r.bottom > box.bottom - free;
        })
        .map((part) => `${label.textContent}: ${part.textContent || "QR"}`);
    }),
  );
  expect(outside).toEqual([]);

  const pages = await page.locator(".label-sheet").count();
  if (test.info().project.name === "desktop") {
    const pdf = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
    expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(pages);
  }
});

test("orders cut together leave for the saw in one file", async ({ page }) => {
  await page.goto("/usta");
  await button(page, "Namuna buyurtmalar qoʻshish").click();
  await expect(heading(page, "Navbatdagi ishlar")).toBeVisible({ timeout: 30_000 });
  await page.goto("/usta/kesish");
  // One button on every screen, wherever it stands.
  const save = button(page, "Stanok uchun (DXF)").filter({ visible: true });
  await expect(save).toHaveCount(1);
  const [file] = await Promise.all([page.waitForEvent("download"), save.click()]);
  expect(file.suggestedFilename()).toMatch(/-kesish\.dxf$/);
  expect(readFileSync(await file.path(), "utf8").trimEnd()).toMatch(/EOF$/);
});
