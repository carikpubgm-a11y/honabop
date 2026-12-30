import type { ImageRef } from "@/lib/contracts";
import { newId } from "@/lib/data/random";
import { LOGO_MAX_CHARS } from "@/lib/data/workshop-rules";

const SIDES = [512, 384, 256, 160];

/** A logo keeps its transparency, so not JPEG. Throws when the file is not a picture. */
export async function shrinkLogo(file: File): Promise<ImageRef> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const canvas = document.createElement("canvas");
    for (const side of SIDES) {
      const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      // A browser that cannot write WebP answers with PNG.
      const url = canvas.toDataURL("image/webp", 0.9);
      if (url.length <= LOGO_MAX_CHARS) return { id: newId(), type: url.startsWith("data:image/webp") ? "image/webp" : "image/png", url };
    }
  } finally {
    bitmap.close();
  }
  throw new Error("logo does not shrink");
}
