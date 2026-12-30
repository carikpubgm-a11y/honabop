import {
  type PartName,
  DEFAULT_SHEET,
  HARDWARE_TYPES,
  TIERS,
  VARIANTS,
  isWardrobe,
  kindOf,
  type FurnitureBuild,
  type FurnitureKind,
  type FurnitureSpec,
  type HardwareType,
  type MaterialId,
  type NumberedPart,
  type Quote,
  type Sample,
  type TierSelection,
} from "@/lib/contracts";
import { samples } from "@/content/samples";
import { buildFurniture, numberParts, quote, samplePriceList, specForSelection } from "@/lib/engine";
import { letterOf } from "@/lib/explode/shapes";
import { piecesOf } from "@/features/viewer3d/pieces";
import { topOf } from "@/features/viewer3d/room-shape";
import type { CardFacts, ColorGroup } from "./filter";

/**
 * Every number on the catalogue pages comes from here, and here everything
 * comes from the engine and the sample price list. No size, count or price is
 * written by hand on a page.
 */
export interface SampleFacts {
  sample: Sample;
  kind: FurnitureKind;
  build: FurnitureBuild;
  quote: Quote;
  parts: NumberedPart[];
  /** How many boards and rails, each piece counted. */
  partCount: number;
  /** With the letters it has on the drawing of the parts. */
  hardware: { type: HardwareType; qty: number; letters: string[] }[];
  hardwareCount: number;
  front: MaterialId;
  color: ColorGroup;
  /** Width by height of a picture that shows the whole piece with some room around it. */
  ratio: number;
}

/** Group of the colour filter each surface belongs to. */
export const COLORS: Record<MaterialId, ColorGroup> = {
  "ldsp-white": "oq",
  hdf: "oq",
  "ldsp-oak": "yogoch",
  "mdf-film-oak": "yogoch",
  "veneer-oak": "yogoch",
  "worktop-oak": "yogoch",
  "mdf-film-matte": "yashil",
  "mdf-painted": "kulrang",
  "worktop-stone": "kulrang",
  mirror: "shisha",
  "glass-alu": "shisha",
};

const prices = samplePriceList();

export function made(spec: FurnitureSpec, selection: TierSelection): FurnitureBuild {
  const build = buildFurniture(specForSelection(spec, selection));
  if (!build.ok) throw new Error(`Cannot be made: ${build.errors.map((issue) => issue.message).join(" ")}`);
  return build;
}
export const priceOf = (build: FurnitureBuild, selection: TierSelection): Quote => quote(build, prices, selection);

/** The material that is seen most from the front. Backs do not count: they are behind everything. */
export function frontMaterial(build: FurnitureBuild, selection: TierSelection): MaterialId {
  const area = new Map<MaterialId, number>();
  const pieces = piecesOf(build, selection).filter(({ part }) => part.role !== "back");
  const fronts = pieces.filter(({ part }) => part.name === "door" || part.name === "drawer-front");
  // Open furniture is seen by its boards, whatever the few drawers are made of.
  const doors = fronts.filter(({ part }) => part.name === "door");
  const seen = doors.length > 0 ? doors : fronts.length > 0 ? fronts : pieces;
  for (const { part, finish } of seen) if (finish in COLORS) area.set(finish as MaterialId, (area.get(finish as MaterialId) ?? 0) + part.w * part.h);
  return [...area].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "ldsp-white";
}

/**
 * Shape of the picture. The renders show low furniture with the wall over it
 * and leave the same air around everything, so a crop of this shape cuts off
 * only the room, never the furniture.
 */
export function pictureRatio(build: FurnitureBuild): number {
  const top = topOf(build);
  const framed = top < 1300 ? Math.max(top + 650, 1250) : top;
  const ratio = ((build.spec.width + 0.45 * build.spec.depth) * 1.2) / (framed * 1.24);
  return Math.round(Math.min(1.85, Math.max(0.72, ratio)) * 100) / 100;
}

const cache = new Map<string, SampleFacts>();
export function factsOf(sample: Sample): SampleFacts {
  const known = cache.get(sample.slug);
  if (known) return known;
  const { spec, selection } = sample;
  const build = made(spec, selection);
  const parts = numberParts(build, selection);
  const hardware = HARDWARE_TYPES.map((type) => ({
    type,
    qty: build.hardwareItems.filter((item) => item.type === type).reduce((sum, item) => sum + item.qty, 0),
    letters: build.hardwareItems.flatMap((item, i) => (item.type === type && item.places.length > 0 ? [letterOf(i)] : [])),
  }))
    .filter(({ qty }) => qty > 0)
    .sort((a, b) => b.qty - a.qty);
  const front = frontMaterial(build, selection);
  const facts: SampleFacts = {
    sample,
    kind: kindOf(spec),
    build,
    quote: priceOf(build, selection),
    parts,
    partCount: parts.reduce((sum, row) => sum + row.qty, 0),
    hardware,
    hardwareCount: hardware.reduce((sum, { qty }) => sum + qty, 0),
    front,
    color: COLORS[front],
    ratio: pictureRatio(build),
  };
  cache.set(sample.slug, facts);
  return facts;
}

export const samplesOf = (kind: FurnitureKind): Sample[] => samples.filter((sample) => kindOf(sample.spec) === kind);

/** How much of the price is board bought and not used: a small piece still takes whole sheets. */
function offcutShare({ quote: { lines, total }, parts }: SampleFacts): number {
  const lost = lines.reduce((sum, { key, material, qty, amount }) => {
    if (key !== "sheets") return sum;
    const used = parts.filter((row) => row.material === material).reduce((area, { a, b, qty: count }) => area + a * b * count, 0);
    return sum + amount * (1 - used / (qty * DEFAULT_SHEET.length * DEFAULT_SHEET.width));
  }, 0);
  return lost / total;
}
/** From here on the price looks like a mistake unless the card says why. */
const MUCH_OFFCUT = 0.3;

/** What the browser needs to filter and to write a caption. */
const FRONTS = new Set<PartName>(["door", "drawer-front"]);

export function cardOf(sample: Sample): CardFacts {
  const facts = factsOf(sample);
  const { kind, build, quote: price, color, ratio, front } = facts;
  // Boards only: a television on top is not furniture.
  const top = Math.max(...build.parts.map((part) => part.y + part.h));
  const { width, height, depth } = sample.spec;
  // Open furniture for clothes is seen by its boards: naming the material of its few drawers would mislead.
  const open = (kind === "walk-in" || kind === "wardrobe") && !build.parts.some((part) => part.name === "door");
  const fronted = !open && build.parts.some((part) => FRONTS.has(part.name));
  return { slug: sample.slug, title: sample.title, kind, front: fronted ? front : VARIANTS[sample.selection.tier][sample.selection.variant].body, open: !fronted, width, height, depth, price: price.total, days: price.leadDays, tier: sample.selection.tier, top: top > height + 20 ? Math.round(top) : null, style: sample.style, color, ratio, sheets: offcutShare(facts) >= MUCH_OFFCUT ? price.sheetCount : null };
}

/** The cheapest sample of a kind: "from" prices are prices of something one can open. */
export function cheapestOf(kind: FurnitureKind): SampleFacts | null {
  const all = samplesOf(kind).map(factsOf);
  return all.length === 0 ? null : all.reduce((best, item) => (item.quote.total < best.quote.total ? item : best));
}


/**
 * The same piece in all three budgets, in the look closest to the sample:
 * variant 1 is plain, 2 is wood everywhere, 3 is the special one of each tier.
 */
export function budgetsOf(sample: Sample): { selection: TierSelection; build: FurnitureBuild; quote: Quote; own: boolean }[] {
  const { spec, selection } = sample;
  const closed = !isWardrobe(spec) || spec.doors;
  return TIERS.map((tier) => {
    const own = tier === selection.tier;
    let variant = selection.variant;
    if (!own && variant === 3) {
      if (selection.tier === "economy") variant = 2;
      // Glass and mirror have no cheap relative: the plain doors stand in, never a wardrobe without doors.
      else if (tier === "economy") variant = closed && isWardrobe(spec) ? 1 : 2;
    }
    const choice = { tier, variant };
    const build = made(spec, choice);
    return { selection: choice, build, quote: priceOf(build, choice), own };
  });
}
