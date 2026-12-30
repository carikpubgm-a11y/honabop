import { DEFAULT_SHEET, type Anchor, type FurnitureBuild, type HardwareItem, type HardwarePlace, type HardwareType, type Part } from "@/lib/contracts";
import { drillHoles } from "./drill";
import { hingeSolids } from "./fasten";

/**
 * Independent checks for the tests of every kind of furniture. They look only
 * at the finished build, never at how the engine got there.
 */
interface Span {
  lo: [number, number, number];
  hi: [number, number, number];
}
const spanOf = ({ x, y, z, w, h, d }: { x: number; y: number; z: number; w: number; h: number; d: number }): Span => ({
  lo: [x, y, z],
  hi: [x + w, y + h, z + d],
});
const hit = (a: Span, b: Span) =>
  a.lo[0] < b.hi[0] && b.lo[0] < a.hi[0] && a.lo[1] < b.hi[1] && b.lo[1] < a.hi[1] && a.lo[2] < b.hi[2] && b.lo[2] < a.hi[2];
const meets = (a: Span, b: Span) =>
  a.lo[0] <= b.hi[0] && b.lo[0] <= a.hi[0] && a.lo[1] <= b.hi[1] && b.lo[1] <= a.hi[1] && a.lo[2] <= b.hi[2] && b.lo[2] <= a.hi[2];

/** Stand in the open and may touch no board. The rest goes into wood. */
const FITTINGS = new Set<HardwareType>(["hinge", "slide-pair", "handle", "rail-holder", "leg", "wall-bracket", "plinth-clip"]);
/** Wood fasteners that are meant to come out on the far side: into a nut or a handle. */
const THROUGH = new Set<HardwareType>(["unit-bolt", "handle-screw"]);
const OPEN_END = new Set<HardwareType>(["shelf-pin", "handle-screw", "wall-bracket-screw"]);

const NOWHERE = spanOf({ x: NaN, y: NaN, z: NaN, w: 0, h: 0, d: 0 });

const overlapping = (parts: Part[], spans: Span[]): string | null => {
  for (let i = 0; i < parts.length; i++)
    for (let j = i + 1; j < parts.length; j++) if (hit(spans[i]!, spans[j]!)) return `${parts[i]!.id} runs into ${parts[j]!.id}`;
  return null;
};

/** Whole numbers, no board inside another, cut list complete. */
export function partsDefect({ parts, cutList }: FurnitureBuild): string | null {
  for (const p of parts) {
    if (![p.x, p.y, p.z, p.w, p.h, p.d].every(Number.isInteger)) return `not integer: ${p.id}`;
    if (p.w <= 0 || p.h <= 0 || p.d <= 0) return `empty: ${p.id}`;
  }
  if (new Set(parts.map((p) => p.id)).size !== parts.length) return "duplicate id";
  const listed = cutList.flatMap((c) => c.partIds).sort();
  const cut = parts.filter((p) => p.role !== "metal").map((p) => p.id).sort();
  if (listed.join() !== cut.join()) return "cut list differs from parts";
  for (const c of cutList) {
    if (![c.a, c.b, c.cutA, c.cutB].every((v) => Number.isInteger(v) && v > 0)) return `bad size: ${c.name}`;
    if (c.qty !== c.partIds.length) return `quantity: ${c.name}`;
  }
  return overlapping(parts, parts.map(spanOf));
}

/** First thing wrong with the fasteners, or null. */
export function hardwareDefect(build: FurnitureBuild): string | null {
  const { parts, hardwareItems, hardware } = build;
  const boards = parts.map((part) => ({ part, board: spanOf(part) }));
  const spans = new Map(boards.map(({ part, board }) => [part.id, board]));
  const places = new Map<string, { item: HardwareItem; place: HardwarePlace; span: Span }>();
  const keys = new Set<string>();
  for (const item of hardwareItems) {
    if (keys.has(item.key) || item.key !== `${item.type}/${item.size}`) return `bad key ${item.key}`;
    keys.add(item.key);
    if (item.qty !== item.places.length || item.qty === 0) return `quantity ${item.key}`;
    if (item.rules.length === 0) return `no rule ${item.key}`;
    for (const place of item.places) {
      if (places.has(place.id)) return `duplicate ${place.id}`;
      places.set(place.id, { item, place, span: spanOf(place.box) });
    }
  }
  const qty = (type: HardwareType) => hardwareItems.reduce((sum, i) => sum + (i.type === type ? i.qty : 0), 0);
  if (hardware.hinges !== qty("hinge") || hardware.slides !== qty("slide-pair") || hardware.handles !== qty("handle")) return "hardware counts";

  const touches = (anchor: Anchor, span: Span): boolean => {
    if (anchor.kind === "floor") return span.lo[1] === 0;
    // The HDF back, 3 mm, may lie between a bracket and the wall.
    if (anchor.kind === "wall") return span.lo[2] <= 3;
    if (anchor.kind === "part") return meets(span, spans.get(anchor.id) ?? NOWHERE);
    const other = places.get(anchor.id);
    if (other?.item.type === "hinge") return hingeSolids(other.place).some((box) => meets(span, spanOf(box)));
    return meets(span, other?.span ?? NOWHERE);
  };
  const nameOf = (a: Anchor) => (a.kind === "part" || a.kind === "place" ? a.id : a.kind);

  /** Boards and fasteners that hold on to each other. */
  const parent = new Map<string, string>();
  const root = (id: string): string => {
    let top = id;
    while (parent.has(top)) top = parent.get(top)!;
    if (top !== id) parent.set(id, top);
    return top;
  };
  const tie = (a: string, b: string) => {
    if (root(a) !== root(b)) parent.set(root(a), root(b));
  };

  const inWood = new Map<string, { id: string; span: Span }[]>();
  const open: { id: string; span: Span }[] = [];
  for (const { item, place, span } of places.values()) {
    const [a, b] = place.joins;
    if (nameOf(a) === nameOf(b)) return `${place.id} joins a thing to itself`;
    for (const anchor of place.joins) {
      if (!touches(anchor, span)) return `${place.id} does not touch ${nameOf(anchor)}`;
      if (anchor.kind === "part" || anchor.kind === "place") tie(place.id, anchor.id);
    }
    if (Math.abs(place.axis[0]) + Math.abs(place.axis[1]) + Math.abs(place.axis[2]) !== 1) return `${place.id} axis`;
    if (item.type === "slide-pair") {
      const { x, y, z, w, h, d } = place.box;
      open.push({ id: place.id, span: spanOf({ x, y, z, w: 13, h, d }) }, { id: `${place.id} right`, span: spanOf({ x: x + w - 13, y, z, w: 13, h, d }) });
      continue;
    }
    if (FITTINGS.has(item.type)) {
      open.push({ id: place.id, span });
      continue;
    }
    const axis = place.axis.findIndex((v) => v !== 0);
    let inside = 0;
    for (const { part, board } of boards) {
      if (!hit(span, board)) continue;
      for (const i of [0, 1, 2] as const) if (i !== axis && (span.lo[i] < board.lo[i] || span.hi[i] > board.hi[i])) return `${place.id} comes out of ${part.id} sideways`;
      inside += Math.min(span.hi[axis]!, board.hi[axis]!) - Math.max(span.lo[axis]!, board.lo[axis]!);
      const tip = place.axis[axis]! > 0 ? span.hi[axis] === board.hi[axis] : span.lo[axis] === board.lo[axis];
      if (tip && !THROUGH.has(item.type)) return `${place.id} comes out through ${part.id}`;
      const named = place.joins.some((anchor) => anchor.kind === "part" && anchor.id === part.id);
      // The wall screw passes the back, the handle screw the drawer front.
      if (!named && !(item.type === "wall-bracket-screw" && part.role === "back") && !(item.type === "handle-screw" && part.role === "front"))
        return `${place.id} goes into ${part.id}`;
      tie(place.id, part.id);
      const others = inWood.get(part.id);
      if (others) others.push({ id: place.id, span });
      else inWood.set(part.id, [{ id: place.id, span }]);
    }
    if (inside === 0 && !(item.type === "wall-bracket-screw")) return `${place.id} is not in any board`;
    if (!OPEN_END.has(item.type) && inside !== span.hi[axis]! - span.lo[axis]!) return `${place.id} sticks out`;
    if (item.type === "shelf-pin") {
      const { x, w } = place.box;
      const panel = spans.get((place.joins[1] as { id: string }).id)!;
      const out = place.axis[0] < 0 ? { lo: panel.hi[0], hi: x + w } : { lo: x, hi: panel.lo[0] };
      open.push({ id: place.id, span: { lo: [out.lo, span.lo[1], span.lo[2]], hi: [out.hi, span.hi[1], span.hi[2]] } });
    }
  }

  for (const [partId, list] of inWood)
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) if (hit(list[i]!.span, list[j]!.span)) return `${list[i]!.id} meets ${list[j]!.id} in ${partId}`;
  for (let i = 0; i < open.length; i++) {
    const { id, span } = open[i]!;
    for (const { part, board } of boards) if (part.role !== "metal" && hit(span, board)) return `${id} hits ${part.id}`;
    for (let j = i + 1; j < open.length; j++) if (hit(span, open[j]!.span)) return `${id} hits ${open[j]!.id}`;
  }

  // Everything hangs together with something that stands on the floor or hangs on the wall.
  for (const { place } of places.values()) for (const { kind } of place.joins) if (kind === "wall" || kind === "floor") tie(place.id, "ground");
  for (const p of parts) if (p.y === 0 && (p.name === "side" || p.name === "divider")) tie(p.id, "ground");
  const loose = parts.find((p) => root(p.id) !== root("ground"));
  if (loose) return `${loose.id} is held by nothing`;

  return holeDefect(build, new Set(places.keys()));
}

function holeDefect(build: FurnitureBuild, places: Set<string>): string | null {
  const parts = new Map(build.parts.map((p) => [p.id, p]));
  const drilled = new Set<string>();
  for (const hole of drillHoles(build)) {
    const part = parts.get(hole.partId);
    if (!part || !places.has(hole.placeId)) return `hole of nothing: ${hole.placeId}`;
    drilled.add(hole.placeId);
    const { lo, hi } = spanOf(part);
    const axis = "xyz".indexOf(hole.face[0]!) as 0 | 1 | 2;
    if (hole.at[axis] !== (hole.face[1] === "-" ? lo[axis] : hi[axis])) return `hole of ${hole.placeId} is not on a face of ${part.id}`;
    const r = hole.diameter / 2;
    for (const i of [0, 1, 2] as const) if (i !== axis && (hole.at[i] - r < lo[i] || hole.at[i] + r > hi[i])) return `hole of ${hole.placeId} breaks the edge of ${part.id}`;
    const thickness = hi[axis] - lo[axis];
    if (hole.depth <= 0 || hole.through !== (hole.depth === thickness) || hole.depth > thickness) return `depth of ${hole.placeId}`;
  }
  const dry = new Set<HardwareType>(["back-nail", "slide-pair", "handle", "rail-holder", "leg", "wall-bracket", "plinth-clip"]);
  for (const item of build.hardwareItems)
    if (!dry.has(item.type)) for (const { id } of item.places) if (!drilled.has(id)) return `no hole for ${id}`;
  return null;
}

/** Outer size exactly as ordered. Hung furniture does not reach the floor, a hutch stands above the desk. */
export function sizeDefect({ spec, parts }: FurnitureBuild): string | null {
  const range = (from: "x" | "y" | "z", size: "w" | "h" | "d") => [
    Math.min(...parts.map((p) => p[from])),
    Math.max(...parts.map((p) => p[from] + p[size])),
  ];
  const [x0, x1] = range("x", "w");
  const [y0, y1] = range("y", "h");
  const [z0, z1] = range("z", "d");
  if (x0 !== 0 || x1 !== spec.width) return `width ${x0}..${x1}`;
  if (z0 !== 0 || z1 !== spec.depth) return `depth ${z0}..${z1}`;
  const hutch = spec.kind === "desk" && spec.hutch;
  if (hutch ? y1! <= spec.height : y1 !== spec.height) return `top ${y1}`;
  const off = build0(spec);
  if (off === 0 ? y0 !== 0 : y0! <= 0) return `bottom ${y0}`;
  return null;
}
/** 0: some board stands on the floor. 1: legs or the wall carry it. */
const build0 = (spec: FurnitureBuild["spec"]) => ("base" in spec && spec.base !== "plinth" ? 1 : 0);

/** No board is bigger than a sheet. A kitchen worktop is bought in lengths of up to 4 m. */
export function sheetDefect({ cutList, spec }: FurnitureBuild): string | null {
  const length = DEFAULT_SHEET.length - 2 * DEFAULT_SHEET.trim;
  const width = DEFAULT_SHEET.width - 2 * DEFAULT_SHEET.trim;
  for (const c of cutList) {
    if (c.role === "worktop" && spec.kind === "kitchen") continue;
    const [a, b] = c.role === "back" ? [Math.max(c.cutA, c.cutB), Math.min(c.cutA, c.cutB)] : [c.cutA, c.cutB];
    if (a > length || b > width) return `bigger than a sheet: ${c.name}`;
  }
  return null;
}
