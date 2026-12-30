import type { Drawings } from "@/lib/contracts";
import { front, side } from "./elevation";
import { exploded } from "./exploded";
import { part } from "./part";
import { sheet } from "./cutting";

/** Every drawing of an order, from the engine's parts. One unit of the viewBox is one millimetre on paper. */
export const drawings: Drawings = { front, side, exploded, part, sheet };
export { drillingPlans, partCard, partPatterns, partSheets, variantsOf, type Variant } from "./part";
export { whereabouts, zonesNote, zonesOf } from "./where";
export { mm } from "./svg";
export { stepDrawing } from "./exploded";
export { generalSheet } from "./general";
export { titleBlock, titleLine, type DocumentInfo } from "./title-block";
export { explodedSheet } from "./exploded";
export { PAPER } from "./svg";
