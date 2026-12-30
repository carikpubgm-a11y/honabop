import {
  DEFAULT_SHEET,
  type BuildResult,
  type CutItem,
  type Edges,
  type FurnitureSpec,
  type HardwareRules,
  type Issue,
  type Part,
  type PartName,
  type PartRole,
} from "@/lib/contracts";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";
import { fasten, type Fixing } from "./fasten";

/** Body board, doors and drawer fronts. */
export const BOARD = 16;
/** HDF. */
export const BACK = 3;
export const DOOR_GAP = 3;
/** Air between the body and the closed door. */
export const DOOR_OFFSET = 2;
export const PLINTH = 80;
export const PLINTH_SETBACK = 40;
export const MIN_SECTION = 200;
export const SHELF_SETBACK = 20;
export const MAX_SHELF_SPAN = 800;
/** A wider section gets two doors. */
export const MAX_DOOR_WIDTH = 600;
const FRONT_EDGE = 2;
const BODY_EDGE = 0.4;

const USABLE_LENGTH = DEFAULT_SHEET.length - 2 * DEFAULT_SHEET.trim;
const USABLE_WIDTH = DEFAULT_SHEET.width - 2 * DEFAULT_SHEET.trim;

type Triple = [number, number, number];

/** Whole-number split of `total` into `count` parts that differ by at most 1. */
export function split(total: number, count: number): number[] {
  const base = Math.floor(total / count);
  const rest = total - base * count;
  return Array.from({ length: count }, (_, i) => base + (i < rest ? 1 : 0));
}

/** Rules a build was made with, for building it again in another variant. */
const usedRules = new WeakMap<object, HardwareRules>();
export const rulesOf = (build: object): HardwareRules | undefined => usedRules.get(build);

/** What a builder fills: boards, how they are held together, and what is wrong. */
export class Plan {
  readonly parts: Part[] = [];
  readonly fixings: Fixing[] = [];
  readonly errors: Issue[] = [];
  readonly warnings: Issue[] = [];
  private readonly count = new Map<PartName, number>();

  add(name: PartName, role: PartRole, [x, y, z]: Triple, [w, h, d]: Triple, extra: Partial<Part> = {}): Part {
    const no = (this.count.get(name) ?? 0) + 1;
    this.count.set(name, no);
    const part: Part = { id: `${name}-${no}`, name, role, x, y, z, w, h, d, grain: grainAxis(role, w, h, d) };
    for (const [key, value] of Object.entries(extra)) if (value !== undefined) Object.assign(part, { [key]: value });
    this.parts.push(part);
    return part;
  }

  fix(...fixings: Fixing[]) {
    this.fixings.push(...fixings);
  }

  /** One message per problem, however many sections have it. */
  refuse(issue: Issue) {
    if (!this.errors.some((e) => e.code === issue.code && e.section === issue.section)) this.errors.push(issue);
  }

  finish<S extends FurnitureSpec>(spec: S, sectionWidths: number[], rules: HardwareRules): BuildResult<S> {
    if (this.errors.length > 0) return rejected(spec, this.errors);
    const { parts } = this;
    const cutList = toCutList(parts);
    // The section limits already rule this out; a wrong saw list is too costly to trust that.
    for (const { name, role, a, b, cutA, cutB } of cutList) {
      // Worktops are bought in lengths of up to 4 m.
      if (role === "worktop" && spec.kind === "kitchen") continue;
      if (role === "back" ? fitsRotated(cutA, cutB) : cutA <= USABLE_LENGTH && cutB <= USABLE_WIDTH) continue;
      this.errors.push({
        code: "part-too-big",
        field: "sections",
        message: t.engine.issues.partTooBig.message(t.engine.parts[name], formatMm(a), formatMm(b)),
        fix: t.engine.issues.partTooBig.fix,
      });
    }
    if (this.errors.length > 0) return rejected(spec, this.errors);

    const { items, missing } = fasten(parts, this.fixings, rules);
    const first = missing[0];
    if (first !== undefined) {
      const text = t.engine.issues.noRoomForHardware;
      return rejected(spec, [{ code: "interior", field: "interior", message: text.message(t.engine.hardware[first]), fix: text.fix }]);
    }
    const qty = (type: string) => items.reduce((sum, item) => sum + (item.type === type ? item.qty : 0), 0);
    const build: BuildResult<S> = {
      spec,
      ok: true,
      parts,
      cutList,
      hardwareItems: items,
      hardware: { hinges: qty("hinge"), slides: qty("slide-pair"), handles: qty("handle"), rails: this.count.get("rail") ?? 0 },
      edgeMm: bandingByRole(cutList),
      sectionWidths,
      errors: [],
      warnings: this.warnings,
    };
    usedRules.set(build, rules);
    return build;
  }
}

export function rejected<S extends FurnitureSpec>(spec: S, errors: Issue[]): BuildResult<S> {
  return {
    spec,
    ok: false,
    parts: [],
    cutList: [],
    hardwareItems: [],
    hardware: { hinges: 0, slides: 0, handles: 0, rails: 0 },
    edgeMm: { body: 0, front: 0 },
    sectionWidths: [],
    errors,
    warnings: [],
  };
}

/** Banded length in mm. HDF is never banded. */
export function bandingByRole(cutList: CutItem[]): BuildResult["edgeMm"] {
  const total = { body: 0, front: 0 };
  for (const { role, a, b, qty, edges } of cutList) {
    const alongA = (edges.a1 > 0 ? a : 0) + (edges.a2 > 0 ? a : 0);
    const alongB = (edges.b1 > 0 ? b : 0) + (edges.b2 > 0 ? b : 0);
    total[role === "body" ? "body" : "front"] += (alongA + alongB) * qty;
  }
  return total;
}

export const fitsRotated = (a: number, b: number) => Math.max(a, b) <= USABLE_LENGTH && Math.min(a, b) <= USABLE_WIDTH;
export const LONGEST_BOARD = USABLE_LENGTH;

function grainAxis(role: PartRole, w: number, h: number, d: number): Part["grain"] {
  if (role === "front" || role === "door") return "y";
  const longest = Math.max(w, h, d);
  return w === longest ? "x" : h === longest ? "y" : "z";
}

/** Direction of the front edge of a body part. */
const VISIBLE_EDGE: Partial<Record<PartName, Part["grain"]>> = {
  side: "y",
  divider: "y",
  "drawer-liner": "y",
  "drawer-side": "z",
};

/**
 * A top that lies on the sides shows its sawn ends, except where another board
 * stands against them. A top between the sides never does.
 */
function openEnds(part: Part, parts: Part[]): number {
  const shown = (end: number, side: -1 | 1) =>
    !parts.some(
      (other) =>
        other !== part &&
        other.role !== "metal" &&
        (side < 0 ? other.x + other.w : other.x) === end &&
        other.y < part.y + part.h &&
        part.y < other.y + other.h &&
        other.z < part.z + part.d &&
        part.z < other.z + other.d,
    );
  return Number(shown(part.x, -1)) + Number(shown(part.x + part.w, 1));
}

/** Furniture on legs, and a TV unit hung as low, is seen from above: nobody looks at the lower ends of its sides. */
const HANGS_FROM = 150;

/** A side of a wall unit shows its sawn lower end, unless it stands on another board. */
const hangs = (part: Part, parts: Part[]) =>
  part.y > HANGS_FROM &&
  !parts.some(
    (other) =>
      other.role !== "metal" && other.y + other.h === part.y && other.x < part.x + part.w && part.x < other.x + other.w && other.z < part.z + part.d && part.z < other.z + other.d,
  );

function edgesOf(part: Part, parts: Part[]): Edges {
  if (part.role === "front" || part.role === "door" || part.role === "worktop")
    return { a1: FRONT_EDGE, a2: FRONT_EDGE, b1: FRONT_EDGE, b2: FRONT_EDGE };
  if (part.role === "back") return { a1: 0, a2: 0, b1: 0, b2: 0 };
  const alongGrain = (VISIBLE_EDGE[part.name] ?? "x") === part.grain;
  const front = BODY_EDGE;
  if (part.name === "top") {
    const open = openEnds(part, parts);
    const [one, two] = [open > 0 ? BODY_EDGE : 0, open > 1 ? BODY_EDGE : 0];
    return alongGrain ? { a1: front, a2: 0, b1: one, b2: two } : { a1: one, a2: two, b1: front, b2: 0 };
  }
  if (part.name === "side" && alongGrain && hangs(part, parts)) return { a1: front, a2: 0, b1: 0, b2: BODY_EDGE };
  return { a1: alongGrain ? front : 0, a2: 0, b1: alongGrain ? 0 : front, b2: 0 };
}

function toCutList(parts: Part[]): CutItem[] {
  const items = new Map<string, CutItem>();
  for (const part of parts) {
    if (part.role === "metal") continue;
    const size = { x: part.w, y: part.h, z: part.d };
    const thickness = part.w < part.h && part.w < part.d ? "x" : part.h < part.d ? "y" : "z";
    const across = (["x", "y", "z"] as const).find((axis) => axis !== thickness && axis !== part.grain)!;
    const a = size[part.grain];
    const b = size[across];
    const edges = edgesOf(part, parts);
    const key = `${part.name}|${a}|${b}|${edges.a1}|${edges.a2}|${edges.b1}|${edges.b2}`;
    const existing = items.get(key);
    if (existing) {
      existing.qty++;
      existing.partIds.push(part.id);
      continue;
    }
    // Banding thinner than 1 mm is within the saw's tolerance and is not subtracted.
    const thick = (edge: number) => (edge >= 1 ? edge : 0);
    items.set(key, {
      name: part.name,
      role: part.role,
      a,
      b,
      cutA: a - thick(edges.b1) - thick(edges.b2),
      cutB: b - thick(edges.a1) - thick(edges.a2),
      edges,
      qty: 1,
      partIds: [part.id],
    });
  }
  return [...items.values()];
}
