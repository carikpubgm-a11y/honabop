import type { Page } from "@playwright/test";
import { button, expect, heading, placeOrder, test } from "./helpers";

const PAGES = ["/ustalar", "/olchash", "/savollar", "/aloqa", "/maxfiylik", "/shartlar"];
const requests = (page: Page) => page.evaluate(() => (JSON.parse(window.localStorage.getItem("xonabop.demo.requests") ?? "[]") as { name: string; phone: string; note: string }[]));

test("the plain pages open, fit every width and link only to pages that exist", async ({ page, request }, info) => {
  test.skip(info.project.name === "phone", "sets its own widths");
  const links = new Set<string>();
  for (const path of PAGES) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    for (const width of [360, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await expect
        .poll(
          () =>
            page.evaluate(() => {
              const limit = document.documentElement.clientWidth;
              const cut = (el: Element | null): boolean => el !== null && el !== document.body && (getComputedStyle(el).overflowX !== "visible" || el.tagName === "svg" || cut(el.parentElement));
              return [...document.body.querySelectorAll("*")]
                .filter((el) => {
                  const box = el.getBoundingClientRect();
                  return box.width > 1 && box.height > 1 && (box.right > limit + 1 || box.left < -21) && !cut(el.parentElement);
                })
                .slice(0, 5)
                .map((el) => `${el.tagName} ${el.textContent?.slice(0, 40)}`);
            }),
          { message: `${path} at ${width}` },
        )
        .toEqual([]);
    }
    for (const href of await page.locator("a[href]").evaluateAll((all) => all.map((a) => a.getAttribute("href")!))) links.add(href.startsWith("#") ? path + href : href);
  }
  for (const href of links) {
    expect(href, "only our own pages").toMatch(/^\//);
    const [path, id] = href.split("#");
    const answer = await request.get(path!);
    expect(answer.status(), href).toBe(200);
    if (id) expect(await answer.text(), href).toContain(`id="${id}"`);
  }
});

test("a demo request: wrong phone, keyboard only, double tap, and an honest ending", async ({ page }) => {
  await page.goto("/ustalar#demo");
  await expect(page.getByText("Soʻrov hech kimga yuborilmaydi")).toBeVisible();
  const name = page.getByRole("textbox", { name: "Ismingiz" });
  const phone = page.getByRole("textbox", { name: "Telefon raqamingiz" });
  await name.focus();
  await page.keyboard.type("Sinov Usta");
  await page.keyboard.press("Tab");
  await page.keyboard.type("90 123");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Telefon raqami toʻliq emas")).toBeVisible();
  await expect(phone).toBeFocused();
  expect(await requests(page)).toEqual([]);

  await phone.fill("90 123 45 67");
  await button(page, "Shu qurilmada saqlash").dblclick();
  await expect(heading(page, "Soʻrov shu qurilmada saqlandi")).toBeVisible();
  await expect(page.getByText("u hech kimga yuborilmadi")).toBeVisible();
  const saved = await requests(page);
  expect(saved).toHaveLength(1);
  expect(saved[0]!.phone.replace(/\s/g, "")).toBe("+998901234567");
});

test("a question from the contact page needs its text and says that nobody gets it", async ({ page }) => {
  await page.goto("/savollar");
  await page.getByRole("link", { name: "Savol yozish" }).click();
  await expect(page.getByText("Yozganingiz hech kimga yuborilmaydi")).toBeVisible();
  await page.getByRole("textbox", { name: "Ismingiz" }).fill("Sinov");
  await page.getByRole("textbox", { name: "Telefon raqamingiz" }).fill("+998 90 123 45 67");
  await button(page, "Shu qurilmada saqlash").click();
  await expect(page.getByText("kamida 5 ta harf")).toBeVisible();
  await page.getByRole("textbox", { name: "Savolingiz" }).fill("Eshik ochilmayapti");
  await button(page, "Shu qurilmada saqlash").click();
  await expect(heading(page, "Savol shu qurilmada saqlandi")).toBeVisible();
  expect((await requests(page))[0]!.note).toBe("Aloqa sahifasidan: Eshik ochilmayapti");
});

test("contact opens the last order, privacy lists what is stored and really removes it", async ({ page }) => {
  await page.goto("/maxfiylik");
  await expect(page.getByText("Boʻsh. Sayt bu brauzerda")).toBeVisible();
  const order = await placeOrder(page);
  await page.goto("/aloqa");
  await page.getByText("Buyurtma berganman").click();
  await page.getByRole("link", { name: `${order.number}-buyurtmani ochish` }).click();
  await expect(page).toHaveURL(new RegExp(`${order.link}$`));

  await page.goto("/maxfiylik");
  await expect(page.getByText("Oxirgi buyurtma havolasi")).toBeVisible();
  await button(page, "Hammasini oʻchirish").click();
  await expect(button(page, "Qolsin")).toBeFocused();
  await button(page, "Ha, oʻchirilsin").click();
  await expect(page.getByText("Oʻchirildi.")).toBeVisible();
  expect(await page.evaluate(() => Object.keys(window.localStorage).filter((key) => key.startsWith("xonabop.")))).toEqual([]);
});

test("the search narrows the questions and an address opens the form", async ({ page }) => {
  await page.goto("/savollar");
  const search = page.getByRole("searchbox");
  await search.fill("kromka");
  await expect(page.getByRole("status")).toContainText("ta javob topildi");
  await expect(heading(page, "Kromka nima?")).toBeVisible();
  await expect(heading(page, "Shkaf qancha turadi?")).toBeHidden();
  await search.fill("velosiped");
  await expect(page.getByRole("status")).toContainText("Bunday savol hali yoʻq");
  await button(page, "Hammasini koʻrsatish").click();
  await expect(heading(page, "Shkaf qancha turadi?")).toBeVisible();
});

test("only the sheet is printed, on one A4 page", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "PDF is made by the desktop browser");
  await page.goto("/olchash");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".measure-sheet")).toBeVisible();
  await expect(page.locator(".measure-page")).toBeHidden();
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
  expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
});

test("the measuring page reads centimetres as a person writes them", async ({ page }) => {
  await page.goto("/olchash");
  const field = page.getByRole("textbox", { name: "Ruletkada nima yozilgan?" });
  await field.fill("240");
  await button(page, "Ha, shuni oling").click();
  await expect(field).toHaveValue("2400");
  await expect(page.getByText("2 metr 40 sm degani")).toBeVisible();
});
