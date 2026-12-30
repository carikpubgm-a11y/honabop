/**
 * Photographs the four resting scenes of the landing page into public/hero.
 * Run against a running server: npx tsx scripts/capture-hero.ts http://localhost:3000
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium, type Page } from "@playwright/test";
import { picturePath, pictures, type PictureKind } from "../src/features/hero/story/pictures";
import { REST_POINTS } from "../src/features/hero/story/shots";

const url = process.argv[2];
if (!url) {
  console.error("Usage: npx tsx scripts/capture-hero.ts <server url>");
  process.exit(1);
}

/** The scroll scrub eases out: wait until two pictures in a row are identical. */
async function settledShot(page: Page, clip: { x: number; y: number; width: number; height: number }): Promise<Buffer> {
  await page.waitForTimeout(1200);
  let previous = await page.screenshot({ clip });
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(250);
    const next = await page.screenshot({ clip });
    if (next.equals(previous)) return next;
    previous = next;
  }
  throw new Error("The scene did not come to rest");
}

/** Chrome does the encoding, so the project needs no image library. */
async function toWebp(page: Page, png: Buffer): Promise<Buffer> {
  const base64 = await page.evaluate(async (source) => {
    const image = new Image();
    image.src = `data:image/png;base64,${source}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.getContext("2d")!.drawImage(image, 0, 0);
    return canvas.toDataURL("image/webp", 0.8).split(",")[1]!;
  }, png.toString("base64"));
  return Buffer.from(base64, "base64");
}

async function main() {
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  for (const kind of Object.keys(pictures) as PictureKind[]) {
    const { viewport, clip, scale } = pictures[kind];
    const page = await browser.newPage({ viewport, deviceScaleFactor: scale });
    await page.goto(url!);
    await page.waitForSelector('[data-canvas="ready"]', { timeout: 60_000 });
    await page.addStyleTag({ content: "header, [data-copy] { visibility: hidden !important; } [data-canvas] * { transition: none !important; }" });
    for (const [scene, progress] of REST_POINTS.entries()) {
      await page.evaluate((share) => {
        const story = document.querySelector<HTMLElement>("[data-canvas]")!;
        window.scrollTo(0, story.offsetTop + (story.offsetHeight - window.innerHeight) * share);
      }, progress);
      const png = await settledShot(page, { x: 0, y: clip.top, width: viewport.width, height: clip.height });
      const webp = await toWebp(page, png);
      const file = path.join("public", picturePath(scene, kind));
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, webp);
      console.log(`${file} ${Math.round(webp.length / 1024)} KB`);
    }
    await page.close();
  }
  await browser.close();
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
