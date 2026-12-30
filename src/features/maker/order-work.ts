import { ORDER_STATUSES, type FurnitureBuild, type HardwareRules, type MaterialCutPlan, type NestPlacement, type Order, type Sheet } from "@/lib/contracts";
import { buildFurniture, materialCutList, numberParts, planCutting } from "@/lib/engine";
import { offcutsOf } from "./logic/remnants";
import { numbersByPart, partRows, type PartRow } from "./parts";

/**
 * Everything the workshop needs for one order, counted once. The page, the CSV,
 * the documents and the 3D view all read this, so their numbers cannot differ.
 */
export interface OrderWork {
  build: FurnitureBuild;
  rows: PartRow[];
  /** Empty until the place is measured: a preliminary size must not be sawn. */
  plans: MaterialCutPlan[];
  /** Part id to its number. */
  numbers: Map<string, number>;
  pieces: number;
  fasteners: number;
  sheets: number;
}

/** A cut order is counted by the rules it was cut by, any other by those the maker has now. */
export const rulesOfOrder = ({ cutRules }: Pick<Order, "cutRules">, current: HardwareRules | undefined) => cutRules ?? current;

export const isCut = ({ status }: Pick<Order, "status">) => ORDER_STATUSES.indexOf(status) >= ORDER_STATUSES.indexOf("cut");

/** `current`: the rules of the maker. */
export function workOf(order: Pick<Order, "spec" | "selection" | "siteMeasured" | "cutRules">, current?: HardwareRules): OrderWork {
  const { spec, selection, siteMeasured } = order;
  const build = buildFurniture(spec, rulesOfOrder(order, current));
  const rows = build.ok ? partRows(build, selection) : [];
  const plans = siteMeasured && build.ok ? planCutting([{ cutList: materialCutList(build, selection).cutList, selection, spec }]) : [];
  return {
    build,
    rows,
    plans,
    numbers: numbersByPart(rows),
    pieces: rows.reduce((sum, { item }) => sum + item.qty, 0),
    fasteners: build.hardwareItems.reduce((sum, { qty }) => sum + qty, 0),
    sheets: plans.reduce((sum, { nest }) => sum + nest.sheets.length, 0),
  };
}

/** What the drawings take. */
export const drawingInput = ({ build, plans }: OrderWork, selection: Order["selection"]) => ({ build, selection, parts: numberParts(build, selection, plans) });

/** One sheet of a plan, on its own. */
export interface PlanSheet {
  key: string;
  material: MaterialCutPlan["material"];
  /** 1-based, among the sheets of its material. */
  index: number;
  total: number;
  sheet: Sheet;
  placements: NestPlacement[];
  offcuts: ReturnType<typeof offcutsOf>;
  /** A piece from the shelf, not a new sheet. */
  shelf?: boolean;
}

export const sheetsOf = (plans: MaterialCutPlan[]): PlanSheet[] =>
  plans.flatMap(({ material, nest }) =>
    nest.sheets.map(({ placements }, i) => ({
      key: `${material}-${i}`,
      material,
      index: i + 1,
      total: nest.sheets.length,
      sheet: nest.sheet,
      placements,
      offcuts: offcutsOf(nest.sheet, placements),
    })),
  );
