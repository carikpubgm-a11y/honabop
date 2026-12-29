import { IMAGE_LIMITS, type ImageRef } from "@/lib/contracts";
import { newId } from "@/lib/data/random";

/** Well under the limit: three photos must also fit into localStorage. */
const TARGET_BYTES = Math.min(280_000, IMAGE_LIMITS.maxBytes);
const SIDES = [1280, 1024, 800, 640];

const toJpeg = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** Makes a phone photo small enough to send. Throws when the file is not a picture. */
export async function shrinkPhoto(file: File): Promise<ImageRef> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d")!;
    for (const side of SIDES) {
      const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      // Transparent PNGs would turn black in JPEG.
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.82, 0.65]) {
        const blob = await toJpeg(canvas, quality);
        if (blob && blob.size <= TARGET_BYTES) return { id: newId(), type: "image/jpeg", url: await toDataUrl(blob) };
      }
    }
  } finally {
    bitmap.close();
  }
  throw new Error("photo does not shrink");
}
