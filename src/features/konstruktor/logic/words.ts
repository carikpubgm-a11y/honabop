import { MATERIALS, VARIANTS, isWardrobe, variantSchema, type FurnitureSpec, type MaterialId, type Tier, type TierSelection, type VariantIndex } from "@/lib/contracts";
import { piecesOf } from "@/features/viewer3d/pieces";
import { specForSelection } from "@/lib/engine";
import { t } from "@/lib/i18n";
import { buildOf } from "./edit";

const { options, inside } = t.konstruktor;

/** The same things in a row are said once: "Tortma × 2, Ochiq". */
function list(names: string[]): string {
  const runs: { name: string; count: number }[] = [];
  for (const name of names) {
    const last = runs.at(-1);
    if (last?.name === name) last.count++;
    else runs.push({ name, count: 1 });
  }
  return runs.map(({ name, count }) => (count > 1 ? `${name} × ${count}` : name)).join(", ");
}

/** What is inside, short enough for one row of a table. */
export function insideText(spec: FurnitureSpec): string {
  if (isWardrobe(spec) || spec.kind === "walk-in") return list(spec.sections.map((kind) => inside.kinds[kind]));
  switch (spec.kind) {
    case "chest":
    case "tv":
      return list(spec.columns.map((column) => options.cells[column]));
    case "bookcase":
      return [options.grid(spec.columns, spec.rows), ...(spec.closedRows > 0 ? [options.behindDoors(spec.closedRows)] : [])].join(", ");
    case "desk":
      return list([options.cells[spec.left], options.cells[spec.right], ...(spec.hutch ? [options.hutch] : [])]);
    case "kitchen":
      return [list(spec.lower.map(({ type }) => options.lowers[type])), ...(spec.upper.length === 0 ? [options.noUpper] : [])].join(", ");
  }
}

/** Something in the picture is bought elsewhere and is not in the price. */
export const hasEquipment = (spec: FurnitureSpec) => spec.kind === "kitchen" || (spec.kind === "tv" && spec.screen > 0);

const hasDoors = (spec: FurnitureSpec) => buildOf(spec).parts.some((part) => part.name === "door");

/** The words for a variant. Only a wardrobe loses its doors in the open one, so other kinds need their own. */
export function lookName(spec: FurnitureSpec, { tier, variant }: TierSelection): string {
  const { looks } = t.konstruktor.look;
  if (!isWardrobe(spec) && tier === "economy" && variant === 3) return looks.allWood;
  if (!isWardrobe(spec) && tier === "premium" && variant === 3 && !hasDoors(spec)) return looks.paintedInWood;
  return t.configurator.budget.variants[tier][variant];
}

/** For a narrow card. What the board is made of stands in the line under the cards. */
export const shortLook = (spec: FurnitureSpec, selection: TierSelection) => {
  const { allWood, allWoodShort } = t.konstruktor.look.looks;
  const name = lookName(spec, selection);
  return name === allWood ? allWoodShort : name.replace(/ (LDSP|MDF)$/, "");
};

/** Variants that differ in this piece: without doors, two that differ only in their doors are the same thing. */
export function variantsOf(spec: FurnitureSpec, { tier, variant }: TierSelection): VariantIndex[] {
  if (isWardrobe(spec) || hasDoors(spec)) return variantSchema.options.map((option) => option.value);
  const look = (v: VariantIndex) => lookKey(tier, v);
  return variantSchema.options
    .map((option) => option.value)
    .filter((v, _, all) => v === variant || (look(v) !== look(variant) && all.findIndex((other) => look(other) === look(v)) === all.indexOf(v)));
}
const lookKey = (tier: Tier, variant: VariantIndex) => {
  const { body, front, worktop } = VARIANTS[tier][variant];
  return [body, front, worktop].join();
};

const FRONTS: string[] = ["door", "drawer-front"];

/** What the piece looks like in this variant: the material seen most from the front, and that of the body where it is another one. */
export function surfacesOf(spec: FurnitureSpec, selection: TierSelection): { front: MaterialId; body: MaterialId | null; doors: boolean } {
  const { body } = VARIANTS[selection.tier][selection.variant];
  const pieces = piecesOf(buildOf(specForSelection(spec, selection)), selection);
  const area = new Map<MaterialId, number>();
  for (const { part, finish } of pieces)
    if (FRONTS.includes(part.name) && finish in MATERIALS) area.set(finish as MaterialId, (area.get(finish as MaterialId) ?? 0) + part.w * part.h);
  const [front = body] = [...area].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  return { front, body: front === body ? null : body, doors: pieces.some(({ part }) => part.name === "door") };
}
