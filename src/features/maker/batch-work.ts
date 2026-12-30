import { VARIANTS, type HardwareRules, type Order, type Remnant } from "@/lib/contracts";
import { buildFurniture, materialCutList, planCutting } from "@/lib/engine";
import { t } from "@/lib/i18n";
import { newOffcuts, offcutsOf, planWithRemnants, type NewOffcut, type RemnantPlan } from "./logic/remnants";
import { rulesOfOrder, sheetsOf, type PlanSheet } from "./order-work";
import { numbersByPart, partRows, type PartRow } from "./parts";

const text = t.maker.batch;
/** How hard to look for a tighter plan. Answers within a blink on a phone. */
const EFFORT = 1500;

/** Why an accepted order cannot be cut yet. An older order may not pass today's rules. */
export const blockedBy = (order: Order, rules?: HardwareRules) =>
  !order.siteMeasured ? text.locked : buildFurniture(order.spec, rulesOfOrder(order, rules)).ok ? null : text.cannotBuild;

const largest = (groups: Map<string, Order[]>) => [...groups.values()].sort((a, b) => b.length - a.length);

/** Same sheets for the body: most of the material can be shared, whatever the doors are. The biggest group first. */
export function groupByBody(orders: Order[]): Order[][] {
  const groups = new Map<string, Order[]>();
  for (const order of orders) {
    const { body } = VARIANTS[order.selection.tier][order.selection.variant];
    groups.set(body, [...(groups.get(body) ?? []), order]);
  }
  return largest(groups);
}

/** Same materials everywhere, so the sheets can be shared completely. The biggest group first. */
export function groupByMaterials(orders: Order[]): Order[][] {
  const groups = new Map<string, Order[]>();
  for (const order of orders) {
    const { body, front, door } = VARIANTS[order.selection.tier][order.selection.variant];
    const key = `${body}/${front}/${door}`;
    groups.set(key, [...(groups.get(key) ?? []), order]);
  }
  return largest(groups);
}

/** A, B, … Z, AA */
export const letterOf = (index: number): string => (index >= 26 ? letterOf(Math.floor(index / 26) - 1) : "") + String.fromCharCode(65 + (index % 26));

/** What cutting has to know of an order. */
export type CutOrder = Pick<Order, "id" | "number" | "spec" | "selection" | "cutRules">;

export interface BatchWork<T extends CutOrder = Order> {
  lists: { order: T; rows: PartRow[] }[];
  /** Every order on its own sheets. */
  alone: number;
  /** All together, new sheets only. */
  joined: number;
  /** Piece id of a joint plan to its order and its number in that order's list. */
  pieces: Map<string, { order: T; no: number }>;
  plans: ReturnType<typeof planCutting>;
}

const sheetCount = (plans: ReturnType<typeof planCutting>) => plans.reduce((sum, { nest }) => sum + nest.sheets.length, 0);

/** Every order by its own rules, `rules` are those the maker has now. */
export function batchOf<T extends CutOrder>(orders: T[], rules?: HardwareRules): BatchWork<T> {
  const built = orders.map((order) => ({ order, build: buildFurniture(order.spec, rulesOfOrder(order, rules)) }));
  const lists = built.map(({ order, build }) => ({ order, rows: partRows(build, order.selection) }));
  const items = built.map(({ order, build }) => ({
    orderRef: order.number,
    cutList: materialCutList(build, order.selection).cutList,
    selection: order.selection,
    spec: order.spec,
  }));
  const plans = planCutting(items);
  return {
    lists,
    plans,
    alone: items.reduce((sum, item) => sum + sheetCount(planCutting([item])), 0),
    joined: sheetCount(plans),
    // With several orders the engine puts the position of the order before the id of the piece: "2/side-1".
    pieces: new Map(lists.flatMap(({ order, rows }, i) => [...numbersByPart(rows)].map(([id, no]) => [lists.length > 1 ? `${i + 1}/${id}` : id, { order, no }] as const))),
  };
}

export interface ShelfWork {
  plans: RemnantPlan[];
  /** New sheets with the help of the shelf. */
  sheets: number;
  /** One entry for every piece taken: the same remnant twice when two are sawn. */
  used: Remnant[];
  offcuts: NewOffcut[];
}

export function withShelf({ plans }: Pick<BatchWork, "plans">, shelf: Remnant[]): ShelfWork {
  const mixed = planWithRemnants(plans, shelf, EFFORT);
  return {
    plans: mixed,
    sheets: sheetCount(mixed),
    used: mixed.flatMap(({ fromShelf }) => fromShelf.map(({ remnant }) => remnant)),
    offcuts: newOffcuts(mixed),
  };
}

/** Every drawing of the job in the order it is sawn: new sheets of a material, then its shelf pieces. */
export const batchSheets = (plans: RemnantPlan[]): PlanSheet[] =>
  plans.flatMap((plan) => [
    ...sheetsOf([plan]),
    ...plan.fromShelf.map(({ sheet, placements }, i) => ({
      key: `${plan.material}-shelf-${i}`,
      material: plan.material,
      index: i + 1,
      total: plan.fromShelf.length,
      sheet,
      placements,
      offcuts: offcutsOf(sheet, placements),
      shelf: true,
    })),
  ]);

export const offcutKey = ({ material, a, b }: Pick<NewOffcut, "material" | "a" | "b">) => `${material}/${a}/${b}`;

/** Something was moved in another window while this plan was open. */
export function isStale(chosen: Order[], used: Remnant[], orders: Order[], shelf: Remnant[]): "orders" | "shelf" | null {
  const now = new Map(orders.map((order) => [order.id, order]));
  const same = chosen.every((order) => {
    const current = now.get(order.id);
    return current?.status === "accepted" && current.siteMeasured && JSON.stringify([current.spec, current.selection]) === JSON.stringify([order.spec, order.selection]);
  });
  if (!same) return "orders";
  const left = new Map(shelf.map(({ id, qty }) => [id, qty]));
  for (const { id } of used) left.set(id, (left.get(id) ?? 0) - 1);
  return [...left.values()].some((qty) => qty < 0) ? "shelf" : null;
}
