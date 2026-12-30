import { expect, test as base, type Page } from "@playwright/test";

/** Every test fails on a console error or an uncaught exception, on whatever route it is. */
export const test = base.extend<{ quietConsole: void }>({
  quietConsole: [
    async ({ context }, use) => {
      const problems: string[] = [];
      context.on("console", (message) => {
        if (message.type() === "error") problems.push(message.text());
      });
      context.on("weberror", (event) => problems.push(String(event.error())));
      await use();
      expect(problems, "console must stay clean").toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
export const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { name });
/** The hidden radio lies under its label, so people and tests tap the text. */
export const choose = (page: Page, text: string) => page.locator("label").filter({ hasText: text }).first().click();
export const stepTab = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Buyurtma bosqichlari" }).getByRole("button", { name });
/** The first shown amount as a number: "5 302 061 soʻm" -> 5302061. */
export const amountIn = (text: string) => Number(text.match(/(\d[\d\s]*)\ssoʻm/)?.[1]?.replace(/\s/g, ""));

export interface Sizes {
  widths?: [string, string, string];
  heights?: [string, string, string];
  depth?: string;
  ceiling?: string;
}

export async function fillSizes(page: Page, sizes: Sizes = {}) {
  const { widths = ["1850", "1840", "1860"], heights = ["2310", "2300", "2320"], depth = "600", ceiling = "2700" } = sizes;
  const field = (name: string) => page.getByRole("textbox", { name, exact: true });
  for (const [i, point] of ["pastda", "oʻrtada", "tepada"].entries()) await field(`Joyning eni: ${point}`).fill(widths[i]!);
  for (const [i, point] of ["chapda", "oʻrtada", "oʻngda"].entries()) await field(`Joyning boʻyi: ${point}`).fill(heights[i]!);
  await field("Chuqurligi").fill(depth);
  await field("Poldan shiftgacha").fill(ceiling);
}

interface OrderOptions {
  path?: string;
  sizes?: Sizes;
  wallToWall?: boolean;
  /** Text of one of the nine variants. */
  variant?: string;
}

/** From an empty page to the last step with the customer's details typed in. Returns the price shown when confirming. */
export async function fillUntilSubmit(page: Page, { path = "/demo", sizes, wallToWall, variant }: OrderOptions = {}): Promise<number> {
  await page.goto(path);
  await expect(heading(page, "Joyni oʻlchang")).toBeVisible();
  if (wallToWall) await choose(page, "Devordan devorgacha");
  await fillSizes(page, sizes);
  await button(page, "Ichki qismga oʻtish").click();
  await expect(heading(page, "Ichini tanlang")).toBeVisible();
  await button(page, "Byudjet tanlash").click();
  await expect(heading(page, "Byudjetni tanlang")).toBeVisible();
  if (variant) await choose(page, variant);
  await button(page, "Oʻlchamni tasdiqlashga oʻtish").click();
  await expect(heading(page, "Tekshirib chiqing")).toBeVisible();
  const price = amountIn(await page.getByRole("main").innerText());
  await page.getByRole("checkbox", { name: "Oʻlchamlarni tekshirdim, ular toʻgʻri" }).check();
  await button(page, "Manzil va telefonni yozish").click();
  await page.getByLabel("Ismingiz").fill("Gʻulom Oʻktamov");
  await page.getByLabel("Telefon raqamingiz").fill("90 123 45 67");
  await page.getByLabel("Manzil").fill("Toshkent, Chilonzor, 5-uy, 12-xonadon");
  await page.getByLabel("Nechanchi qavat?").fill("4");
  await choose(page, "Yoʻq");
  return price;
}

export async function submitOrder(page: Page): Promise<{ number: string; link: string; price: number }> {
  await button(page, "Buyurtma berish").click();
  const title = heading(page, /^Buyurtma X-\d+$/);
  await expect(title).toBeVisible({ timeout: 20_000 });
  const number = (await title.innerText()).replace("Buyurtma ", "");
  return { number, link: new URL(page.url()).pathname, price: amountIn(await page.getByRole("main").innerText()) };
}

export async function placeOrder(page: Page, options?: OrderOptions) {
  await fillUntilSubmit(page, options);
  return submitOrder(page);
}

export async function openInCabinet(page: Page, number: string) {
  await page.goto("/usta");
  await page.getByRole("link", { name: new RegExp(number) }).click();
  await expect(heading(page, `Buyurtma ${number}`)).toBeVisible();
}

/** axe-core comes with the lint rules, so no new library is needed. */
export async function accessibilityFaults(page: Page): Promise<string[]> {
  await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
  return page.evaluate(async () => {
    const { violations } = await (window as unknown as { axe: { run(): Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> } }).axe.run();
    return violations.map(({ id, nodes }) => `${id} ×${nodes.length}: ${nodes[0]!.html.slice(0, 160)}`);
  });
}
