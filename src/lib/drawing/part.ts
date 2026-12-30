import type { Drawing, DrawingInput, Drawings, DrillHole, FurnitureBuild, NumberedPart, Part, Vec3 } from "@/lib/contracts";
import { MATERIALS } from "@/lib/contracts";
import { drillHoles } from "@/lib/engine";
import { t } from "@/lib/i18n";
import { colorOf, isPanel } from "./exploded";
import { FONT, HAIR, INK, LINE, MEASURE, PAPER, Sheet, mm, n, path, scaleFor, scaleText, spread, textWidth, WHOLE } from "./svg";
import { whereabouts } from "./where";

const text = t.explode.drawing;
const AXES = ["x", "y", "z"] as const;
type Axis = 0 | 1 | 2;
/** Names of the ends of each axis, so nobody has to guess which way up a board is drawn. */
const ENDS = { 0: [text.ends.left, text.ends.right], 1: [text.ends.down, text.ends.up], 2: [text.ends.back, text.ends.front] } as const;
const STEP = 4.3;

interface Mark {
  u: number;
  v: number;
  diameter: number;
  depth: number;
  through: boolean;
  /** "near": drilled from the face that is shown. "far": from the other face. Otherwise from an edge. */
  from: "near" | "far" | "u-" | "u+" | "v-" | "v+";
}

interface Plan {
  partIds: string[];
  /** Same board seen in a mirror. */
  mirrored: string[];
  U: number;
  V: number;
  marks: Mark[];
  ends: { left: string; right: string; top: string; bottom: string };
  /** Banding in mm on the four sides as drawn. */
  bands: { left: number; right: number; top: number; bottom: number };
  /** The grain runs along the paper. */
  grainAlong: boolean;
  /** Which face the reader looks at, in words, and the one behind it. */
  seen: string;
  behind: string;
}

/** One board flat on the table, seen from the face with more holes. Never mirrored: it is what the maker sees. */
function planOf(part: Part, row: NumberedPart, holes: DrillHole[]): Omit<Plan, "partIds" | "mirrored"> {
  const size: Vec3 = [part.w, part.h, part.d];
  const start: Vec3 = [part.x, part.y, part.z];
  const grain = AXES.indexOf(part.grain) as Axis;
  const thin = ([0, 1, 2] as const).filter((a) => a !== grain).reduce((best, a) => (size[a] < size[best] ? a : best));
  const across = (3 - grain - thin) as Axis;
  const [u, v]: [Axis, Axis] = size[grain] >= size[across] ? [grain, across] : [across, grain];
  const face = (side: "-" | "+") => holes.filter((h) => h.face === `${AXES[thin]}${side}`).length;
  const toward = face("-") > face("+") ? -1 : 1;
  // Right hand rule: with `v` up and the shown face towards the reader, does `u` run to the right?
  const cyclic = (v + 1) % 3 === thin ? 1 : -1;
  // A shelf is held with its front towards you: turned half round on the paper, never mirrored.
  const turned = thin === 1 && v === 2;
  const right = (toward * cyclic === 1) !== turned;
  const vOf = (p: Vec3) => (turned ? start[v] + size[v] - p[v] : p[v] - start[v]);
  const uOf = (p: Vec3) => (right ? p[u] - start[u] : start[u] + size[u] - p[u]);
  const marks = holes.map((h): Mark => {
    const axis = AXES.indexOf(h.face[0] as "x") as Axis;
    const plus = h.face[1] === "+";
    const from = axis === thin ? (plus === (toward === 1) ? "near" : "far") : axis === v ? (plus !== turned ? "v+" : "v-") : plus === right ? "u+" : "u-";
    return { u: uOf(h.at), v: vOf(h.at), diameter: h.diameter, depth: h.depth, through: h.through, from };
  });
  const { a1, a2, b1, b2 } = row.edges;
  // a1, b1 are the ends towards the front, the top or the right.
  const [vPlus, vMinus, uPlus, uMinus] = u === grain ? [a1, a2, b1, b2] : [b1, b2, a1, a2];
  const [above, below] = turned ? ([0, 1] as const) : ([1, 0] as const);
  return {
    U: size[u],
    V: size[v],
    marks,
    ends: { left: ENDS[u][right ? 0 : 1], right: ENDS[u][right ? 1 : 0], top: ENDS[v][above], bottom: ENDS[v][below] },
    bands: { top: turned ? vMinus : vPlus, bottom: turned ? vPlus : vMinus, left: right ? uMinus : uPlus, right: right ? uPlus : uMinus },
    grainAlong: u === grain,
    seen: text.seen[AXES[thin]][toward === 1 ? 1 : 0],
    behind: text.seen[AXES[thin]][toward === 1 ? 0 : 1],
  };
}

const keyOf = (marks: Mark[], turn: (m: Mark) => Mark = (m) => m) =>
  marks
    .map(turn)
    .map((m) => [m.from, Math.round(m.u * 2), Math.round(m.v * 2), m.diameter, m.depth, m.through].join())
    .sort()
    .join(";");

/** Boards with one number are sawn alike, but may be drilled differently: every pattern is drawn. */
export function drillingPlans({ build }: Pick<DrawingInput, "build">, row: NumberedPart): Plan[] {
  const byId = new Map(build.parts.map((p) => [p.id, p]));
  const plans: (Plan & { key: string; flipped: string })[] = [];
  for (const id of row.partIds) {
    const part = byId.get(id);
    if (!part) continue;
    const plan = planOf(part, row, drillHoles(build, id));
    const key = keyOf(plan.marks);
    const flipped = keyOf(plan.marks, (m) => ({ ...m, u: plan.U - m.u, from: m.from === "u-" ? "u+" : m.from === "u+" ? "u-" : m.from }));
    const same = plans.find((p) => p.key === key);
    const mirror = plans.find((p) => p.flipped === key);
    if (same) same.partIds.push(id);
    else if (mirror) mirror.mirrored.push(id);
    else plans.push({ ...plan, partIds: [id], mirrored: [], key, flipped });
  }
  return plans;
}

/** Boards of one number that are drilled alike. */
export interface Variant {
  /** "2a", or only "2" when all of them are alike. */
  name: string;
  partIds: string[];
  /** Tells the variants apart: "1, 3-korpus, chap". */
  where: string;
  mirrored: boolean;
}
const known = new WeakMap<FurnitureBuild, Map<string, { plans: Plan[]; variants: Variant[][] }>>();

/** Names for boards that are sawn alike and drilled differently. The same on every drawing and in every step. */
function named(input: Pick<DrawingInput, "build">, row: NumberedPart) {
  const own = known.get(input.build) ?? new Map<string, { plans: Plan[]; variants: Variant[][] }>();
  known.set(input.build, own);
  const key = `${row.no}/${row.partIds.join()}`;
  let found = own.get(key);
  if (!found) {
    const plans = drillingPlans(input, row);
    const groups = plans.flatMap((plan) => [plan.partIds, ...(plan.mirrored.length > 0 ? [plan.mirrored] : [])]);
    const places = groups.length > 1 ? whereabouts(input.build, groups) : [""];
    let i = 0;
    const variants = plans.map((plan) =>
      [plan.partIds, plan.mirrored].flatMap((partIds, k): Variant[] => (partIds.length === 0 ? [] : [{ name: `${row.no}${groups.length > 1 ? letter(i) : ""}`, partIds, where: places[i++]!, mirrored: k === 1 }])),
    );
    // Nine places in a row nobody reads: "all but 8b" says the same.
    const all = variants.flat();
    const longest = all.reduce((a, b) => (textWidth(b.where) > textWidth(a.where) ? b : a), all[0]!);
    if (all.length > 1 && all.length <= 4 && textWidth(longest.where) > LONG && all.every((own) => own.where)) longest.where = t.explode.allBut(all.filter((own) => own !== longest).map((own) => own.name).join(", "));
    own.set(key, (found = { plans, variants }));
  }
  return found;
}
/** Most words for the place of a board, mm of paper. */
const LONG = 60;
const letter = (i: number): string => (i < 26 ? String.fromCharCode(97 + i) : letter(Math.floor(i / 26) - 1) + letter(i % 26));
export const variantsOf = (input: Pick<DrawingInput, "build">, row: NumberedPart): Variant[] => (row.role === "metal" ? [] : named(input, row).variants.flat());

/** Half of a page, for two small boards beside each other. */
const HALF = { width: 90, height: 40 };
/** Smaller than this the holes of a board run together. */
const SMALLEST = 15;

/** Every pattern of holes on a drawing of its own, without words above it: small boards on half the width of the page. */
export function partPatterns(input: DrawingInput, no: number): { variants: Variant[]; half: boolean; drawing: Drawing; /** On all of the page, when nothing stands beside it. */ whole: () => Drawing }[] {
  const row = input.parts.find((p) => p.no === no);
  if (!row || row.role === "metal") return [];
  const { plans, variants } = named(input, row);
  // Left and right of a pair are compared: at one scale, in one line, with their words at one place,
  // both on half a page or both on all of it.
  const common = commonOf(plans);
  const half = plans.every((plan) => {
    const scale = scaleFor([plan.U, plan.V], [HALF.width - common.sides, HALF.height]);
    return scale <= SMALLEST && clustersOf(plan, 1 / scale, 0).length === 0 && !collide(plan, 1 / scale);
  });
  const height = plans.some((plan) => crowd(plan, common.sides)) ? 50 : 39.8;
  return plans.map((plan, i) => {
    const draw = (own: boolean) => drawPart(input, no, [i, i + 1], { width: own ? HALF.width : PAPER.width, height: own ? HALF.height : height, alone: true, common });
    return { variants: variants[i]!, half, drawing: draw(half), whole: () => draw(false) };
  });
}
/** Signs that run into each other at the usual height of a drawing: this board gets more paper. */
function crowd(plan: Plan, sides: number): boolean {
  const s = 1 / scaleFor([plan.U, plan.V], [PAPER.width - sides, 39.8]);
  const flat = plan.marks.filter((m) => m.from === "near" || m.from === "far");
  return flat.some((a, i) => flat.slice(i + 1).some((b) => Math.hypot(a.u - b.u, a.v - b.v) * s < 1.25));
}
/** What the drawings of one board have in common: room for words and numbers around it, from the pattern that needs most. */
interface Common {
  left: number;
  sides: number;
  /** Of the numbers right of the board. */
  wide: number;
}
const commonOf = (plans: readonly Plan[]): Common => {
  const left = Math.max(...plans.map(leftOf));
  const wide = Math.max(0, ...plans.map((plan) => (distances(plan).vs.length > 0 ? longest(distances(plan).vs) + 1.6 : 0)));
  return { left, wide, sides: Math.max(...plans.map((plan) => sidesOf(plan) - leftOf(plan))) + left };
};
/** Words and numbers left and right of a board that has the page for itself, mm. Heights stand in two columns. */
const sidesOf = (plan: Pick<Plan, "marks">) => leftOf(plan) + 8.4 + 2 * Math.max(4, longest(distances(plan).vs)) + 1.6 + (distances(plan).farVs.length > 0 ? NAME : 0);
const LEFT = 19;
/** Holes in the left edge that are not across from those in the right one have their heights on their own side. */
const leftOf = (plan: Pick<Plan, "marks">) => {
  const { lefts, farVs } = distances(plan);
  return LEFT + (lefts.length + farVs.length > 0 ? 3 : 0) + (lefts.length > 0 ? longest(lefts) + 1.4 : 0) + (farVs.length > 0 ? longest(farVs) + 1.4 + NAME : 0);
};
/** A line of words that says which face a row of numbers is of. */
const NAME = 4.6;
const longest = (values: number[]) => Math.max(0, ...values.map((v) => textWidth(mmHalf(v))));

/** Room for a drawing on a page that has a head of its own, mm. */
const SHEET = 236;
/** Most room for one board: more only where the page would stay empty. */
const ROOMS = [100, 90, 80, 70, 60, 47];

/** All patterns on as few pages as they fit on, at the largest scale that fills them. */
export function partSheets(input: DrawingInput, no: number): Drawing[] {
  const row = input.parts.find((p) => p.no === no);
  const count = !row || row.role === "metal" ? 1 : Math.max(1, drillingPlans(input, row).length);
  const out: Drawing[] = [];
  for (let from = 0; from < count; ) {
    let left = Math.min(3, count - from);
    const at = (height: number) => drawPart(input, no, [from, from + left], { width: PAPER.width, height });
    while (left > 1 && at(47).height > SHEET) left--;
    // One or two leave room for a drawing of another board, three have the page for themselves.
    const small = at(47);
    out.push(small.height < SHEET * 0.55 ? small : ROOMS.map(at).find((own) => own.height <= SHEET) ?? small);
    from += left;
  }
  return out;
}

/** At most this many patterns fit under each other. `partSheets` has all of them. */
const TOGETHER = 4;
export const part: Drawings["part"] = (input, no) => {
  const row = input.parts.find((p) => p.no === no);
  // Fewer of them when they would get too small to read.
  for (let count = TOGETHER; ; count--) {
    const drawing = drawPart(input, no, [0, count], { width: PAPER.width, rest: true });
    if (count === 1 || !row || (drawing.height <= PAPER.height && Math.max(row.a, row.b) * drawing.scale >= 45)) return drawing;
  }
};

/** For a narrow card on screen: the first pattern only, 96 mm of paper wide. */
export const partCard = (input: DrawingInput, no: number): Drawing => drawPart(input, no, [0, 1], { width: 96, height: 27, small: true });

interface Format {
  width: number;
  /** Most room for one board. */
  height?: number;
  /** Says how many patterns are left out. */
  rest?: boolean;
  /** Without the lines of words below. */
  small?: boolean;
  /** Too many patterns on one page for a list of holes under each. */
  crowded?: boolean;
  /** No room for places drawn large. */
  tight?: boolean;
  /** One pattern under a head of its own. */
  alone?: boolean;
  common?: Common;
}

function drawPart(input: DrawingInput, no: number, [from, to]: readonly [number, number], format: Format = { width: PAPER.width }): Drawing {
  const row = input.parts.find((p) => p.no === no);
  const page = format.width;
  if (!row) return new Sheet().done(page, 10, 1, text.part(no, ""));
  const title = text.part(no, t.engine.parts[row.name]);
  if (row.role === "metal") {
    const sheet = new Sheet();
    const s = 1 / scaleFor([row.a, row.thickness], [page - 34, 20]);
    const [x, y] = [17, 14];
    const w = row.a * s;
    const h = Math.max(1.2, row.thickness * s);
    sheet.add(`<rect x="${x}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx=".4" fill="${colorOf(row)}" stroke="${INK}" stroke-width="${LINE}"/>`);
    sheet.dimension(x, x + w, 8, row.a);
    sheet.text(`Ø${row.thickness}`, x + w + 2, y + h / 2, { anchor: "start", color: MEASURE });
    sheet.text(scaleText(1 / s), page, y + h + 8, { anchor: "end", color: "#565b61", weight: 560 });
    return sheet.done(page, y + h + 11, s, title);
  }
  const { plans: all, variants } = named(input, row);
  const plans = all.slice(from, to);
  const several = variants.flat().length > 1 && !format.small && !format.alone;
  // Without places of holes on the right a small drawing may take that room.
  const bare = format.small && crowdedCard(plans[0]!);
  const common = format.common ?? commonOf(plans);
  const more = common.left - LEFT;
  const width = page - (several ? 47 + more : format.alone ? common.sides : bare || plans[0]!.marks.length === 0 ? 24 : 38 + more);
  let room = format.height ?? (plans.length === 1 ? 92 : plans.length === 2 ? 78 : 36);
  // Many patterns of one board share the page: smaller until all of them fit.
  for (;;) {
    // Only paper needs a scale that is on a ruler.
    const s = format.small ? Math.min(width / plans[0]!.U, room / plans[0]!.V) : 1 / scaleFor([plans[0]!.U, plans[0]!.V], [width, room]);
    const sheet = new Sheet();
    let y = 0;
    for (const [i, plan] of plans.entries()) y = board(sheet, plan, row, s, y, several ? variants[from + i]! : [], { ...format, common, crowded: plans.length > 3, tight: plans.length > 3 });
    if (format.rest && all.length > to) {
      sheet.text(text.morePatterns(all.length - to), 0, y + 3, { anchor: "start", weight: 720 });
      y += 5;
    }
    if (several) sheet.text(scaleText(1 / s), page, 3, { anchor: "end", color: "#565b61", weight: 560 });
    if (y <= PAPER.height || room < 8) return sheet.done(page, y, s, title);
    room = plans[0]!.V * s * 0.95;
  }
}

const spotsOf = (marks: readonly Mark[], axis: "u" | "v") => [...new Set(marks.map((m) => Math.round(m[axis] * 2) / 2))].sort((a, b) => a - b);
/**
 * Where the holes are: `us` below the board and `vs` right of it. When opposite edges are drilled at different
 * places, those of the left edge stand on the left (`lefts`) and those of the upper one above (`tops`):
 * nobody has to guess which edge a number is of. Blind holes in the other face have rows of their own there too
 * (`farUs`, `farVs`), under the name of that face.
 */
function distances({ marks }: Pick<Plan, "marks">): { us: number[]; vs: number[]; lefts: number[]; tops: number[]; farUs: number[]; farVs: number[] } {
  const side = (from: Mark["from"], other: Mark["from"], axis: "u" | "v") => {
    const across = new Set(spotsOf(marks.filter((m) => m.from === other), axis));
    return across.size === 0 ? [] : spotsOf(marks.filter((m) => m.from === from), axis).filter((v) => !across.has(v));
  };
  const behind = (m: Mark) => m.from === "far" && !m.through;
  const [far, front] = [marks.filter(behind), marks.filter((m) => !behind(m))];
  const [lefts, tops] = [side("u-", "u+", "v"), side("v+", "v-", "u")];
  const rest = (from: Mark["from"], own: number[], axis: "u" | "v") => spotsOf(front.filter((m) => m.from !== from || !own.includes(Math.round(m[axis] * 2) / 2)), axis);
  return { us: rest("v+", tops, "u"), vs: rest("u-", lefts, "v"), lefts, tops, farUs: spotsOf(far, "u"), farVs: spotsOf(far, "v") };
}
const crowdedCard = (plan: Pick<Plan, "marks">) => {
  const { us, vs, lefts, tops, farUs, farVs } = distances(plan);
  return us.length > 7 || tops.length + farUs.length > 7 || vs.length > 6 || lefts.length + farVs.length > 6;
};

/** Radius of the sign of a hole on paper. */
const signOf = (diameter: number, s: number) => Math.max(0.64, (diameter * s) / 2);
/** Holes whose signs run into each other at this scale, and cannot be told apart. `gap`: paper that has to stay free between two. */
function clustersOf({ marks }: Pick<Plan, "marks">, s: number, gap: number): Mark[][] {
  const flat = marks.filter((m) => m.from === "near" || m.from === "far");
  const left = new Set(flat);
  const out: Mark[][] = [];
  for (const first of flat) {
    if (!left.delete(first)) continue;
    const own = [first];
    for (const a of own)
      for (const b of left)
        if (Math.hypot(a.u - b.u, a.v - b.v) * s < signOf(a.diameter, s) + signOf(b.diameter, s) + gap) {
          left.delete(b);
          own.push(b);
        }
    if (own.length > 1) out.push(own);
  }
  return out;
}
const isFlat = (m: Mark) => m.from === "near" || m.from === "far";
/** A hole in the edge as it lies on paper: from its edge inwards, along `u` and `v`. */
function lying(m: Mark, { U, V }: Pick<Plan, "U" | "V">, s: number): [u1: number, u2: number, v1: number, v2: number] {
  const [r, deep] = [signOf(m.diameter, s), depthOf(m, s)];
  const [u, v] = [m.u * s, m.v * s];
  if (m.from === "u-") return [0, deep, v - r, v + r];
  if (m.from === "u+") return [U * s - deep, U * s, v - r, v + r];
  return m.from === "v-" ? [u - r, u + r, 0, deep] : [u - r, u + r, V * s - deep, V * s];
}
/** Lying down also where it is drawn small: a square would be a hole in the face. */
const depthOf = (m: Mark, s: number) => Math.max(m.depth * s, m.diameter >= 8 ? 2.2 : 0);
/** Signs of holes in an edge that lie over another sign at this scale, though the holes themselves do not meet. */
function collide(plan: Plan, s: number): boolean {
  const { marks } = plan;
  // A cam sits at the end of the hole for its bolt: these two always meet.
  const real = (a: Mark, b: Mark) => isFlat(b) && Math.min(Math.abs(a.u - b.u), Math.abs(a.v - b.v)) < 1 && (a.from[0] === "u" ? Math.min(b.u, plan.U - b.u) : Math.min(b.v, plan.V - b.v)) - b.diameter / 2 < a.depth;
  return marks.some((a, i) => {
    if (isFlat(a)) return false;
    const [u1, u2, v1, v2] = lying(a, plan, s);
    return marks.some((b, k) => {
      if (isFlat(b)) {
        const r = signOf(b.diameter, s) * 1.25;
        return !real(a, b) && Math.hypot(Math.max(0, u1 - b.u * s, b.u * s - u2), Math.max(0, v1 - b.v * s, b.v * s - v2)) < r;
      }
      if (k <= i) return false;
      const [p1, p2, q1, q2] = lying(b, plan, s);
      return p1 < u2 && u1 < p2 && q1 < v2 && v1 < q2;
    });
  });
}
/** Free paper between two signs, mm. Less on a board that has only half of the page: there it gets the whole page first. */
const CLEAR = 0.4;
/** Paper for a place drawn large, beside the board. */
const DETAIL = { width: 34, height: 26 };

function board(sheet: Sheet, plan: Plan, row: NumberedPart, s: number, top: number, variants: Variant[], { width: page, small, crowded, tight, alone, common }: Format): number {
  const { U, V, marks, ends, bands } = plan;
  const several = variants.length > 0;
  // A card on screen shows where the holes are; their places are on paper when there are many.
  const none = { us: [], vs: [], lefts: [], tops: [], farUs: [], farVs: [] };
  const { us, vs, lefts, tops, farUs, farVs } = small && crowdedCard(plan) ? none : distances(plan);
  const [w, h] = [U * s, V * s];
  const ox = small ? (lefts.length + farVs.length > 0 ? leftOf(plan) : LEFT) : (common?.left ?? leftOf(plan));
  /** Room for the numbers of the upper edge, between the board and its size. */
  const crest = tops.length + farUs.length > 0 ? 3.6 + (tops.length > 0 ? longest(tops) + 1.4 : 0) + (farUs.length > 0 ? longest(farUs) + 1.4 : 0) : 0;
  // The ends of a wide board are named on the line of its size, those of a narrow one over it.
  const level = alone === true && w > 2 * Math.max(textWidth(`${ends.left} ←`), textWidth(`→ ${ends.right}`)) + textWidth(mm(U), WHOLE) + 9;
  let y0 = top + (level ? 9.7 : alone ? 11.6 : 12) + crest;
  if (several) {
    const words = variants.map((own) => text.variant(own.name, own.partIds.length, own.where, own.mirrored)).join("  ·  ");
    const note = fold(words, page - 16);
    note.forEach((line, i) => sheet.text(line, 0, top + 3 + i * 4.6, { anchor: "start", weight: 720 }));
    const under = top + 3 + note.length * 4.6;
    summary(sheet, plan, row, 0, under, page);
    y0 = under + 14 + crest;
  }
  const oy = y0 + h;
  const X = (u: number) => ox + u * s;
  const Y = (v: number) => oy - v * s;

  sheet.add(`<rect x="${n(ox)}" y="${n(y0)}" width="${n(w)}" height="${n(h)}" fill="${colorOf(row)}" fill-opacity=".55" stroke="${INK}" stroke-width="${LINE}"/>`);
  // Banded sides: a thick line outside the board with the thickness of the band.
  const band = (value: number, x1: number, y1: number, x2: number, y2: number) => {
    if (value > 0) sheet.add(`<path d="${path([[x1, y1], [x2, y2]], false)}" stroke="${INK}" stroke-width="${value >= 1 ? 1.1 : 0.7}"/>`);
  };
  band(bands.top, ox, y0 - 0.9, ox + w, y0 - 0.9);
  band(bands.bottom, ox, oy + 0.9, ox + w, oy + 0.9);
  band(bands.left, ox - 0.9, y0, ox - 0.9, oy);
  band(bands.right, ox + w + 0.9, y0, ox + w + 0.9, oy);

  // What is seen on the face lies over what is hidden in the board.
  for (const m of [...marks].sort((a, b) => Number(isFlat(a)) - Number(isFlat(b)))) {
    const r = small ? Math.max(0.55, (m.diameter * s) / 2) : signOf(m.diameter, s);
    if (m.from === "near" || m.from === "far") {
      sheet.add(sign(m, X(m.u), Y(m.v), r, ` data-hole=""`));
    } else {
      const deep = depthOf(m, s);
      const [x, y] = [X(m.u), Y(m.v)];
      const box = m.from === "u-" ? [ox, y - r, deep, 2 * r] : m.from === "u+" ? [ox + w - deep, y - r, deep, 2 * r] : m.from === "v-" ? [x - r, oy - deep, 2 * r, deep] : [x - r, y0, 2 * r, deep];
      sheet.add(edge(m.diameter, box as [number, number, number, number], ` data-hole=""`));
    }
  }

  // The grain, where no hole is near: a board turned on the sheet is a spoilt board.
  const grained = MATERIALS[row.material!].grain;
  if (grained && w > 20 && h > 9) {
    const [half, tip] = [6, 1.1];
    const along = plan.grainAlong;
    const spots = [0.5, 0.3, 0.7, 0.2, 0.8].flatMap((a) => [0.5, 0.35, 0.65, 0.2, 0.8].map((b): [number, number] => [ox + w * b, y0 + h * a]));
    const spot = spots.find(([x, y]) => {
      const [rx, ry] = along ? [half + 1.5, 4] : [4, half + 1.5];
      return x - rx > ox && x + rx < ox + w && y - ry > y0 && y + ry < oy && marks.every((m) => Math.abs(X(m.u) - x) > rx + 1 || Math.abs(Y(m.v) - y) > ry + 1);
    });
    if (spot) {
      const [x, y] = spot;
      const line = along
        ? `M${n(x - half)} ${n(y)}H${n(x + half)}M${n(x - half + tip)} ${n(y - tip)}L${n(x - half)} ${n(y)}L${n(x - half + tip)} ${n(y + tip)}M${n(x + half - tip)} ${n(y - tip)}L${n(x + half)} ${n(y)}L${n(x + half - tip)} ${n(y + tip)}`
        : `M${n(x)} ${n(y - half)}V${n(y + half)}M${n(x - tip)} ${n(y - half + tip)}L${n(x)} ${n(y - half)}L${n(x + tip)} ${n(y - half + tip)}M${n(x - tip)} ${n(y + half - tip)}L${n(x)} ${n(y + half)}L${n(x + tip)} ${n(y + half - tip)}`;
      sheet.add(`<path data-grain="" d="${line}" fill="none" stroke="${INK}" stroke-width=".25"/>`);
    }
  }

  // Which way up: words inside the board where they fit.
  const soft = "#565b61";
  if (h > 24 && w > 34 && marks.length === 0 && !grained) {
    sheet.text(ends.top, ox + w / 2, y0 + 4, { color: soft, weight: 520 });
    sheet.text(ends.bottom, ox + w / 2, oy - 4, { color: soft, weight: 520 });
  }

  // Overall sizes above and on the left, places of holes below and on the right, all from one corner.
  sheet.dimension(ox, ox + w, y0 - crest - 5, U, { strong: !small });
  sheet.dimension(y0, oy, LEFT - 6, V, { upright: true, strong: !small });
  sheet.text(`← ${ends.left}`, level ? ox + 1.4 : ox - 1, y0 - crest - (level ? 7.6 : 10.2), { anchor: "start", color: soft, weight: 520 });
  sheet.text(`${ends.right} →`, level ? ox + w - 1.4 : ox + w + 1, y0 - crest - (level ? 7.6 : 10.2), { anchor: "end", color: soft, weight: 520 });
  // Several boards on one page: heights in two columns, so they take half the room.
  const columns = several || alone ? 2 : 1;
  const apart = STEP / columns;
  const right = spread(vs.map(Y), apart, y0 - 2, Math.max(oy + 2, y0 - 2 + (vs.length - 1) * apart));
  const wide = longest(vs) + 1.6;
  let bottom = oy + 3;
  if (us.length > 0) {
    const capacity = Math.floor((page - ox) / STEP);
    const layers = Math.ceil(us.length / capacity);
    const reach = Math.max(...us.map((u) => textWidth(mmHalf(u))));
    for (let layer = 0; layer < layers; layer++) {
      const own = us.filter((_, i) => i % layers === layer);
      // The heights reach below the board: its widths stay under the board, clear of their lines.
      const clear = Math.max(0, ...right) > oy + 2 && (own.length - 1) * STEP <= w + 3.5;
      const at = spread(own.map(X), STEP, ox - 2, clear ? ox + w + 1.5 : page - 3);
      // Numbers under the right side make way for a long column there.
      const free = at.some((x) => x > ox + w + 1.6) ? Math.max(oy + 6, Math.max(0, ...right) + 2) : oy + 6;
      const start = free + 1.5 + layer * (reach + 2);
      own.forEach((u, i) => {
        sheet.add(`<path d="M${n(X(u))} ${n(oy + 1.8)}V${n(oy + 3)}L${n(at[i]!)} ${n(oy + 6)}V${n(start - 0.7)}" stroke="${MEASURE}" stroke-width="${HAIR}"/>`);
        sheet.text(mmHalf(u), at[i]!, start, { color: MEASURE, anchor: "end", turn: true });
      });
      bottom = start + reach + 1;
    }
  }
  if (vs.length > 0) {
    vs.forEach((v, i) => {
      sheet.add(`<path d="M${n(ox + w + 1.8)} ${n(Y(v))}h1.2L${n(ox + w + 5.5)} ${n(right[i]!)}h${n(1 + (i % columns) * wide)}" stroke="${MEASURE}" stroke-width="${HAIR}"/>`);
      sheet.text(mmHalf(v), ox + w + 7.2 + (i % columns) * wide, right[i]!, { color: MEASURE, anchor: "start" });
      bottom = Math.max(bottom, right[i]! + 3);
    });
  }
  // The same on the left and above, for an edge drilled at places of its own and for the other face, each in its row.
  const beside = spread([...lefts, ...farVs].map(Y), STEP, y0 - 2, Math.max(oy + 2, y0 - 2 + (lefts.length + farVs.length - 1) * STEP));
  const farLeft = lefts.length > 0 ? longest(lefts) + 1.4 : 0;
  [...lefts, ...farVs].forEach((v, i) => {
    const far = i >= lefts.length;
    const end = ox - 3.6 - (far ? farLeft : 0);
    sheet.add(`<path data-side="${far ? "far" : "left"}" d="M${n(ox - 1.8)} ${n(Y(v))}h-.8L${n(ox - 3.6)} ${n(beside[i]!)}H${n(end)}" stroke="${MEASURE}" stroke-width="${HAIR}"/>`);
    sheet.text(mmHalf(v), end - 0.4, beside[i]!, { color: MEASURE, anchor: "end" });
    bottom = Math.max(bottom, beside[i]! + 3);
  });
  const over = spread([...tops, ...farUs].map(X), STEP, ox - 2, page - 3);
  const farUp = tops.length > 0 ? longest(tops) + 1.4 : 0;
  [...tops, ...farUs].forEach((u, i) => {
    const far = i >= tops.length;
    const end = y0 - 3.4 - (far ? farUp : 0);
    sheet.add(`<path data-side="${far ? "far" : "top"}" d="M${n(X(u))} ${n(y0 - 1.8)}v-.6L${n(over[i]!)} ${n(y0 - 3.4)}V${n(end)}" stroke="${MEASURE}" stroke-width="${HAIR}"/>`);
    sheet.text(mmHalf(u), over[i]!, end - 0.5, { color: MEASURE, anchor: "start", turn: true });
  });
  if (farUs.length > 0) {
    // Two faces, two sets of numbers: each says whose it is.
    const edges = marks.some((m) => m.from !== "near" && m.from !== "far");
    sheet.text(plan.behind, ox - 5.4, y0 - 3.9 - farUp - longest(farUs) / 2, { anchor: "end", color: MEASURE, weight: 640 });
    sheet.text(edges ? text.andEdges(plan.seen) : plan.seen, 0, oy + 8.6, { anchor: "start", color: MEASURE, weight: 640 });
  }
  // Clear of the turned size beside them: on a low board that is longer than the board is high.
  const own = textWidth(mm(V), small ? FONT : WHOLE) / 2 + 1.7;
  sheet.text(`${ends.top} ↑`, 0, Math.min(y0 + 2, y0 + h / 2 - own), { anchor: "start", color: soft, weight: 520 });
  if (oy - 2 >= y0 + h / 2 + own) sheet.text(`${ends.bottom} ↓`, 0, oy - 2, { anchor: "start", color: soft, weight: 520 });
  if (small) {
    sheet.text([text.seenFrom(plan.seen), ...(grained ? [text.grain(plan.grainAlong ? "↔" : "↕")] : [])].join(", "), 0, bottom + 3, { anchor: "start", color: soft, weight: 520 });
    return marks.length > 0 ? signs(sheet, marks, 0, bottom + 8, page) + 1.5 : bottom + 6;
  }
  // Holes that run together on the board are drawn once more, large, beside it.
  const beyond = ox + w + 7.2 + (vs.length > 0 ? columns * wide : 0);
  const clusters = tight ? [] : clustersOf(plan, s, page > HALF.width ? CLEAR : 0);
  const room = page - beyond - 3;
  // Beside every board of one number, or under every one of them.
  const reach = small ? beyond : Math.max(beyond, ox + w + 7.2 + columns * (common?.wide ?? 0));
  const inside = (alone || (several && !crowded)) && page - reach - 5 >= 58;
  /** Under each other beside the board, or beside each other under it. */
  const large = (x: number, y: number, width: number, row = false) => {
    let [at, low] = [y, y];
    for (const [i, own] of kindsOf(clusters, plan).slice(0, several && !row ? 1 : 2).entries()) {
      const end = detail(sheet, plan, own, ["I", "II"][i]!, s, { X, Y, x: row ? x + i * width : x, y: at, width }) + 3;
      if (!row) at = end;
      low = Math.max(low, end);
    }
    return low;
  };
  if (clusters.length > 0 && !inside && room >= 24) bottom = Math.max(bottom, large(beyond + 3, y0 - 4, room));
  // A short board leaves half of the line free: what to drill stands there, and the page holds more boards.
  const wx = reach + 5;
  if (inside) {
    let y = y0 + 1;
    if (marks.length > 0) y = legend(sheet, marks, wx, y, wx + 58) + 4;
    if (several) return Math.max(bottom, clusters.length > 0 ? large(wx, y + 1, kindsOf(clusters, plan).length > 1 ? 29 : 58, true) : y) + 5;
    y = summary(sheet, plan, row, wx, y, wx + 58, true) + 4.8;
    sheet.text(scaleText(1 / s), wx, y, { anchor: "start", color: soft, weight: 560 });
    return Math.max(bottom, clusters.length > 0 ? large(wx, y + 5, kindsOf(clusters, plan).length > 1 ? 29 : 58, true) : y + 1.5);
  }
  if (clusters.length > 0 && room < 24) bottom = large(ox, bottom + 5, (page - ox) / 2, true) - 1;
  if (marks.length > 0 && !crowded) bottom = legend(sheet, marks, alone ? 0 : ox, bottom + 3.5, page);
  if (several) return bottom + 5;
  sheet.text(scaleText(1 / s), page, bottom + 3, { anchor: "end", color: soft, weight: 560 });
  return summary(sheet, plan, row, alone ? 0 : ox, bottom + 3, page - 15, alone) + 3;
}

/** One of each kind of cluster: the same holes at the same distances. */
function kindsOf(clusters: Mark[][], { V }: Pick<Plan, "V">): Mark[][][] {
  const kinds = new Map<string, Mark[][]>();
  for (const own of clusters) {
    const u = Math.min(...own.map((m) => m.u));
    // At the same height too: the numbers of one large picture are true for all of its places.
    const key = own.map((m) => [Math.round((m.u - u) * 2), Math.round(m.v * 2), m.diameter, m.through, m.from].join()).sort().join(";");
    kinds.set(key, [...(kinds.get(key) ?? []), own]);
  }
  return [...kinds.values()].sort((a, b) => b[0]!.length - a[0]!.length || Math.min(a[0]![0]!.v, V - a[0]![0]!.v) - Math.min(b[0]![0]!.v, V - b[0]![0]!.v));
}

/** One place of a board drawn large, with the distances between its holes. Returns where the paper is free again. */
function detail(sheet: Sheet, { U, V, marks: all }: Plan, places: Mark[][], name: string, small: number, at: { X: (u: number) => number; Y: (v: number) => number; x: number; y: number; width: number }): number {
  const marks = places[0]!;
  const around = (axis: "u" | "v", list = marks): [number, number] => [Math.min(...list.map((m) => m[axis] - m.diameter / 2)), Math.max(...list.map((m) => m[axis] + m.diameter / 2))];
  // Thin rings on the board: all the places that look like this one, by their name where it has room.
  places.forEach((own, i) => {
    const [[u1, u2], [v1, v2]] = [around("u", own), around("v", own)];
    const r = Math.max(1.6, (Math.hypot(u2 - u1, v2 - v1) * small) / 2 + 0.7);
    sheet.add(`<circle data-place-of="${name}" cx="${n(at.X((u1 + u2) / 2))}" cy="${n(at.Y((v1 + v2) / 2))}" r="${n(r)}" stroke="${MEASURE}" stroke-width=".18"/>`);
    const [cx, cy, inward] = [at.X((u1 + u2) / 2), at.Y((v1 + v2) / 2), v1 + v2 > V ? 1 : -1];
    const long = textWidth(name) / 2;
    const spots = [[cx, cy + inward * (r + 2.2)], [cx + r + 1 + long, cy + inward * 1.4], [cx - r - 1 - long, cy + inward * 1.4], [cx, cy - inward * (r + 2.2)]] as const;
    const clear = ([x, y]: readonly [number, number]) => x - long > at.X(0) && x + long < at.X(U) && y - 1.7 > at.Y(V) && y + 1.7 < at.Y(0) && all.every((m) => Math.abs(at.X(m.u) - x) > long + 1 || Math.abs(at.Y(m.v) - y) > 2.6) && !sheet.labels.some((l) => Math.abs(l.x - x) < l.w / 2 + long + 0.4 && Math.abs(l.y - y) < l.h / 2 + 1.9);
    const spot = spots.find(clear) ?? (i === 0 ? spots[0] : undefined);
    if (spot) sheet.text(name, spot[0], spot[1], { color: MEASURE, weight: 720 });
  });
  // The nearest edge belongs to it: from there the maker measures.
  const REACH = 60;
  const window = (axis: "u" | "v", size: number): { from: number; to: number; edge: number | null } => {
    const [a, b] = around(axis);
    const near = Math.min(a, size - b) > REACH ? null : a <= size - b ? 0 : size;
    return { from: near === 0 ? 0 : Math.max(0, a - 8), to: near === size ? size : Math.min(size, b + 8), edge: near };
  };
  const [wu, wv] = [window("u", U), window("v", V)];
  const [du, dv] = [wu.to - wu.from, wv.to - wv.from];
  const numbers = 11;
  const largest = scaleFor([du, dv], [Math.min(at.width, DETAIL.width + numbers) - numbers, DETAIL.height]);
  // No larger than it takes to tell the holes apart.
  const scale = largest < 4 && clustersOf({ marks }, 1 / 4, CLEAR).length === 0 ? 4 : largest;
  const s = 1 / scale;
  const [ox, oy] = [at.x, at.y + 5 + dv * s];
  const X = (u: number) => ox + (u - wu.from) * s;
  const Y = (v: number) => oy - (v - wv.from) * s;
  sheet.text(`${name}, ${scaleText(scale)}`, at.x, at.y + 1.6, { anchor: "start", weight: 720 });
  sheet.add(`<g data-detail="${name}"><rect x="${n(ox)}" y="${n(oy - dv * s)}" width="${n(du * s)}" height="${n(dv * s)}" fill="#fff" stroke="${MEASURE}" stroke-width=".14" stroke-dasharray="1 .7"/>`);
  const edges = [wu.from === 0 && [X(0), Y(wv.from), X(0), Y(wv.to)], wu.to === U && [X(U), Y(wv.from), X(U), Y(wv.to)], wv.from === 0 && [X(wu.from), Y(0), X(wu.to), Y(0)], wv.to === V && [X(wu.from), Y(V), X(wu.to), Y(V)]].filter((own) => own !== false);
  sheet.add(edges.map(([x1, y1, x2, y2]) => `<path d="M${n(x1!)} ${n(y1!)}L${n(x2!)} ${n(y2!)}" stroke="${INK}" stroke-width="${LINE}"/>`).join(""));
  for (const m of marks) sheet.add(sign(m, X(m.u), Y(m.v), signOf(m.diameter, s)));
  sheet.add("</g>");
  /** A chain from the edge from hole to hole. */
  const chain = (values: number[], paper: (v: number) => number, upright: boolean) => {
    const steps = values.slice(1).map((v, i) => [values[i]!, v] as const);
    if (steps.length === 0) return 0;
    const line = upright ? ox + du * s + 2 : oy + 2;
    const p = (along: number, across: number) => (upright ? `${n(across)} ${n(along)}` : `${n(along)} ${n(across)}`);
    const middles = steps.map(([a, b]) => (paper(a) + paper(b)) / 2);
    const spots = spread(middles, STEP, -Infinity, Infinity);
    const long = Math.max(...steps.map(([a, b]) => textWidth(mmHalf(b - a))));
    sheet.add(
      `<path data-chain="${values.join(" ")}" d="M${p(paper(values[0]!), line)}L${p(paper(values.at(-1)!), line)}${values.map((v) => `M${p(paper(v), line - 0.9)}L${p(paper(v), line + 0.9)}`).join("")}${middles.map((v, i) => `M${p(v, line)}L${p(spots[i]!, line + 1.9)}`).join("")}" stroke="${MEASURE}" stroke-width="${HAIR + 0.02}"/>`,
    );
    steps.forEach(([a, b], i) =>
      upright ? sheet.text(mmHalf(b - a), line + 2.4, spots[i]!, { color: MEASURE, anchor: "start" }) : sheet.text(mmHalf(b - a), spots[i]!, line + 2.6, { color: MEASURE, anchor: "end", turn: true }),
    );
    return upright ? Math.max(...spots) + 2 : line + 2.6 + long;
  };
  const along = (axis: "u" | "v", edge: number | null) => [...new Set([...spotsOf(marks, axis), ...(edge === null ? [] : [edge])])].sort((a, b) => a - b);
  const [low, side] = [chain(along("u", wu.edge), X, false), chain(along("v", wv.edge), Y, true)];
  return Math.max(oy + 2, low, side) + 1;
}

/**
 * One hole seen from above. At this scale a pilot hole and a dowel hole are both a dot, and the wrong drill
 * spoils the board: every diameter has a shape of its own, the same in the whole set of documents.
 * Filled is through, dashed is a blind one in the other face.
 */
export const SIGNS: Record<number, (p: (dx: number, dy: number) => string, circle: string) => string> = {
  2: (p) => `M${p(0, -1.15)}L${p(1.1, 0.8)}L${p(-1.1, 0.8)}Z`,
  3: (p) => `M${p(0, 1.15)}L${p(1.1, -0.8)}L${p(-1.1, -0.8)}Z`,
  4: (p) => `M${p(0, -1.25)}L${p(1.25, 0)}L${p(0, 1.25)}L${p(-1.25, 0)}Z`,
  5: (_, circle) => circle,
  6: (p) => `M${p(-0.45, -1.2)}L${p(0.45, -1.2)}L${p(0.45, -0.45)}L${p(1.2, -0.45)}L${p(1.2, 0.45)}L${p(0.45, 0.45)}L${p(0.45, 1.2)}L${p(-0.45, 1.2)}L${p(-0.45, 0.45)}L${p(-1.2, 0.45)}L${p(-1.2, -0.45)}L${p(-0.45, -0.45)}Z`,
  7: (p) => `M${p(-0.95, -0.95)}L${p(0.95, -0.95)}L${p(0.95, 0.95)}L${p(-0.95, 0.95)}Z`,
  8: (p, circle) => `${circle}M${p(-1, 0)}L${p(1, 0)}M${p(0, -1)}L${p(0, 1)}`,
  15: (p, circle) => `${circle}M${p(-0.5, 0)}L${p(0, -0.5)}L${p(0.5, 0)}L${p(0, 0.5)}Z`,
  35: (p, circle) => `${circle}M${p(-0.71, -0.71)}L${p(0.71, 0.71)}M${p(-0.71, 0.71)}L${p(0.71, -0.71)}`,
};
function sign({ diameter, through, from }: Pick<Mark, "diameter" | "through" | "from">, x: number, y: number, r: number, data = ""): string {
  const at = (dx: number, dy: number) => `${n(x + dx * r)} ${n(y + dy * r)}`;
  const circle = `M${at(-1, 0)}A${n(r)} ${n(r)} 0 1 1 ${at(1, 0)}A${n(r)} ${n(r)} 0 1 1 ${at(-1, 0)}Z`;
  const shape = (SIGNS[diameter] ?? SIGNS[8]!)(at, circle);
  return `<path${data} data-diameter="${diameter}" d="${shape}" fill="${through ? INK : "#fff"}" stroke="${INK}" stroke-width="${HAIR + 0.07}"${from === "far" && !through ? ` stroke-dasharray=".6 .5"` : ""}/>`;
}

/** A hole in the edge lies down. The one for a dowel is brown like the dowel: a line inside it ran together with its sides. */
function edge(diameter: number, [x, y, w, h]: readonly [number, number, number, number], data: string): string {
  const dowel = diameter >= 8;
  return `<rect${data} data-diameter="${diameter}" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${dowel ? "#dba968" : "#fff"}"${dowel ? "" : ' fill-opacity=".7"'} stroke="${INK}" stroke-width="${HAIR}"${dowel ? "" : ' stroke-dasharray=".8 .4"'}/>`;
}

/** On a small card only what the signs mean. */
function signs(sheet: Sheet, marks: Mark[], x: number, y: number, page: number): number {
  const of = (m: Mark) => (m.through ? "through" : m.from === "near" ? "blind" : m.from === "far" ? "far" : "edge");
  const found = new Map<string, Set<number>>();
  for (const m of marks) found.set(of(m), (found.get(of(m)) ?? new Set()).add(m.diameter));
  let [cx, cy] = [x, y];
  for (const kind of ["through", "blind", "far", "edge"] as const) {
    if (!found.has(kind)) continue;
    // One sign for each diameter, then what is common to them.
    const signs = [...found.get(kind)!].sort((a, b) => a - b).map((d) => ({ d, words: `Ø${mmHalf(d)}` }));
    const wide = signs.reduce((sum, { words }) => sum + textWidth(words) + 4.4, 0) + textWidth(text.signs[kind]) + 1;
    if (cx > x && cx + wide > page) [cx, cy] = [x, cy + 4.6];
    for (const { d, words } of signs) {
      sheet.add(kind === "edge" ? edgeSign(20, d, cx + 0.2, cy) : sign({ diameter: d, through: kind === "through", from: kind === "far" ? "far" : "near" }, cx + 1.1, cy, 0.95));
      sheet.text(words, cx + 2.9, cy, { anchor: "start", color: "#565b61", weight: 640 });
      cx += textWidth(words) + 4.4;
    }
    sheet.text(text.signs[kind], cx - 0.4, cy, { anchor: "start", color: "#565b61", weight: 520 });
    cx += textWidth(text.signs[kind]) + 3.4;
  }
  return cy + 1.5;
}

/** A hole in the edge, lying down: a deep one is longer. */
const edgeWidth = (depth: number, diameter: number) => Math.min(2.8, Math.max(diameter >= 8 ? 2.2 : 1.4, depth / 12));
const edgeSign = (depth: number, diameter: number, x: number, y: number) => edge(diameter, [x, y - 0.7, edgeWidth(depth, diameter), 1.4], ` data-sign=""`);

/** What to drill: diameter, depth and how many, in the signs used on the board. */
function legend(sheet: Sheet, marks: Mark[], x: number, y: number, page: number): number {
  const groups = new Map<string, { mark: Mark; count: number }>();
  for (const mark of marks) {
    // Through is through, from whichever face it was drilled: one sign, one line.
    const side = mark.from === "near" || mark.from === "far" ? (mark.through ? "near" : mark.from) : "edge";
    const key = [side, mark.diameter, mark.depth, mark.through].join();
    const known = groups.get(key);
    if (known) known.count++;
    else groups.set(key, { mark, count: 1 });
  }
  let [cx, cy] = [x, y];
  const order = (m: Mark) => (m.from === "near" || (m.from === "far" && m.through) ? 0 : m.from === "far" ? 1 : 2);
  for (const { mark, count } of [...groups.values()].sort((a, b) => order(a.mark) - order(b.mark) || b.mark.diameter - a.mark.diameter)) {
    const { from, diameter, depth, through } = mark;
    const words = text.hole(mmHalf(diameter), through ? null : mmHalf(Math.round(depth * 2) / 2), count, from === "near" || (from === "far" && through) ? "near" : from === "far" ? "far" : "edge");
    const flat = from === "near" || from === "far";
    const gap = (flat ? 2.2 : edgeWidth(depth, diameter)) + 1.2;
    const wide = textWidth(words) + gap + 0.8;
    if (cx > x && cx + wide > page) [cx, cy] = [x, cy + 4.6];
    sheet.add(flat ? sign(mark, cx + 1.1, cy, 1) : edgeSign(depth, diameter, cx, cy));
    sheet.text(words, cx + gap, cy, { anchor: "start", weight: 560 });
    cx += wide + 4;
  }
  return cy + 1.5;
}

/** Breaks a line of facts between two of them. */
function fold(words: string, room: number): string[] {
  const lines: string[] = [];
  // Only a fact longer than the line is broken inside.
  for (const fact of words.split("  ·  ").flatMap((own) => (textWidth(own) > room ? own.split(/(?<=;) /) : [own]))) {
    const longer = lines.length > 0 ? `${lines.at(-1)}  ·  ${fact}` : fact;
    if (lines.length > 0 && textWidth(longer) <= room) lines[lines.length - 1] = longer;
    else lines.push(fact);
  }
  return lines;
}

const mmHalf = (value: number) => (Number.isInteger(value) ? mm(value) : `${mm(Math.floor(value))},5`);

/** How the board is cut out of the sheet and what is glued on. `short`: what a thick line means is said once on the page. */
function summary(sheet: Sheet, { grainAlong, bands, seen }: Plan, row: NumberedPart, x: number, y: number, page: number, short = false): number {
  const words = [`A ${grainAlong ? "↔" : "↕"} ${mm(row.a)}, B ${grainAlong ? "↕" : "↔"} ${mm(row.b)}`, isPanel(row) ? t.explode.general.whole(mm(row.thickness)) : `${row.thickness} mm`, seen];
  const banded = [...new Set(Object.values(bands).filter((b) => b > 0))];
  if (MATERIALS[row.material!].grain) words.push(text.grain(grainAlong ? "↔" : "↕"));
  if (banded.length > 0) words.push((short ? text.bandShort : text.band)(banded.map((b) => String(b).replace(".", ",")).join(", ")));
  const lines = fold(words.join("  ·  "), page - x);
  lines.forEach((line, i) => sheet.text(line, x, y + i * 4.6, { anchor: "start", weight: 560 }));
  return y + (lines.length - 1) * 4.6;
}
