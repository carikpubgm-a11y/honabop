import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { findRender } from "@/content/renders";
import { findSample, sampleRender, samples } from "@/content/samples";
import { drawings } from "@/lib/drawing";
import { factsOf } from "@/features/katalog/facts";
import { SHARE_SIZE } from "@/features/katalog/share-image";

/** Made once at build time: messengers read JPEG, the renders are AVIF and WebP. */
export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => samples.map(({ slug }) => ({ slug }));

async function picture(slug: string): Promise<Buffer> {
  const { width, height } = SHARE_SIZE;
  const { room } = sampleRender(slug);
  const entry = findRender(room);
  if (entry) {
    const file = await readFile(path.join(process.cwd(), "public/render", room, `${entry.widths.at(-1)}.webp`));
    // Contained and not cropped: the furniture is nearly as high as the picture.
    const wall = await sharp(file).resize(width, height, { fit: "cover" }).blur(40).toBuffer();
    const whole = await sharp(file).resize({ height }).toBuffer();
    return sharp(wall).composite([{ input: whole }]).jpeg({ quality: 82 }).toBuffer();
  }
  const { build, sample, parts } = factsOf(findSample(slug)!);
  const { svg } = drawings.front({ build, selection: sample.selection, parts }, { doors: true });
  const sheet = await sharp(Buffer.from(svg), { density: 300 }).resize(width - 120, height - 60, { fit: "contain", background: "#ffffff" }).toBuffer();
  return sharp({ create: { width, height, channels: 3, background: "#ffffff" } }).composite([{ input: sheet }]).jpeg({ quality: 88 }).toBuffer();
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return new Response(new Uint8Array(await picture((await params).slug)), { headers: { "Content-Type": "image/jpeg" } });
}
