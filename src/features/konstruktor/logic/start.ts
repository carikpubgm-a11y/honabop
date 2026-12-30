import { findSample } from "@/content/samples";
import { cheapestOf } from "@/features/katalog/facts";
import { TIERS, variantSchema, type FurnitureKind, type Sample, type TierSelection, type Vec3 } from "@/lib/contracts";
import { buildFurniture, defaultSpec, quote, samplePriceList, specForSelection } from "@/lib/engine";

/** The sample standing in the picture of a kind (`tur-*`), and where the lens of that picture was. A test compares both with scripts/render. */
export const PICTURES: Record<FurnitureKind, { sample: string; at: Vec3; to: Vec3 }> = {
  wardrobe: { sample: "mat-yashil-shkaf", at: [2759, 1320, 5737], to: [1200, 1200, 300] },
  "walk-in": { sample: "kiyim-xonasi-eman", at: [2210, 1320, 5677], to: [1350, 1200, 250] },
  chest: { sample: "sakkiz-tortmali-komod", at: [1767, 1120, 3947], to: [700, 825, 225] },
  tv: { sample: "tokchali-tv-devor", at: [2611, 1320, 4783], to: [1300, 1000, 210] },
  bookcase: { sample: "uy-kutubxonasi", at: [2664, 1320, 5266], to: [1200, 1150, 160] },
  desk: { sample: "ish-stoli-tortmali", at: [1736, 1120, 3938], to: [700, 775, 325] },
  kitchen: { sample: "yashil-oshxona", at: [2219, 1320, 5473], to: [1400, 1125, 300] },
};
/** Focal length on a 36 mm sensor, and the size of these pictures. */
export const LENS = 34;
export const PICTURE = { width: 1920, height: 1080 } as const;

export const picturedSample = (kind: FurnitureKind): Sample | null => findSample(PICTURES[kind].sample);

/** Where a point of the furniture, in mm, is in the picture, in its pixels. The lens is level: the picture is moved up or down instead. */
export function inPicture(kind: FurnitureKind, [x, y, z]: Vec3): { x: number; y: number } {
  const { at, to } = PICTURES[kind];
  const flat = Math.hypot(at[0] - to[0], at[2] - to[2]);
  const back = [(at[0] - to[0]) / flat, (at[2] - to[2]) / flat] as const;
  const depth = -((x - at[0]) * back[0] + (z - at[2]) * back[1]);
  const right = (x - at[0]) * back[1] - (z - at[2]) * back[0];
  const scale = (PICTURE.width * LENS) / 36;
  return { x: PICTURE.width / 2 + (right / depth) * scale, y: PICTURE.height / 2 - ((y - at[1]) / depth - (to[1] - at[1]) / flat) * scale };
}

const selections: TierSelection[] = TIERS.flatMap((tier) => variantSchema.options.map(({ value }) => ({ tier, variant: value })));

/** The price of the furniture in the picture, as it is there. */
export function picturedPrice(kind: FurnitureKind): number | null {
  const sample = picturedSample(kind);
  if (!sample) return null;
  const build = buildFurniture(specForSelection(sample.spec, sample.selection));
  return build.ok ? quote(build, samplePriceList(), sample.selection).total : null;
}

/** The least a kind costs, in any material: the samples, the one in the picture and what the constructor opens by itself. */
export function startPrice(kind: FurnitureKind): number {
  const pictured = picturedSample(kind);
  const specs = [defaultSpec(kind), ...(pictured ? [pictured.spec] : [])];
  const sums = specs.flatMap((spec) =>
    selections.flatMap((selection) => {
      const build = buildFurniture(specForSelection(spec, selection));
      return build.ok ? [quote(build, samplePriceList(), selection).total] : [];
    }),
  );
  return Math.min(...sums, cheapestOf(kind)?.quote.total ?? Infinity);
}
