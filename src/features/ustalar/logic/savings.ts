import type { FurnitureBuild, FurnitureSpec, MaterialCutPlan, MaterialId, PriceList, SectionKind, TierSelection } from "@/lib/contracts";
import { buildFurniture, materialCutList, planCutting } from "@/lib/engine";

/** White boards and oak-look fronts: the two stacks a small workshop saws most, one with grain and one without. */
export const SELECTION: TierSelection = { tier: "economy", variant: 2 };

const wardrobe = (width: number, height: number, depth: number, sections: SectionKind[]): FurnitureSpec => ({
  width, height, depth, sections, doors: true, mount: "freestanding",
});

/** Ordinary wardrobes of different sizes. They are examples, not anybody's orders. */
export const EXAMPLES = [
  { id: "A", spec: wardrobe(1200, 2200, 580, ["rail", "shelves"]) },
  { id: "B", spec: wardrobe(900, 2100, 450, ["shelves"]) },
  { id: "C", spec: wardrobe(1600, 2350, 600, ["rail", "drawers"]) },
  { id: "D", spec: wardrobe(1000, 2000, 500, ["rail", "shelves"]) },
  { id: "E", spec: wardrobe(1450, 2250, 600, ["shelves", "rail"]) },
  { id: "F", spec: wardrobe(1800, 2300, 600, ["shelves", "rail", "drawers"]) },
  { id: "G", spec: wardrobe(2100, 2300, 600, ["rail", "shelves", "rail"]) },
  { id: "H", spec: wardrobe(2400, 2400, 600, ["rail", "shelves", "drawers", "rail"]) },
] as const;
export type ExampleId = (typeof EXAMPLES)[number]["id"];

/** What the picture and the calculator start with. */
export const FIRST_CHOICE: readonly ExampleId[] = ["A", "B", "C", "D", "E"];

export interface Savings {
  /** All chosen orders on shared sheets, straight from the engine. */
  together: MaterialCutPlan[];
  rows: { material: MaterialId; separately: number; together: number }[];
  separately: number;
  shared: number;
  saved: number;
}

const itemOf = (id: string, build: FurnitureBuild) => ({
  orderRef: id,
  cutList: materialCutList(build, SELECTION).cutList,
  selection: SELECTION,
  spec: build.spec,
});
const items = new Map(EXAMPLES.map(({ id, spec }) => [id, itemOf(id, buildFurniture(spec))]));
const alone = new Map<ExampleId, MaterialCutPlan[]>();

/** One order cut on its own sheets. */
export function planAlone(id: ExampleId): MaterialCutPlan[] {
  const plan = alone.get(id) ?? planCutting([items.get(id)!]);
  alone.set(id, plan);
  return plan;
}

const total = (plans: MaterialCutPlan[]) => plans.reduce((sum, { nest }) => sum + nest.sheets.length, 0);

/** Both numbers are counted sheets of real cutting plans. Nothing is estimated. */
export function savingsOf(ids: readonly ExampleId[]): Savings {
  const together = ids.length > 0 ? planCutting(ids.map((id) => items.get(id)!)) : [];
  const separate = ids.flatMap(planAlone);
  const rows = together.map(({ material, nest }) => ({
    material,
    separately: total(separate.filter((plan) => plan.material === material)),
    together: nest.sheets.length,
  }));
  const separately = total(separate);
  const shared = total(together);
  return { together, rows, separately, shared, saved: separately - shared };
}

/** Whole soʻm: saved sheets of every material at this price list, sawing not counted. */
export const savedMoney = ({ rows }: Savings, prices: PriceList): number =>
  rows.reduce((sum, row) => sum + (row.separately - row.together) * prices.materials[row.material].amount, 0);
