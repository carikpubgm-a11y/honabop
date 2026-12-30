import type { FurnitureBuild } from "@/lib/contracts";
import { BACK, BOARD } from "./panels";
import { HOOD_HEIGHT, OVEN, PIPE_SPACE, UPPER_GAP, WORKTOP } from "./kinds/kitchen";
import { LEG_HEIGHT } from "./kinds/common";
import { screenSize } from "./kinds/tv";

export interface Appliance {
  type: "sink" | "hob" | "oven" | "dishwasher" | "hood" | "screen";
  /** Lower or upper module it belongs to. */
  section?: number;
  /** Goes down through the worktop: its x, z, w, d are the hole to cut. */
  cutout: boolean;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
}

/** Air between a cut-out and the boards around it. */
const AIR = 10;

/**
 * Room for what the customer buys elsewhere. Nothing here is made by the
 * maker or priced; drawings and pictures need it, and so does the worktop.
 */
export function appliancesOf(build: FurnitureBuild): Appliance[] {
  const { ok, spec, parts } = build;
  if (!ok) return [];
  if (spec.kind === "tv" && spec.screen > 0) {
    const { width: w, height: h } = screenSize(spec.screen);
    const above = parts.filter((p) => p.y >= spec.lowHeight).reduce((y, p) => Math.min(y, p.y), spec.lowHeight + h + 100);
    return [{ type: "screen", cutout: false, x: Math.round((spec.width - w) / 2), y: spec.lowHeight + Math.floor((above - spec.lowHeight - h) / 2), z: 0, w, h, d: 60 }];
  }
  if (spec.kind !== "kitchen") return [];
  const list: Appliance[] = [];
  const under = spec.counterHeight - WORKTOP;
  const bodyFront = spec.depth - 20 - BOARD - 2;
  let x = 0;
  spec.lower.forEach(({ type, width }, section) => {
    if (type === "sink" || type === "hob") {
      const w = Math.min(width - 2 * BOARD - 2 * AIR, type === "sink" ? 760 : 560);
      const z0 = PIPE_SPACE + BACK + BOARD + AIR;
      const free = bodyFront - BOARD - AIR - z0;
      const d = Math.min(free, type === "sink" ? 440 : 490);
      const h = type === "sink" ? 200 : 55;
      list.push({ type, section, cutout: true, x: x + Math.round((width - w) / 2), y: spec.counterHeight - h, z: z0 + free - d, w, h, d });
    }
    if (type === "oven") list.push({ type, section, cutout: false, x: x + BOARD, y: under - BOARD - OVEN.height, z: bodyFront - 550 < PIPE_SPACE ? PIPE_SPACE : bodyFront - 550, w: width - 2 * BOARD, h: OVEN.height, d: Math.min(550, bodyFront - PIPE_SPACE) });
    if (type === "dishwasher") {
      const [first, last] = [section === 0 ? BOARD : 0, section === spec.lower.length - 1 && section > 0 ? BOARD : 0];
      list.push({ type, section, cutout: false, x: x + first, y: LEG_HEIGHT, z: PIPE_SPACE, w: width - first - last, h: under - LEG_HEIGHT, d: spec.depth - 20 - PIPE_SPACE });
    }
    x += width;
  });
  x = 0;
  spec.upper.forEach(({ type, width }, section) => {
    if (type === "hood") list.push({ type, section, cutout: false, x, y: spec.counterHeight + UPPER_GAP, z: 0, w: width, h: HOOD_HEIGHT, d: spec.upperDepth });
    x += width;
  });
  return list;
}
