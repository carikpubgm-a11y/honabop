import type { AssemblyStep, FurnitureBuild, Part, PartName } from "@/lib/contracts";
import { t } from "@/lib/i18n";

const text = t.explode.steps;

/** Order of assembly inside one carcass, then of the whole. */
const STAGES = ["base", "dividers", "top", "back", "stand", "runners", "inside", "boxes", "join", "cover", "panels", "fronts", "doors"] as const;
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

/** Stages done on every carcass on its own, before the carcasses meet. */
const PER_UNIT = new Set<Stage>(["base", "dividers", "top", "back", "stand", "runners", "inside", "boxes"]);

/** Part ids and fasteners in the order they are put together. A fastener waits for the last thing it holds. */
export function assemblySteps(build: FurnitureBuild): AssemblyStep[] {
  const units = [...new Set(build.parts.flatMap((p) => (p.unit === undefined ? [] : [p.unit])))];
  const several = units.length > 1;
  const rank = (stage: Stage, unit: string | undefined) => {
    const s = STAGES.indexOf(stage);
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

  const at = new Map<string, { stage: Stage; unit: string | undefined }>();
  for (const part of build.parts) {
    const stage = STAGE_OF[part.name];
    at.set(part.id, { stage, unit: part.unit });
    slot(stage, part.unit).parts.push(part);
  }

  const places = new Map(build.hardwareItems.flatMap((item) => item.places.map((place) => [place.id, { item, place }] as const)));
  const placeAt = (id: string, trail: string[] = []): { stage: Stage; unit: string | undefined } => {
    const done = at.get(id);
    if (done) return done;
    const { item, place } = places.get(id)!;
    const held = place.joins.flatMap((a) => {
      if (a.kind === "part") return at.get(a.id) ?? [];
      return a.kind === "place" && places.has(a.id) && !trail.includes(a.id) ? placeAt(a.id, [...trail, id]) : [];
    });
    let last = held.reduce<{ stage: Stage; unit: string | undefined } | null>(
      (best, one) => (!best || rank(one.stage, one.unit) > rank(best.stage, best.unit) ? one : best),
      null,
    ) ?? { stage: "base", unit: place.unit };
    // Things that come after the boards they hold are already together.
    const later = (stage: Stage) => {
      if (rank(stage, last.unit) > rank(last.stage, last.unit)) last = { stage, unit: last.unit };
    };
    if (item.type === "unit-bolt") later("join");
    if (item.type === "leg" || item.type === "leg-screw") later("stand");
    if (item.type === "wall-bracket" || item.type === "wall-bracket-screw") later("stand");
    at.set(id, last);
    return last;
  };
  for (const [id, { item }] of places) {
    const { stage, unit } = placeAt(id);
    const { hardware } = slot(stage, unit);
    const line = hardware.get(item.key) ?? { key: item.key, placeIds: [] };
    line.placeIds.push(id);
    hardware.set(item.key, line);
  }

  const items = new Map(build.hardwareItems.map((item) => [item.key, item]));
  return [...slots]
    .sort(([a], [b]) => a - b)
    .map(([, { stage, unit, parts, hardware }], i) => ({
      no: i + 1,
      title: titleOf(stage, parts),
      ...(unit !== undefined && { unit: t.explode.unit(String(units.indexOf(unit) + 1)) }),
      partIds: parts.map((p) => p.id),
      hardware: [...hardware.values()].map(({ key, placeIds }) => {
        const { type, size } = items.get(key)!;
        return { key, type, size, qty: placeIds.length, placeIds };
      }),
    }));
}

function titleOf(stage: Stage, parts: Part[]): string {
  if (stage === "base") return parts.some((p) => p.name === "plinth") ? text.base : text.baseOnly;
  if (stage === "boxes") {
    const boxes = new Set(parts.map((p) => `${p.unit ?? ""}/${p.section ?? ""}/${p.drawer ?? ""}`)).size;
    return boxes === 1 ? text.box : text.boxes(boxes);
  }
  return text[stage];
}
