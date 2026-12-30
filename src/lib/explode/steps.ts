import type { AssemblyStep, FurnitureBuild, HardwareType, Part, PartName } from "@/lib/contracts";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";

const text = t.explode.steps;

/** Order of assembly inside one carcass, then of the whole. */
const STAGES = ["base", "dividers", "top", "back", "stand", "runners", "inside", "boxes", "hang", "join", "cover", "panels", "fronts", "doors"] as const;
type Stage = (typeof STAGES)[number];

const STAGE_OF: Record<PartName, Stage> = {
  side: "base",
  bottom: "base",
  plinth: "base",
  stretcher: "base",
  divider: "dividers",
  modesty: "dividers",
  top: "top",
  back: "back",
  "drawer-liner": "runners",
  shelf: "inside",
  rail: "inside",
  "drawer-side": "boxes",
  "drawer-inner-front": "boxes",
  "drawer-back": "boxes",
  "drawer-bottom": "boxes",
  worktop: "cover",
  backsplash: "panels",
  filler: "panels",
  "drawer-front": "fronts",
  door: "doors",
};

interface Spot {
  stage: Stage;
  unit: string | undefined;
}

/** Stages done on every carcass on its own, before the carcasses meet. */
const PER_UNIT = new Set<Stage>(["base", "dividers", "top", "back", "stand", "runners", "inside", "boxes"]);

/** Part ids and fasteners in the order they are put together. A fastener waits for the last thing it holds. */
export function assemblySteps(build: FurnitureBuild): AssemblyStep[] {
  const units = [...new Set(build.parts.flatMap((p) => (p.unit === undefined ? [] : [p.unit])))];
  const several = units.length > 1;
  // A shelf standing on a desk top is built after the top is on.
  const cover = build.parts.find((p) => p.name === "worktop");
  const onTop = new Set(cover ? units.filter((unit) => Math.min(...build.parts.filter((p) => p.unit === unit).map((p) => p.y)) === cover.y + cover.h) : []);
  const rank = (stage: Stage, unit: string | undefined) => {
    const s = STAGES.indexOf(stage);
    if (unit !== undefined && onTop.has(unit) && (PER_UNIT.has(stage) || stage === "hang")) return 1000 + STAGES.indexOf("cover") + (s + 1) / 100;
    if (!several || !PER_UNIT.has(stage)) return 1000 + s;
    return (unit === undefined ? units.length : units.indexOf(unit)) * STAGES.length + s - 1000 * units.length;
  };

  interface Slot {
    stage: Stage;
    unit: string | undefined;
    parts: Part[];
    hardware: Map<string, { key: string; placeIds: string[] }>;
  }
  const slots = new Map<number, Slot>();
  const slot = (stage: Stage, unit: string | undefined) => {
    const key = rank(stage, unit);
    let found = slots.get(key);
    if (!found) slots.set(key, (found = { stage, unit: several && PER_UNIT.has(stage) ? unit : undefined, parts: [], hardware: new Map() }));
    return found;
  };

  const at = new Map<string, Spot>();
  for (const part of build.parts) {
    // One plinth under several cabinets goes on when they stand together.
    const stage = several && part.unit === undefined && part.name === "plinth" ? "panels" : STAGE_OF[part.name];
    at.set(part.id, { stage, unit: part.unit });
    slot(stage, part.unit).parts.push(part);
  }

  const places = new Map(build.hardwareItems.flatMap((item) => item.places.map((place) => [place.id, { item, place }] as const)));
  const later = (a: Spot, b: Spot) => (rank(b.stage, b.unit) > rank(a.stage, a.unit) ? b : a);
  for (const [id, { item, place }] of places) {
    const held = place.joins.flatMap((a) => (a.kind === "part" ? (at.get(a.id) ?? []) : []));
    let spot = held.length > 0 ? held.reduce(later) : { stage: "base" as Stage, unit: place.unit };
    // Things that come after the boards they hold are already together.
    if (item.type === "unit-bolt") spot = later(spot, { stage: "join", unit: spot.unit });
    if (item.type.startsWith("leg") || item.type.startsWith("wall-bracket")) spot = later(spot, { stage: "stand", unit: spot.unit });
    at.set(id, spot);
  }
  // A fitting and its screws name each other: pass the latest step along until nothing changes.
  for (let changed = true; changed; ) {
    changed = false;
    for (const [id, { place }] of places)
      for (const a of place.joins) {
        const own = at.get(id)!;
        const other = a.kind === "place" ? at.get(a.id) : undefined;
        if (!other || later(own, other) === own) continue;
        at.set(id, other);
        changed = true;
      }
  }
  // Into the wall goes only what stands already: one step of its own, with the height in its title.
  for (const [id, { item, place }] of places)
    if (item.type === "wall-bracket-screw" && place.joins.some((a) => a.kind === "wall")) at.set(id, { stage: "hang", unit: onTop.has(at.get(id)!.unit!) ? at.get(id)!.unit : undefined });
  for (const [id, { item }] of places) {
    const { stage, unit } = at.get(id)!;
    const { hardware } = slot(stage, unit);
    const line = hardware.get(item.key) ?? { key: item.key, placeIds: [] };
    line.placeIds.push(id);
    hardware.set(item.key, line);
  }

  const items = new Map(build.hardwareItems.map((item) => [item.key, item]));
  // Cabinets on the wall are drawn together first and only then tightened: the screws stay a little loose.
  const stages = new Set([...slots.values()].filter((own) => own.hardware.size > 0).map((own) => own.stage));
  const loose = stages.has("hang") && stages.has("join");
  const hangTitle = (ids: string[]) => {
    const own = ids.map((id) => places.get(id)!.place);
    const heights = [...new Set(own.map((place) => place.at[1]))].sort((a, b) => a - b);
    return text.hang(new Set(own.map((place) => place.unit)).size > 1, heights.map(formatNumber).join(", "), loose);
  };
  return [...slots]
    .sort(([a], [b]) => a - b)
    .map(([, { stage, unit, parts, hardware }], i) => ({
      no: i + 1,
      title: stage === "hang" ? hangTitle([...hardware.values()].flatMap((own) => own.placeIds)) : stage === "join" && loose ? text.joinHung : titleOf(stage, parts, new Set([...hardware.keys()].map((key) => items.get(key)!.type))),
      ...(unit !== undefined && { unit: t.explode.unit(String(units.indexOf(unit) + 1)) }),
      partIds: parts.map((p) => p.id),
      hardware: [...hardware.values()].map(({ key, placeIds }) => {
        const { type, size } = items.get(key)!;
        return { key, type, size, qty: placeIds.length, placeIds };
      }),
    }));
}

function titleOf(stage: Exclude<Stage, "hang">, parts: Part[], types: ReadonlySet<HardwareType>): string {
  if (stage === "stand") return !types.has("wall-bracket") ? text.legs : !types.has("leg") ? text.brackets : text.stand;
  if (stage === "inside") {
    const [shelves, rails] = [parts.some((p) => p.name === "shelf"), parts.some((p) => p.name === "rail")];
    const [pins, screws] = [types.has("shelf-pin"), types.has("confirmat")];
    const words = pins && screws ? text.someFixed : screws ? text.fixedShelves : text.shelves;
    return shelves && rails ? text.inside(words) : shelves ? words : text.rails;
  }
  if (stage === "base") return parts.some((p) => p.name === "plinth") ? text.base : text.baseOnly;
  if (stage === "boxes") {
    const boxes = new Set(parts.map((p) => `${p.unit ?? ""}/${p.section ?? ""}/${p.drawer ?? ""}`)).size;
    return boxes === 1 ? text.box : text.boxes(boxes);
  }
  if (stage === "panels") {
    const has = (name: PartName) => parts.some((p) => p.name === name);
    const names = [has("plinth") && text.plinth, has("backsplash") && text.backsplash, has("filler") && text.filler].filter((name) => name !== false);
    return text.panels(names);
  }
  return text[stage];
}
