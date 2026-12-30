import {
  FURNITURE_KINDS,
  KIND_LIMITS,
  LIMITS,
  kindOf,
  type FurnitureBuild,
  type FurnitureKind,
  type FurnitureSpec,
  type HardwareRules,
  type SpecOf,
} from "@/lib/contracts";
import { t } from "@/lib/i18n";
import { buildWardrobe } from "./kinds/wardrobe";

type Builder<K extends FurnitureKind> = (spec: SpecOf<K>, rules?: HardwareRules) => FurnitureBuild;

/** null: not finished. A kind gets its builder only after its 10 000 random orders pass. */
const BUILDERS: { [K in FurnitureKind]: Builder<K> | null } = {
  wardrobe: buildWardrobe,
  "walk-in": null,
  chest: null,
  tv: null,
  bookcase: null,
  desk: null,
  kitchen: null,
};

export const readyKinds: readonly FurnitureKind[] = FURNITURE_KINDS.filter((kind) => BUILDERS[kind] !== null);

export function buildFurniture(spec: FurnitureSpec, rules?: HardwareRules): FurnitureBuild {
  // Broken input goes to the wardrobe builder, which explains it instead of throwing.
  const kind = spec && Object.hasOwn(BUILDERS, kindOf(spec)) ? kindOf(spec) : "wardrobe";
  const build = BUILDERS[kind] as Builder<FurnitureKind> | null;
  if (build) return build(spec, rules);
  return {
    spec,
    ok: false,
    parts: [],
    cutList: [],
    hardware: { hinges: 0, slides: 0, handles: 0, rails: 0 },
    hardwareItems: [],
    edgeMm: { body: 0, front: 0 },
    sectionWidths: [],
    errors: [{ code: "kind-not-ready", ...t.engine.issues.kindNotReady }],
    warnings: [],
  };
}

const DEFAULTS: { [K in FurnitureKind]: SpecOf<K> } = {
  wardrobe: { width: 1800, height: 2300, depth: 600, sections: ["shelves", "rail", "drawers"], doors: true, mount: "freestanding" },
  "walk-in": { kind: "walk-in", width: 2700, height: 2400, depth: 500, sections: ["rail", "drawers", "shelves", "rail"], mount: "wall-to-wall" },
  chest: { kind: "chest", width: 1200, height: 850, depth: 450, columns: ["drawers", "drawers"], rows: 4, base: "legs", mount: "freestanding" },
  tv: {
    kind: "tv", width: 2400, height: 500, lowHeight: 500, depth: 400, columns: ["drawer", "open", "drawer"], upper: "none", base: "legs", screen: 55, mount: "freestanding",
  },
  bookcase: { kind: "bookcase", width: 1600, height: 2100, depth: 320, columns: 3, rows: 5, closedRows: 1, base: "plinth", mount: "freestanding" },
  desk: { kind: "desk", width: 1400, height: 750, depth: 650, left: "panel", right: "drawers", hutch: false, mount: "freestanding" },
  kitchen: {
    kind: "kitchen", width: 2800, height: 2250, depth: 600, counterHeight: 870, upperDepth: 320, mount: "wall-to-wall",
    lower: [
      { type: "drawers", width: 600 },
      { type: "sink", width: 800 },
      { type: "dishwasher", width: 600 },
      { type: "oven", width: 600 },
      { type: "door", width: 200 },
    ],
    upper: [
      { type: "door", width: 600 },
      { type: "door", width: 800 },
      { type: "door", width: 600 },
      { type: "hood", width: 600 },
      { type: "open", width: 200 },
    ],
  },
};

const clamp = (value: number, { min, max }: { min: number; max: number }) => Math.min(max, Math.max(min, Math.round(value)));

export function defaultSpec(kind: FurnitureKind, size: { width?: number; height?: number; depth?: number } = {}): FurnitureSpec {
  const spec = DEFAULTS[kind];
  const limits = kind === "wardrobe" ? LIMITS : KIND_LIMITS[kind];
  return {
    ...spec,
    width: clamp(size.width ?? spec.width, limits.width),
    height: clamp(size.height ?? spec.height, limits.height),
    depth: clamp(size.depth ?? spec.depth, limits.depth),
  };
}
