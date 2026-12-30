import { accessibilityFaults, button, expect, test } from "./helpers";

/* The furniture in one's own room, through the camera of a phone. The camera itself cannot be tested here. */

const PIXEL = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";

test.describe("on Android", () => {
  test.use({ userAgent: PIXEL });
  test("the furniture goes to the camera app, and its absence is explained", async ({ page }) => {
    await page.goto("/konstruktor/shkaf");
    await page.getByRole("button", { name: /^Kamera(da koʻrish)?$/ }).click();
    expect(await accessibilityFaults(page)).toEqual([]);
    const client = await page.context().newCDPSession(page);
    await client.send("Page.enable");
    const asked = new Promise<string>((resolve) => client.on("Page.frameRequestedNavigation", ({ url }) => resolve(url)));
    await button(page, "Kamerani ochish").click();
    const intent = await asked;
    expect(intent).toMatch(/^intent:\/\/arvr\.google\.com\/scene-viewer\//);

    const file = new URL(new URL(intent.split("#Intent;")[0]!.replace("intent:", "https:")).searchParams.get("file")!);
    const answer = await page.request.get(file.pathname + file.search);
    expect(answer.headers()["content-type"]).toBe("model/gltf-binary");
    expect((await answer.body()).subarray(0, 4).toString()).toBe("glTF");

    await page.evaluate(() => (location.hash = "#xona-yoq"));
    await expect(page.getByText("Google ilovasi topilmadi")).toBeVisible();
    await button(page, "Yopish").click();
    await expect(page.getByRole("dialog")).toBeHidden();
    expect(new URL(page.url()).hash).toBe("");
  });
});

test("an iPhone gets a file it made itself", async ({ page }) => {
  await page.addInitScript(() => {
    const supports = DOMTokenList.prototype.supports;
    DOMTokenList.prototype.supports = function (token) {
      return token === "ar" || supports.call(this, token);
    };
    HTMLAnchorElement.prototype.click = function () {
      Object.assign(window, { opened: { rel: this.rel, href: this.href, picture: this.firstElementChild?.tagName } });
    };
  });
  // Where the QR code leads: the sheet is open at once.
  await page.goto("/konstruktor/komod#xona");
  await button(page, "Kamerani ochish").click({ timeout: 30_000 });
  const opened = await page.evaluate(async () => {
    const { rel, href, picture } = (window as unknown as { opened: { rel: string; href: string; picture: string } }).opened;
    const file = await (await fetch(href.split("#")[0]!)).blob();
    return { rel, picture, fixed: href.endsWith("#allowsContentScaling=0"), type: file.type, size: file.size };
  });
  expect(opened).toMatchObject({ rel: "ar", picture: "IMG", fixed: true, type: "model/vnd.usdz+zip" });
  expect(opened.size).toBeGreaterThan(100_000);
});

test("a broken link gives no model", async ({ request }) => {
  expect((await request.get("/api/ar/mebel.glb?d=abc")).status()).toBe(400);
  expect((await request.get("/api/ar/mebel.glb")).status()).toBe(400);
});
