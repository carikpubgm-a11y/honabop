import type { Anchor, HardwareItem, HardwarePlace, HardwareRuleName, HardwareRules, HardwareType, Part, Vec3 } from "@/lib/contracts";

/**
 * How boards are held together. Builders only say *what* is joined; where each
 * fastener goes and how many there are follows from the boards and the rules.
 */
export type Fixing =
  /** `face` is screwed onto the edge of `edge`. "hidden": cams, no head on the outside. `cam`: side of `edge` the cam is drilled from. */
  | { kind: "joint"; face: Part; edge: Part; hidden?: boolean; cam?: 1 | -1 }
  /** A free shelf on pins. */
  | { kind: "pins"; shelf: Part; panels: [Part, Part] }
  | { kind: "rail"; rail: Part; panels: [Part, Part]; above: Part }
  | { kind: "slides"; panels: [Part, Part]; sides: [Part, Part] }
  | { kind: "hinges"; door: Part; panel: Part }
  /** `inner`: board behind a drawer front, the screws go through both. `y`: centre, for doors. */
  | { kind: "handle"; front: Part; inner?: Part; y?: number }
  /** Two boards face to face, screwed from `from` into `into`. */
  | { kind: "screws"; from: Part; into: Part }
  /** HDF nailed to every board it touches. */
  | { kind: "back"; board: Part; onto: Part[] }
  /** `front`: z of the middle of the front row. `plinths` are clipped to it. */
  | { kind: "legs"; board: Part; front: number; plinths?: Part[] }
  /** Angles under `board`, to the wall. Hung furniture always has them, standing furniture from a height on. */
  | { kind: "brackets"; board: Part; hung?: boolean }
  | { kind: "bolts"; panels: [Part, Part] }
  | { kind: "worktop"; stretcher: Part; top: Part };

type V = [number, number, number];
type Axis = 0 | 1 | 2;
type Sign = 1 | -1;
interface Span {
  lo: V;
  hi: V;
}
interface Board extends Span {
  part: Part;
}
type Pattern = readonly (readonly [number, number])[];

/** Wood left between two holes. */
const HOLE_GAP = 2;
/** Nothing is drilled closer than this to the end of a joint. */
const EDGE = 8;
/** A short joint takes no more fasteners than fit at this distance. */
const TIGHT = 24;
/** 3.5×16 screws hold a 2 mm plate, so 14 mm go into the wood. */
const SCREW = { size: "3.5×16", r: 1.75, length: 16, into: 14 } as const;
const CONFIRMAT = { r: 3.5, length: 50 } as const;
const DOWEL = { r: 4, face: 11, edge: 19 } as const;
export const CAM = { r: 7.5, depth: 12, reach: 34, bolt: 11 } as const;
const PIN = { r: 2.5, into: 7, out: 9, front: 35, back: 37 } as const;
/** `cup`: middle of the cup from the edge of the door. `line`: middle of the plate from the front edge of the panel. */
export const HINGE = { cup: 22.5, cupR: 17.5, cupDepth: 12, half: 26, thick: 11, reach: 60, line: 37, screwX: 9.5, screwY: 22.5, plate: 16 } as const;
const RUNNER = { height: 45, gap: 13, end: 35 } as const;
export const HANDLE = { hole: 128, length: 136, thick: 10, out: 32, edge: 40, level: 1050 } as const;
const HOLDER = { thick: 12, over: 6 } as const;
const LEG = { r: 25 } as const;
export const BRACKET = { width: 40, height: 30, depth: 22 } as const;
const WALL_SCREW = { r: 2.5, length: 50 } as const;
const BOLT = { r: 3, room: 6 } as const;
const LONG_SCREW = { r: 2, length: 30 } as const;
const NAIL = { r: 1, length: 25 } as const;
const BACK_THICKNESS = 3;
/** 16 mm chipboard, kg per mm². */
const BOARD_KG = 12e-6;

/**
 * What a hinge really fills. Its `box` is the plate and arm on the panel; the
 * cup with its flange sits in the door around `at`, and has the door screws.
 */
export function hingeSolids({ at, box }: HardwarePlace): [arm: HardwarePlace["box"], cup: HardwarePlace["box"]] {
  const [x, y, z] = at;
  const half = HINGE.screwY + 4;
  return [box, { x: x - HINGE.cupR, y: y - half, z: z - 2, w: 2 * HINGE.cupR, h: 2 * half, d: HINGE.cupDepth + 2 }];
}

const board = (part: Part): Board => ({
  part,
  lo: [part.x, part.y, part.z],
  hi: [part.x + part.w, part.y + part.h, part.z + part.d],
});

const hit = (a: Span, b: Span, gap = 0) =>
  a.lo[0] < b.hi[0] + gap && b.lo[0] < a.hi[0] + gap &&
  a.lo[1] < b.hi[1] + gap && b.lo[1] < a.hi[1] + gap &&
  a.lo[2] < b.hi[2] + gap && b.lo[2] < a.hi[2] + gap;

const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value));

/** Nearest whole number to `target` between lo and hi that passes. */
function near(target: number, lo: number, hi: number, step: number, ok: (value: number) => boolean): boolean {
  if (lo > hi) return false;
  const start = clamp(Math.round(target), Math.ceil(lo), Math.floor(hi));
  for (let k = 0; ; k += step) {
    const [up, down] = [start + k, start - k];
    if (up > hi && down < lo) return false;
    if (up <= hi && ok(up)) return true;
    if (k > 0 && down >= lo && ok(down)) return true;
  }
}

/** `count` points from lo to hi, both included. */
const spread = (lo: number, hi: number, count: number) =>
  count === 1 ? [(lo + hi) / 2] : Array.from({ length: count }, (_, i) => lo + (i * (hi - lo)) / (count - 1));

/** Where two boards touch: the way from a to b, and the touching rectangle. */
function touch(a: Span, b: Span): (Span & { axis: Axis; sign: Sign }) | null {
  for (const axis of [0, 1, 2] as const) {
    const sign = a.hi[axis] === b.lo[axis] ? 1 : b.hi[axis] === a.lo[axis] ? -1 : 0;
    if (sign === 0) continue;
    const lo = a.lo.map((v, i) => Math.max(v, b.lo[i]!)) as V;
    const hi = a.hi.map((v, i) => Math.min(v, b.hi[i]!)) as V;
    lo[axis] = hi[axis] = sign > 0 ? a.hi[axis] : a.lo[axis];
    if (([0, 1, 2] as const).every((i) => i === axis || hi[i] > lo[i])) return { axis, sign, lo, hi };
  }
  return null;
}

/** Round thing from `head` along an axis. */
function rod(head: V, axis: Axis, sign: Sign, length: number, r: number): Span {
  const lo = head.map((v) => v - r) as V;
  const hi = head.map((v) => v + r) as V;
  lo[axis] = sign > 0 ? head[axis] : head[axis] - length;
  hi[axis] = sign > 0 ? head[axis] + length : head[axis];
  return { lo, hi };
}

const unit = (axis: Axis, sign: Sign): Vec3 => [0, 1, 2].map((i) => (i === axis ? sign : 0)) as V;
const toPart = ({ part }: Board): Anchor => ({ kind: "part", id: part.id });
const toPlace = ({ id }: HardwarePlace): Anchor => ({ kind: "place", id });

/** Screws around the middle of a plate, in mm. */
const PATTERNS: Pattern[] = [
  [],
  [[0, 0]],
  [[-16, 0], [16, 0]],
  [[-16, -10], [16, -10], [0, 14]],
  [[-16, -16], [16, -16], [-16, 16], [16, 16]],
  [[-16, -16], [16, -16], [-16, 16], [16, 16], [0, 0]],
  [[-16, -16], [16, -16], [-16, 16], [16, 16], [-16, 0], [16, 0]],
];

/** Everything known about a fastener before it gets a name. */
interface Driven {
  type: HardwareType;
  size: string;
  length: number;
  span: Span;
  axis: Axis;
  sign: Sign;
  /** Boards it goes into. */
  hosts: Board[];
  joins: readonly [Anchor, Anchor];
  rule: HardwareRuleName;
  at: V;
}

export interface Fastened {
  items: HardwareItem[];
  /** Types that found no place. Never empty hands silently: the order is then refused. */
  missing: HardwareType[];
}

export function fasten(parts: Part[], fixings: Fixing[], rules: HardwareRules): Fastened {
  return new Fastener(parts, rules).run(fixings);
}

class Fastener {
  private readonly boards: Map<string, Board>;
  private readonly all: Board[];
  /** What is already drilled, by board. */
  private readonly holes = new Map<string, Span[]>();
  /** Fittings and pins standing in the free space. */
  private readonly solids: Span[] = [];
  private readonly items = new Map<string, HardwareItem>();
  private readonly numbers = new Map<HardwareType, number>();
  private readonly missing: HardwareType[] = [];

  constructor(
    parts: Part[],
    private readonly rules: HardwareRules,
  ) {
    this.all = parts.map(board);
    this.boards = new Map(this.all.map((b) => [b.part.id, b]));
  }

  run(fixings: Fixing[]): Fastened {
    const of = <K extends Fixing["kind"]>(kind: K) => fixings.filter((f): f is Extract<Fixing, { kind: K }> => f.kind === kind);
    // What cannot move comes first, what can be shifted a little comes later.
    const joints = of("joint");
    joints.forEach((f) => this.joint(f));
    of("pins").forEach((f) => this.pins(f));
    of("rail").forEach((f) => this.rail(f));
    of("slides").forEach((f) => this.slides(f));
    this.hinges(of("hinges"));
    of("handle").forEach((f) => this.handle(f));
    of("legs").forEach((f) => this.legs(f));
    of("brackets").forEach((f) => this.brackets(f));
    of("bolts").forEach((f) => this.bolts(f));
    of("worktop").forEach((f) => this.worktop(f));
    of("screws").forEach((f) => this.screws(f));
    joints.forEach((f) => this.dowels(f));
    of("back").forEach((f) => this.nails(f));
    return { items: [...this.items.values()], missing: [...new Set(this.missing)] };
  }

  private get(part: Part): Board {
    return this.boards.get(part.id)!;
  }

  private drilled(b: Board): Span[] {
    let list = this.holes.get(b.part.id);
    if (!list) this.holes.set(b.part.id, (list = []));
    return list;
  }

  /** No other hole in the way. */
  private fits(span: Span, hosts: Board[]): boolean {
    return hosts.every((host) => !this.drilled(host).some((hole) => hit(span, hole, HOLE_GAP)));
  }

  /** Stands in the open: touches no board and no other fitting. */
  private free(span: Span, except: Board[] = []): boolean {
    return !this.solids.some((s) => hit(span, s)) && !this.all.some((b) => hit(span, b) && !except.includes(b));
  }

  private place(d: Omit<Driven, "hosts"> & { r?: number; diameter: number; from?: HardwarePlace; boards: Board[] }): HardwarePlace {
    const { type, size, span, boards, from } = d;
    const no = (this.numbers.get(type) ?? 0) + 1;
    this.numbers.set(type, no);
    const known = <K extends "section" | "drawer">(key: K) => from?.[key] ?? boards.find((b) => b.part[key] !== undefined)?.part[key];
    const units = new Set(boards.map((b) => b.part.unit));
    const section = known("section");
    const drawer = known("drawer");
    const of = from ? from.unit : units.size === 1 ? boards[0]!.part.unit : undefined;
    const { lo, hi } = span;
    const place: HardwarePlace = {
      id: `${type}-${no}`,
      joins: d.joins,
      at: d.at,
      axis: unit(d.axis, d.sign),
      box: { x: lo[0], y: lo[1], z: lo[2], w: hi[0] - lo[0], h: hi[1] - lo[1], d: hi[2] - lo[2] },
      ...(section !== undefined && { section }),
      ...(drawer !== undefined && { drawer }),
      ...(of !== undefined && { unit: of }),
    };
    const key = `${type}/${size}`;
    let item = this.items.get(key);
    if (!item) this.items.set(key, (item = { key, type, size, diameter: d.diameter, length: d.length, qty: 0, places: [], rules: [] }));
    item.places.push(place);
    item.qty = item.places.length;
    if (!item.rules.includes(d.rule)) item.rules.push(d.rule);
    return place;
  }

  /** Puts a screw, pin or nail into its boards, if nothing is in the way. */
  private drive(d: Driven & { diameter: number; from?: HardwarePlace }): HardwarePlace | null {
    if (!this.fits(d.span, d.hosts)) return null;
    for (const host of d.hosts) this.drilled(host).push(d.span);
    return this.place({ ...d, boards: d.hosts });
  }

  /* ---------------------------------------------------------------- */

  /** Contact of a joint: `run` along it, `mid` in the middle of the edge. */
  private seam(face: Board, edge: Board) {
    const contact = touch(face, edge);
    if (!contact) throw new Error(`${face.part.id} does not touch ${edge.part.id}`);
    const [u, v] = ([0, 1, 2] as const).filter((i) => i !== contact.axis) as [Axis, Axis];
    const run = edge.hi[u] - edge.lo[u] > edge.hi[v] - edge.lo[v] ? u : v;
    const across = run === u ? v : u;
    return { ...contact, run, across, from: contact.lo[run], to: contact.hi[run], mid: (contact.lo[across] + contact.hi[across]) / 2 };
  }

  private point(axis: Axis, a: number, run: Axis, r: number, across: Axis, c: number): V {
    const p: V = [0, 0, 0];
    p[axis] = a;
    p[run] = r;
    p[across] = c;
    return p;
  }

  private joint({ face, edge, hidden, cam }: Extract<Fixing, { kind: "joint" }>) {
    const [f, e] = [this.get(face), this.get(edge)];
    const s = this.seam(f, e);
    const { endMm, maxStepMm, min, outerSides } = this.rules.carcassJoint;
    const length = s.to - s.from;
    const end = Math.min(endMm, Math.floor(length / 4));
    const wanted = Math.max(min, Math.ceil((length - 2 * end) / maxStepMm) + 1);
    const count = Math.min(wanted, Math.max(1, Math.floor(length / TIGHT)));
    const withCam = hidden || (face.name === "side" && outerSides === "cam");
    for (const target of spread(s.from + end, s.to - end, count)) {
      const found = near(target, s.from + EDGE, s.to - EDGE, 3, (at) =>
        withCam ? this.cam(f, e, s, at, cam ?? defaultCamSide(edge, s.across)) : this.confirmat(f, e, s, at),
      );
      if (!found) this.missing.push(withCam ? "cam" : "confirmat");
    }
  }

  private confirmat(f: Board, e: Board, s: ReturnType<Fastener["seam"]>, run: number): boolean {
    const { axis, sign } = s;
    const head = this.point(axis, sign > 0 ? f.lo[axis] : f.hi[axis], s.run, run, s.across, s.mid);
    const span = rod(head, axis, sign, CONFIRMAT.length, CONFIRMAT.r);
    return !!this.drive({
      type: "confirmat", size: "7×50", diameter: 7, length: 50, span, axis, sign, at: head,
      hosts: [f, e], joins: [toPart(f), toPart(e)], rule: "carcassJoint",
    });
  }

  private cam(f: Board, e: Board, s: ReturnType<Fastener["seam"]>, run: number, side: Sign): boolean {
    const { axis, sign, across } = s;
    const surface = side > 0 ? e.hi[across] : e.lo[across];
    const at = this.point(axis, s.lo[axis] + sign * CAM.reach, s.run, run, across, surface);
    const span: Span = { lo: [...at], hi: [...at] };
    const [a, b] = [s.lo[axis] - sign * CAM.bolt, at[axis] + sign * CAM.r];
    span.lo[axis] = Math.min(a, b);
    span.hi[axis] = Math.max(a, b);
    span.lo[s.run] = run - CAM.r;
    span.hi[s.run] = run + CAM.r;
    span.lo[across] = side > 0 ? surface - CAM.depth : surface;
    span.hi[across] = side > 0 ? surface : surface + CAM.depth;
    const back = -sign as Sign;
    return !!this.drive({
      type: "cam", size: "Ø15×34", diameter: 15, length: 34, span, axis, sign: back, at,
      hosts: [e, f], joins: [toPart(e), toPart(f)], rule: "carcassJoint",
    });
  }

  private dowels({ face, edge }: Extract<Fixing, { kind: "joint" }>) {
    const { perJoint, minJointMm } = this.rules.dowels;
    const [f, e] = [this.get(face), this.get(edge)];
    const s = this.seam(f, e);
    if (s.to - s.from < minJointMm) return;
    const { axis, sign } = s;
    for (let i = 1; i <= perJoint; i++) {
      const target = s.from + ((s.to - s.from) * i) / (perJoint + 1);
      const found = near(target, s.from + EDGE, s.to - EDGE, 3, (run) => {
        const head = this.point(axis, s.lo[axis] - sign * DOWEL.face, s.run, run, s.across, s.mid);
        return !!this.drive({
          type: "dowel", size: "8×30", diameter: 8, length: 30, span: rod(head, axis, sign, DOWEL.face + DOWEL.edge, DOWEL.r),
          axis, sign, at: head, hosts: [f, e], joins: [toPart(f), toPart(e)], rule: "dowels",
        });
      });
      if (!found) this.missing.push("dowel");
    }
  }

  private pins({ shelf, panels }: Extract<Fixing, { kind: "pins" }>) {
    const { perShelf, extraFromMm } = this.rules.shelfPins;
    const total = perShelf + (shelf.w > extraFromMm ? 2 : 0);
    const s = this.get(shelf);
    panels.forEach((panel, i) => {
      const p = this.get(panel);
      const count = i === 0 ? Math.ceil(total / 2) : Math.floor(total / 2);
      const sign: Sign = i === 0 ? -1 : 1;
      const surface = sign < 0 ? p.hi[0] : p.lo[0];
      const [back, front] = [s.lo[2] + Math.min(PIN.back, shelf.d / 4), s.hi[2] - Math.min(PIN.front, shelf.d / 4)];
      for (const target of spread(back, front, count)) {
        const found = near(target, s.lo[2] + EDGE, s.hi[2] - EDGE, 3, (z) => {
          const head: V = [surface - sign * PIN.out, s.lo[1] - PIN.r, z];
          const span = rod(head, 0, sign, PIN.out + PIN.into, PIN.r);
          const outside: Span = { lo: [...span.lo], hi: [...span.hi] };
          if (sign < 0) outside.lo[0] = surface;
          else outside.hi[0] = surface;
          if (!this.free(outside)) return false;
          const done = this.drive({
            type: "shelf-pin", size: "Ø5", diameter: 5, length: PIN.out + PIN.into, span, axis: 0, sign, at: head,
            hosts: [p], joins: [toPart(s), toPart(p)], rule: "shelfPins",
          });
          if (done) this.solids.push(outside);
          return !!done;
        });
        if (!found) this.missing.push("shelf-pin");
      }
    });
  }

  /** Screws of a fitting, all or none. `heads`: where they enter the board. */
  private plateScrews(type: HardwareType, host: Board, heads: V[], axis: Axis, sign: Sign) {
    const spans = heads.map((head) => rod(head, axis, sign, SCREW.into, SCREW.r));
    return {
      ok: spans.every((span) => this.fits(span, [host])),
      put: (from: HardwarePlace, rule: HardwareRuleName) =>
        spans.forEach((span, i) =>
          this.drive({
            type, size: SCREW.size, diameter: 3.5, length: SCREW.length, span, axis, sign, at: heads[i]!,
            hosts: [host], joins: [toPlace(from), toPart(host)], rule, from,
          }),
        ),
    };
  }

  private rail({ rail, panels, above }: Extract<Fixing, { kind: "rail" }>) {
    const { holdersPerRail, screwsPerHolder } = this.rules.hangingRail;
    const r = this.get(rail);
    const [cy, cz] = [rail.y + rail.h / 2, rail.z + rail.d / 2];
    const around = rail.h / 2 + 3;
    const cross: Pattern = [[around, 0], [-around, 0], [0, around], [0, -around]];
    const slant: Pattern = [[11, 11], [-11, -11], [11, -11], [-11, 11]];
    // Two rails can hang on both sides of one divider, so their screws must not meet.
    const low: Pattern = [[5, 15], [5, -15], [-15, 5], [-15, -5]];
    const patterns = [cross, screwsPerHolder <= 2 ? [cross[2]!, cross[3]!] : slant, slant, low].map((p) => p.slice(0, screwsPerHolder));
    panels.forEach((panel, i) => {
      const p = this.get(panel);
      const sign: Sign = i === 0 ? -1 : 1;
      const surface = sign < 0 ? p.hi[0] : p.lo[0];
      const inner = surface - sign * HOLDER.thick;
      const span: Span = {
        lo: [Math.min(surface, inner), r.lo[1] - HOLDER.over, r.lo[2] - HOLDER.over],
        hi: [Math.max(surface, inner), r.hi[1] + HOLDER.over, r.hi[2] + HOLDER.over],
      };
      const screws = patterns
        .map((pattern) => this.plateScrews("rail-holder-screw", p, pattern.map(([dy, dz]) => [surface, cy + dy, cz + dz]), 0, sign))
        .find((s) => s.ok);
      if (!screws || !this.free(span, [r])) return void this.missing.push("rail-holder");
      this.solids.push(span);
      const place = this.place({
        type: "rail-holder", size: "Ø25", diameter: 25, length: HOLDER.thick, span, axis: 0, sign, at: [surface, cy, cz],
        boards: [r, p], joins: [toPart(r), toPart(p)], rule: "hangingRail",
      });
      screws.put(place, "hangingRail");
    });
    if (holdersPerRail < 3) return;
    const top = this.get(above);
    const found = near(rail.x + rail.w / 2, rail.x + 60, rail.x + rail.w - 60, 4, (x) => {
      const span: Span = { lo: [x - 12, r.lo[1], r.lo[2]], hi: [x + 12, top.lo[1], r.hi[2]] };
      const heads = slant.slice(0, screwsPerHolder).map(([dx, dz]): V => [x + dx * 0.8, top.lo[1], cz + dz * 0.8]);
      const screws = this.plateScrews("rail-holder-screw", top, heads, 1, 1);
      if (!screws.ok || !this.free(span, [r])) return false;
      this.solids.push(span);
      const place = this.place({
        type: "rail-holder", size: "Ø25", diameter: 25, length: HOLDER.thick, span, axis: 1, sign: 1, at: [x, top.lo[1], cz],
        boards: [r, top], joins: [toPart(r), toPart(top)], rule: "hangingRail",
      });
      screws.put(place, "hangingRail");
      return true;
    });
    if (!found) this.missing.push("rail-holder");
  }

  private slides({ panels, sides }: Extract<Fixing, { kind: "slides" }>) {
    const [pl, pr] = panels.map((p) => this.get(p)) as [Board, Board];
    const [sl, sr] = sides.map((p) => this.get(p)) as [Board, Board];
    const y = (sl.lo[1] + sl.hi[1]) / 2;
    const [z0, z1] = [sl.lo[2], sl.hi[2]];
    const runner = (a: number, b: number): Span => ({ lo: [a, y - RUNNER.height / 2, z0], hi: [b, y + RUNNER.height / 2, z1] });
    const runners = [runner(pl.hi[0], sl.lo[0]), runner(sr.hi[0], pr.lo[0])];
    if (!runners.every((span) => this.free(span))) return void this.missing.push("slide-pair");
    this.solids.push(...runners);
    const length = z1 - z0;
    const pair = this.place({
      type: "slide-pair", size: `${length} mm`, diameter: RUNNER.height, length, span: runner(pl.hi[0], pr.lo[0]), axis: 0, sign: -1,
      at: [pl.hi[0], y, (z0 + z1) / 2], boards: [sl, pl], joins: [toPart(sl), toPart(pl)], rule: "slides",
    });
    const total = this.rules.slides.screwsPerPair;
    // In turn: left panel, left drawer side, right panel, right drawer side.
    const counts = [0, 2, 1, 3].map((turn) => Math.floor((total + 3 - turn) / 4));
    const targets: [Board, number, Sign, number][] = [
      [pl, pl.hi[0], -1, counts[0]!],
      [pr, pr.lo[0], 1, counts[1]!],
      [sl, sl.lo[0], 1, counts[2]!],
      [sr, sr.hi[0], -1, counts[3]!],
    ];
    for (const [host, x, sign, count] of targets)
      for (const target of spread(z0 + RUNNER.end, z1 - RUNNER.end, count)) {
        const found = near(target, Math.max(z0, host.lo[2]) + EDGE, Math.min(z1, host.hi[2]) - EDGE, 4, (z) => {
          const screw = this.plateScrews("slide-screw", host, [[x, y, z]], 0, sign);
          if (screw.ok) screw.put(pair, "slides");
          return screw.ok;
        });
        if (!found) this.missing.push("slide-screw");
      }
  }

  /* ---------------------------------------------------------------- */

  /**
   * All doors of one height get their hinges at the same heights if any such
   * heights are free everywhere, so that equal doors are drilled alike.
   */
  private hinges(fixings: Extract<Fixing, { kind: "hinges" }>[]) {
    const doors = fixings.map(({ door, panel }) => {
      const [d, p] = [this.get(door), this.get(panel)];
      const right = door.hinge === "right";
      return { d, p, sign: (right ? 1 : -1) as Sign, surface: right ? p.lo[0] : p.hi[0] };
    });
    type Door = (typeof doors)[number];
    // Doors on both faces of one 16 mm divider: their plate screws would meet, so the right-hand ones go a little higher.
    const opposite = doors.some((a) => a.sign < 0 && doors.some((b) => b.sign > 0 && b.p === a.p));
    const stagger = !opposite ? 0 : this.hingeScrews().inPanel === 3 ? HINGE.plate / 2 : HINGE.plate;

    const groups = new Map<string, Door[]>();
    for (const door of doors) {
      const key = `${door.d.lo[1]}|${door.d.hi[1]}`;
      groups.set(key, [...(groups.get(key) ?? []), door]);
    }
    for (const group of groups.values()) {
      const { h, y } = group[0]!.d.part;
      const { byHeight, heavyKg, endMm } = this.rules.hinges;
      const byDoor = new Map<number, Door[]>();
      for (const door of group) {
        const rule = [...byHeight].sort((a, b) => a.upToMm - b.upToMm);
        const count = (rule.find((r) => h <= r.upToMm) ?? rule.at(-1)!).count + (door.d.part.w * h * BOARD_KG > heavyKg ? 1 : 0);
        byDoor.set(count, [...(byDoor.get(count) ?? []), door]);
      }
      for (const [count, same] of byDoor) {
        const end = Math.max(HINGE.half + 4, Math.min(endMm, Math.floor(h / 4)));
        const targets = spread(y + end, y + h - end, count);
        const blocked = new Map(same.map((door) => [door, this.hingeBlocks(door)]));
        const shift = (door: Door) => (door.sign > 0 ? stagger : 0);
        const search = (some: Door[]): number[] | null => {
          const found: number[] = [];
          for (const target of targets) {
            const min = Math.max(y + HINGE.half + 4, (found.at(-1) ?? -Infinity) + 2 * HINGE.half + 2);
            const ok = near(target, min, y + h - HINGE.half - 4 - stagger, 1, (at) => {
              const good = some.every((door) => blocked.get(door)!.every(([a, b]) => at + shift(door) <= a || at + shift(door) >= b));
              if (good) found.push(at);
              return good;
            });
            if (!ok) return null;
          }
          return found;
        };
        const common = search(same);
        for (const door of same) {
          const heights = common ?? search([door]);
          if (!heights) this.missing.push("hinge");
          else for (const at of heights) if (!this.hinge(door, at + shift(door))) this.missing.push("hinge");
        }
      }
    }
  }

  private plateRows(count: number): Pattern {
    const { plate } = HINGE;
    return ([[], [[0, 0]], [[-plate, 0], [plate, 0]], [[-plate, 0], [plate, 0], [0, 0]], [[-plate, -7], [plate, -7], [-plate, 7], [plate, 7]]] as Pattern[])[count]!;
  }

  private hingeScrews() {
    const total = this.rules.hinges.screwsPerHinge;
    const inDoor = total < 3 ? 1 : 2;
    return { inDoor, inPanel: total - inDoor };
  }

  private hingeSpan({ d, p, sign, surface }: { d: Board; p: Board; sign: Sign; surface: number }, y: number): Span {
    const inner = surface - sign * HINGE.thick;
    return { lo: [Math.min(surface, inner), y - HINGE.half, p.hi[2] - HINGE.reach], hi: [Math.max(surface, inner), y + HINGE.half, d.lo[2]] };
  }

  /** Heights where a hinge of this door cannot be, as open intervals. */
  private hingeBlocks(door: { d: Board; p: Board; sign: Sign; surface: number }): [number, number][] {
    const span = this.hingeSpan(door, 0);
    span.lo[1] = -Infinity;
    span.hi[1] = Infinity;
    const { half } = HINGE;
    const blocks: [number, number][] = [...this.all, ...this.solids]
      .filter((s) => hit(span, s))
      .map((s) => [s.lo[1] - half - 1, s.hi[1] + half + 1]);
    const near = SCREW.r + HOLE_GAP;
    for (const [dy, dz] of this.plateRows(this.hingeScrews().inPanel)) {
      const column = rod([door.surface, 0, door.p.hi[2] - HINGE.line + dz], 0, door.sign, SCREW.into, SCREW.r);
      column.lo[1] = -Infinity;
      column.hi[1] = Infinity;
      for (const hole of this.drilled(door.p)) if (hit(column, hole, HOLE_GAP)) blocks.push([hole.lo[1] - near - dy, hole.hi[1] + near - dy]);
    }
    return blocks;
  }

  private hinge(door: { d: Board; p: Board; sign: Sign; surface: number }, y: number): boolean {
    const { d, p, sign, surface } = door;
    const span = this.hingeSpan(door, y);
    // sign > 0: hinged on the right.
    const cupX = sign > 0 ? d.hi[0] - HINGE.cup : d.lo[0] + HINGE.cup;
    const at: V = [cupX, y, d.lo[2]];
    const { inDoor, inPanel } = this.hingeScrews();
    const cup = rod(at, 2, 1, HINGE.cupDepth, HINGE.cupR);
    const rows = inDoor === 1 ? [HINGE.screwY] : [-HINGE.screwY, HINGE.screwY];
    const doorScrews = this.plateScrews("hinge-screw", d, rows.map((dy) => [cupX - sign * HINGE.screwX, y + dy, d.lo[2]]), 2, 1);
    const plate = this.plateRows(inPanel).map(([dy, dz]): V => [surface, y + dy, p.hi[2] - HINGE.line + dz]);
    const panelScrews = this.plateScrews("hinge-screw", p, plate, 0, sign);
    if (!this.fits(cup, [d]) || !doorScrews.ok || !panelScrews.ok || !this.free(span)) return false;
    this.solids.push(span);
    const place = this.place({
      type: "hinge", size: "Ø35", diameter: 35, length: HINGE.reach, span, axis: 2, sign: 1, at,
      boards: [p, d], joins: [toPart(p), toPart(d)], rule: "hinges",
    });
    doorScrews.put(place, "hinges");
    panelScrews.put(place, "hinges");
    this.drilled(d).push({ ...cup });
    return true;
  }

  private handle({ front, inner, y }: Extract<Fixing, { kind: "handle" }>) {
    const f = this.get(front);
    const behind = inner && this.get(inner);
    // On a low door the handle lies flat, at the same corner.
    const upright = front.role === "door" && front.h >= HANDLE.length + 24;
    const inset = upright ? HANDLE.edge : HANDLE.length / 2 + 20;
    const x = front.role !== "door" ? front.x + Math.round(front.w / 2) : front.hinge === "right" ? f.lo[0] + inset : f.hi[0] - inset;
    const low = behind ? behind.lo[1] + EDGE : f.lo[1] + (upright ? HANDLE.length / 2 + 4 : EDGE);
    const high = behind ? behind.hi[1] - EDGE : f.hi[1] - (upright ? HANDLE.length / 2 + 4 : EDGE);
    const target = y ?? (upright ? HANDLE.level : front.y + front.h / 2);
    const count = this.rules.handles.screwsPerHandle;
    const offsets = spread(-HANDLE.hole / 2, HANDLE.hole / 2, count);
    const through = behind ? [behind, f] : [f];
    const back = through[0]!.lo[2];
    const [size, length] = behind ? ["M4×40", 38] : ["M4×22", 22];
    const found = near(target, low, high, 4, (cy) => {
      const heads = offsets.map((o): V => (upright ? [x, cy + o, back] : [x + o, cy, back]));
      const spans = heads.map((head) => rod(head, 2, 1, length as number, 2));
      const along = HANDLE.length / 2;
      const span: Span = {
        lo: [x - (upright ? HANDLE.thick / 2 : along), cy - (upright ? along : HANDLE.thick / 2), f.hi[2]],
        hi: [x + (upright ? HANDLE.thick / 2 : along), cy + (upright ? along : HANDLE.thick / 2), f.hi[2] + HANDLE.out],
      };
      if (!spans.every((s) => this.fits(s, through)) || !this.free(span)) return false;
      this.solids.push(span);
      const no = (this.numbers.get("handle-screw") ?? 0) + 1;
      const place = this.place({
        type: "handle", size: `${HANDLE.hole} mm`, diameter: HANDLE.thick, length: HANDLE.length, span, axis: 2, sign: -1, at: [x, cy, f.hi[2]],
        boards: [f], joins: [{ kind: "place", id: `handle-screw-${no}` }, toPart(f)], rule: "handles",
      });
      spans.forEach((s, i) =>
        this.drive({
          type: "handle-screw", size: size as string, diameter: 4, length: length as number, span: s, axis: 2, sign: 1, at: heads[i]!,
          hosts: through, joins: [toPart(through[0]!), toPlace(place)], rule: "handles", from: place,
        }),
      );
      return true;
    });
    if (!found) this.missing.push("handle");
  }

  /* ---------------------------------------------------------------- */

  private legs({ board: part, front, plinths = [] }: Extract<Fixing, { kind: "legs" }>) {
    const b = this.get(part);
    const { maxStepMm, screwsPerLeg } = this.rules.legs;
    const end = Math.min(60, part.w / 4);
    const count = Math.max(2, Math.ceil((part.w - 2 * end) / maxStepMm) + 1);
    const height = b.lo[1];
    const pattern = PATTERNS[screwsPerLeg]!;
    for (const [row, z0] of [front, b.lo[2] + 40].entries())
      for (const target of spread(b.lo[0] + end, b.hi[0] - end, count)) {
        const found = [0, 5, -5, 10, -10, 15].some((dz) =>
          near(target, b.lo[0] + LEG.r, b.hi[0] - LEG.r, 3, (x) => {
            const z = z0 + (row === 0 ? -Math.abs(dz) : dz);
            if (z - LEG.r < b.lo[2] || z + LEG.r > b.hi[2]) return false;
            const span: Span = { lo: [x - LEG.r, 0, z - LEG.r], hi: [x + LEG.r, height, z + LEG.r] };
            const screws = this.plateScrews("leg-screw", b, pattern.map(([dx, d]) => [x + dx, height, z + d]), 1, 1);
            if (!screws.ok || !this.free(span)) return false;
            this.solids.push(span);
            const place = this.place({
              type: "leg", size: `${height} mm`, diameter: 2 * LEG.r, length: height, span, axis: 1, sign: -1, at: [x, height, z],
              boards: [b], joins: [toPart(b), { kind: "floor" }], rule: "legs",
            });
            screws.put(place, "legs");
            const plinth = plinths.map((p) => this.get(p)).find((p) => p.lo[0] <= x - 15 && p.hi[0] >= x + 15);
            if (row === 0 && plinths.length > 0) this.clip(place, plinth, x, z);
            return true;
          }),
        );
        if (!found) this.missing.push("leg");
      }
  }

  private clip(leg: HardwarePlace, plinth: Board | undefined, x: number, z: number) {
    if (!plinth) return void this.missing.push("plinth-clip");
    const y = Math.round((plinth.lo[1] + plinth.hi[1]) / 2);
    const span: Span = { lo: [x - 15, y - 10, z + LEG.r], hi: [x + 15, y + 10, plinth.lo[2]] };
    if (!this.free(span)) return void this.missing.push("plinth-clip");
    this.solids.push(span);
    this.place({
      type: "plinth-clip", size: "Ø50", diameter: 20, length: 30, span, axis: 2, sign: -1, at: [x, y, plinth.lo[2]],
      boards: [plinth], joins: [toPart(plinth), toPlace(leg)], rule: "legs",
    });
  }

  private brackets({ board: part, hung }: Extract<Fixing, { kind: "brackets" }>) {
    const { fromHeightMm, maxStepMm, min, screwsPerBracket } = this.rules.wallBrackets;
    const b = this.get(part);
    if (!hung && b.hi[1] < fromHeightMm) return;
    const half = BRACKET.width / 2;
    const end = Math.min(80, part.w / 4);
    // A narrow cupboard takes no more than one per 90 mm, whatever the rule asks for.
    const count = Math.min(Math.max(min, Math.ceil((part.w - 2 * end) / maxStepMm) + 1), Math.max(2, Math.floor(part.w / 90)));
    const inWall = Math.ceil(screwsPerBracket / 2);
    const row = (n: number) => (n === 1 ? [0] : spread(-14, 14, n));
    // The angle stands on the inside of the HDF back, its wall screw goes through it.
    const z = BACK_THICKNESS;
    for (const target of spread(b.lo[0] + end, b.hi[0] - end, count)) {
      const found = near(target, b.lo[0] + half, b.hi[0] - half, 4, (x) => {
        const span: Span = { lo: [x - half, b.lo[1] - BRACKET.height, z], hi: [x + half, b.lo[1], z + BRACKET.depth] };
        if (!this.free(span)) return false;
        const up = this.plateScrews("wall-bracket-screw", b, row(screwsPerBracket - inWall).map((dx) => [x + dx, b.lo[1], z + 15]), 1, 1);
        const heads = row(inWall).map((dx): V => [x + dx, b.lo[1] - 18, z + 2]);
        const spans = heads.map((head) => rod(head, 2, -1, WALL_SCREW.length, WALL_SCREW.r));
        const backs = this.all.filter((other) => other.part.role === "back" && spans.some((s) => hit(s, other)));
        if (!up.ok || !spans.every((s) => this.fits(s, backs))) return false;
        this.solids.push(span);
        const place = this.place({
          type: "wall-bracket", size: `${BRACKET.width}×${BRACKET.height}×${BRACKET.depth}`, diameter: BRACKET.width, length: BRACKET.height,
          span, axis: 2, sign: -1, at: [x, b.lo[1] - BRACKET.height / 2, z], boards: [b], joins: [toPart(b), { kind: "wall" }], rule: "wallBrackets",
        });
        up.put(place, "wallBrackets");
        spans.forEach((s, i) =>
          this.drive({
            type: "wall-bracket-screw", size: "5×50", diameter: 5, length: WALL_SCREW.length, span: s, axis: 2, sign: -1, at: heads[i]!,
            hosts: backs, joins: [toPlace(place), { kind: "wall" }], rule: "wallBrackets", from: place,
          }),
        );
        return true;
      });
      if (!found) this.missing.push("wall-bracket");
    }
  }

  private bolts({ panels }: Extract<Fixing, { kind: "bolts" }>) {
    const [a, b] = panels.map((p) => this.get(p)) as [Board, Board];
    const s = this.seam(a, b);
    if (s.axis !== 0) throw new Error("bolts join two sides");
    const { perJoint } = this.rules.unitBolts;
    const length = b.hi[0] - a.lo[0];
    const rows = Math.ceil(perJoint / 2);
    const [y0, y1] = [s.lo[1], s.hi[1]];
    const end = Math.min(100, (y1 - y0) / 4);
    spread(y0 + end, y1 - end, rows).forEach((target, row) => {
      for (const col of [0, 1]) {
        if (2 * row + col >= perJoint) continue;
        const z0 = col === 0 ? s.lo[2] + 60 : s.hi[2] - 50;
        const found = [0, 12, 24, 36, -12, -24].some((dz) =>
          near(target, y0 + 20, y1 - 20, 4, (y) => {
            const head: V = [a.lo[0], y, z0 + (col === 0 ? dz : -dz)];
            const span = rod(head, 0, 1, length, BOLT.r);
            // The head and the nut need a clear spot on both insides.
            const wide = rod([a.lo[0] - BOLT.room, y, head[2]], 0, 1, length + 2 * BOLT.room, BOLT.r + 4);
            if (!this.free(wide, [a, b])) return false;
            return !!this.drive({
              type: "unit-bolt", size: `M6×${length}`, diameter: 6, length, span, axis: 0, sign: 1, at: head,
              hosts: [a, b], joins: [toPart(a), toPart(b)], rule: "unitBolts",
            });
          }),
        );
        if (!found) this.missing.push("unit-bolt");
      }
    });
  }

  private worktop({ stretcher, top }: Extract<Fixing, { kind: "worktop" }>) {
    const [s, w] = [this.get(stretcher), this.get(top)];
    const count = this.rules.worktopScrews.perStretcher;
    for (let i = 1; i <= count; i++) {
      const target = s.lo[0] + (stretcher.w * i) / (count + 1);
      const found = near(target, s.lo[0] + EDGE, s.hi[0] - EDGE, 3, (x) => {
        const head: V = [x, s.lo[1], s.lo[2] + Math.round(stretcher.d / 2)];
        return !!this.drive({
          type: "worktop-screw", size: "4×30", diameter: 4, length: LONG_SCREW.length, span: rod(head, 1, 1, LONG_SCREW.length, LONG_SCREW.r),
          axis: 1, sign: 1, at: head, hosts: [s, w], joins: [toPart(s), toPart(w)], rule: "worktopScrews",
        });
      });
      if (!found) this.missing.push("worktop-screw");
    }
  }

  private screws({ from, into }: Extract<Fixing, { kind: "screws" }>) {
    const [a, b] = [this.get(from), this.get(into)];
    const contact = touch(a, b);
    if (!contact) throw new Error(`${from.id} does not touch ${into.id}`);
    const { axis, sign, lo, hi } = contact;
    const [u, v] = ([0, 1, 2] as const).filter((i) => i !== axis) as [Axis, Axis];
    const count = this.rules.boardScrews.perJoint;
    const rows = count < 4 ? 1 : 2;
    const inset = (i: Axis) => Math.min(25, (hi[i] - lo[i]) / 4);
    spread(lo[v] + inset(v), hi[v] - inset(v), rows).forEach((tv, row) => {
      const inRow = Math.floor((count + rows - 1 - row) / rows);
      for (const tu of spread(lo[u] + inset(u), hi[u] - inset(u), inRow)) {
        const found = [0, 5, -5, 10, -10, 15, -15].some((dv) => {
          const cv = tv + dv;
          if (cv < lo[v] + EDGE || cv > hi[v] - EDGE) return false;
          return near(tu, lo[u] + EDGE, hi[u] - EDGE, 4, (cu) => {
            const head = this.point(axis, sign > 0 ? a.lo[axis] : a.hi[axis], u, cu, v, cv);
            return !!this.drive({
              type: "board-screw", size: "4×30", diameter: 4, length: LONG_SCREW.length, span: rod(head, axis, sign, LONG_SCREW.length, LONG_SCREW.r),
              axis, sign, at: head, hosts: [a, b], joins: [toPart(a), toPart(b)], rule: "boardScrews",
            });
          });
        });
        if (!found) this.missing.push("board-screw");
      }
    });
  }

  private nails({ board: part, onto }: Extract<Fixing, { kind: "back" }>) {
    const { stepMm, endMm } = this.rules.nails;
    const b = this.get(part);
    for (const other of onto) {
      const o = this.get(other);
      if (!touch(b, o)) continue;
      const s = this.seam(b, o);
      const length = s.to - s.from;
      const end = Math.min(endMm, length / 4);
      const count = Math.max(2, Math.ceil((length - 2 * end) / stepMm) + 1);
      for (const target of spread(s.from + end, s.to - end, count)) {
        const found = near(target, s.from + 3, s.to - 3, 3, (run) => {
          const head = this.point(s.axis, s.sign > 0 ? b.lo[s.axis] : b.hi[s.axis], s.run, run, s.across, s.mid);
          return !!this.drive({
            type: "back-nail", size: "2×25", diameter: 2, length: NAIL.length, span: rod(head, s.axis, s.sign, NAIL.length, NAIL.r),
            axis: s.axis, sign: s.sign, at: head, hosts: [b, o], joins: [toPart(b), toPart(o)], rule: "nails",
          });
        });
        if (!found) this.missing.push("back-nail");
      }
    }
  }
}

/** Where a cam is seen least: under a shelf, on top of a top board, behind an upright one. */
function defaultCamSide(edge: Part, across: Axis): Sign {
  return across === 1 && edge.name === "top" ? 1 : -1;
}
