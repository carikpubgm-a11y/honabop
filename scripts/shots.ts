/**
 * Photographs pages at 390 and 1440 px, as a visitor sees them.
 *   npx tsx scripts/shots.ts <server url> <out dir> [--full] [--order] <path[@scroll share]> ...
 * --full: the whole page instead of one screen. --order: places a demo order
 * first, so {order} and {token} in a path are replaced by its ids.
 */
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium, devices, type Page } from "@playwright/test";
import { placeOrder } from "../tests/e2e/helpers";

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith("--")));
const [url, out, ...paths] = args.filter((a) => !a.startsWith("--"));
if (!url || !out || paths.length === 0) {
  console.error("Usage: npx tsx scripts/shots.ts <server url> <out dir> [--full] [--order] <path[@share]> ...");
  process.exit(1);
}

const sizes = {
  desktop: { viewport: { width: 1440, height: 900 } },
  phone: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 },
};

/** Runs the lazy parts of a long page before a full picture is taken. */
async function wake(page: Page) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += 700) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(120);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
}

async function shoot(name: keyof typeof sizes) {
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const context = await browser.newContext({ ...sizes[name], locale: "uz-UZ", timezoneId: "Asia/Tashkent", baseURL: url });
  const page = await context.newPage();
  let order = "";
  let token = "";
  if (flags.has("--order")) {
    const placed = await placeOrder(page);
    token = placed.link.split("/").pop()!;
    order = await page.evaluate(() => JSON.parse(localStorage.getItem("xonabop.demo.orders")!)[0].id as string);
  }
  for (const item of paths) {
    const [route, share] = item.split("@") as [string, string?];
    await page.goto(route.replace("{order}", order).replace("{token}", token));
    await page.waitForTimeout(3500);
    if (flags.has("--full")) await wake(page);
    if (share) {
      await page.evaluate((s) => window.scrollTo(0, (document.documentElement.scrollHeight - window.innerHeight) * s), Number(share));
      await page.waitForTimeout(2500);
    }
    const label = (route === "/" ? "bosh" : route.replace(/^\/|[{}]/g, "").replace(/[/?=&]+/g, "-")) + (share ? `-${share.replace("0.", "")}` : "");
    const file = path.join(out!, `${label}-${name}.jpg`);
    await page.screenshot({ path: file, fullPage: flags.has("--full"), type: "jpeg", quality: 72, animations: "disabled" });
    console.log(file);
  }
  await browser.close();
}

mkdir(out, { recursive: true })
  .then(() => Promise.all([shoot("desktop"), shoot("phone")]))
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
