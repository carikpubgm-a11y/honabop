import { findRender } from "@/content/renders";
import { findSample, sampleRender } from "@/content/samples";
import { KIND_SLUGS, kindOf, type FurnitureKind, type Sample } from "@/lib/contracts";
import { samplesOf } from "./facts";

/** The sample in the picture of each kind, the same one scripts/render uses for `tur-*`. */
const FACES: Record<FurnitureKind, string> = {
  wardrobe: "mat-yashil-shkaf",
  "walk-in": "kiyim-xonasi-eman",
  chest: "sakkiz-tortmali-komod",
  tv: "tokchali-tv-devor",
  bookcase: "uy-kutubxonasi",
  desk: "ish-stoli-tortmali",
  kitchen: "yashil-oshxona",
};
export const faceOf = (kind: FurnitureKind): Sample | null => findSample(FACES[kind]) ?? samplesOf(kind)[0] ?? null;

/** The picture of a kind, when this sample is the one that stands in it. */
export function kindRender(sample: Sample): string | null {
  const kind = kindOf(sample.spec);
  const id = `tur-${KIND_SLUGS[kind]}`;
  return FACES[kind] === sample.slug && findRender(id) ? id : null;
}

/** A sample's own room picture; before it exists, the picture of its kind if that shows the same piece. */
export function roomRender(sample: Sample): string | null {
  const { room } = sampleRender(sample.slug);
  return findRender(room) ? room : kindRender(sample);
}
