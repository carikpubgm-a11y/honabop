import type { Drawing, DrawingInput, Drawings, DrillHole, NumberedPart, Part, Vec3 } from "@/lib/contracts";
import { MATERIALS } from "@/lib/contracts";
import { drillHoles } from "@/lib/engine";
import { t } from "@/lib/i18n";
import { colorOf } from "./exploded";
import { HAIR, INK, LINE, MEASURE, PAPER, Sheet, mm, n, path, scaleFor, scaleText, spread, textWidth } from "./svg";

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
  /** Which face the reader looks at, in words. */
  seen: string;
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

/** On paper no more than two patterns share a page: small drawings of holes help nobody. */
export function partSheets(input: DrawingInput, no: number): Drawing[] {
  const row = input.parts.find((p) => p.no === no);
  const count = !row || row.role === "metal" ? 1 : Math.max(1, Math.ceil(drillingPlans(input, row).length / 2));
  return Array.from({ length: count }, (_, i) => drawPart(input, no, [i * 2, i * 2 + 2], { width: PAPER.width, height: 62 }));
}

/** At most this many patterns fit under each other. `partSheets` has all of them. */
const TOGETHER = 4;
export const part: Drawings["part"] = (input, no) => drawPart(input, no, [0, TOGETHER], { width: PAPER.width, rest: true });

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
  const all = drillingPlans(input, row);
  const plans = all.slice(from, to);
  const several = all.length > 1 && !format.small;
  // Without places of holes on the right a small drawing may take that room.
  const bare = format.small && crowdedCard(plans[0]!);
  const width = page - (several ? 47 : bare || plans[0]!.marks.length === 0 ? 24 : 38);
  let room = format.height ?? (plans.length === 1 ? 92 : plans.length === 2 ? 78 : 36);
  // Many patterns of one board share the page: smaller until all of them fit.
  for (;;) {
    // Only paper needs a scale that is on a ruler.
    const s = format.small ? Math.min(width / plans[0]!.U, room / plans[0]!.V) : 1 / scaleFor([plans[0]!.U, plans[0]!.V], [width, room]);
    const sheet = new Sheet();
    let y = 0;
    for (const plan of plans) y = board(sheet, plan, row, s, y, several, { ...format, crowded: plans.length > 3 });
    if (format.rest && all.length > to) {
      sheet.text(text.morePatterns(all.length - to), 0, y + 3, { anchor: "start", weight: 720 });
      y += 5;
    }
    if (several) sheet.text(scaleText(1 / s), page, 3, { anchor: "end", color: "#565b61", weight: 560 });
    if (y <= PAPER.height || room < 8) return sheet.done(page, y, s, title);
    room = plans[0]!.V * s * 0.95;
  }
}

const distances = ({ marks }: Pick<Plan, "marks">) =>
  (["u", "v"] as const).map((axis) => [...new Set(marks.map((m) => Math.round(m[axis] * 2) / 2))].sort((a, b) => a - b)) as [number[], number[]];
const crowdedCard = (plan: Pick<Plan, "marks">) => {
  const [us, vs] = distances(plan);
  return us.length > 7 || vs.length > 6;
};

function board(sheet: Sheet, plan: Plan, row: NumberedPart, s: number, top: number, several: boolean, { width: page, small, crowded }: Format): number {
  const { U, V, marks, ends, bands } = plan;
  // A card on screen shows where the holes are; their places are on paper when there are many.
  const [us, vs] = small && crowdedCard(plan) ? [[], []] : distances(plan);
  const [w, h] = [U * s, V * s];
  const ox = 19;
  let y0 = top + 12;
  if (!small && (several || plan.mirrored.length > 0)) {
    const notes = [text.pieces(plan.partIds.length), ...(plan.mirrored.length > 0 ? [text.mirrored(plan.mirrored.length)] : [])];
    const note = notes.join(", ");
    sheet.text(note, 0, top + 3, { anchor: "start", weight: 720 });
    if (several) summary(sheet, plan, row, textWidth(note) + 6, top + 3);
    y0 += 5;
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

  for (const m of marks) {
    const r = Math.max(small ? 0.55 : 0.64, (m.diameter * s) / 2);
    if (m.from === "near" || m.from === "far") {
      sheet.add(sign(m, X(m.u), Y(m.v), r, ` data-hole=""`));
    } else {
      const deep = m.depth * s;
      const [x, y] = [X(m.u), Y(m.v)];
      const box = m.from === "u-" ? [ox, y - r, deep, 2 * r] : m.from === "u+" ? [ox + w - deep, y - r, deep, 2 * r] : m.from === "v-" ? [x - r, oy - deep, 2 * r, deep] : [x - r, y0, 2 * r, deep];
      sheet.add(`<rect data-hole="" x="${n(box[0]!)}" y="${n(box[1]!)}" width="${n(box[2]!)}" height="${n(box[3]!)}" fill="#fff" fill-opacity=".7" stroke="${INK}" stroke-width="${HAIR}" stroke-dasharray=".8 .4"/>`);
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
  sheet.dimension(ox, ox + w, y0 - 5, U);
  sheet.dimension(y0, oy, ox - 6, V, { upright: true });
  sheet.text(`${ends.left} ←`, ox - 1, y0 - 9.6, { anchor: "start", color: soft, weight: 520 });
  sheet.text(`→ ${ends.right}`, ox + w + 1, y0 - 9.6, { anchor: "end", color: soft, weight: 520 });
  // Several boards on one page: heights in two columns, so they take half the room.
  const columns = several ? 2 : 1;
  const apart = STEP / columns;
  const right = spread(vs.map(Y), apart, y0 - 2, Math.max(oy + 2, y0 - 2 + (vs.length - 1) * apart));
  const wide = Math.max(0, ...vs.map((v) => textWidth(mmHalf(v)))) + 1.6;
  let bottom = oy + 3;
  if (us.length > 0) {
    const capacity = Math.floor((page - ox) / STEP);
    const layers = Math.ceil(us.length / capacity);
    const reach = Math.max(...us.map((u) => textWidth(mmHalf(u))));
    for (let layer = 0; layer < layers; layer++) {
      const own = us.filter((_, i) => i % layers === layer);
      const at = spread(own.map(X), STEP, ox - 2, page - 3);
      // Numbers under the right side make way for a long column there.
      const free = at.some((x) => x > ox + w + 4) ? Math.max(oy + 6, Math.max(0, ...right) + 2) : oy + 6;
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
  sheet.text(`${ends.top} ↑`, 0, y0 + 2, { anchor: "start", color: soft, weight: 520 });
  if (h > 9) sheet.text(`${ends.bottom} ↓`, 0, oy - 2, { anchor: "start", color: soft, weight: 520 });
  if (small) {
    sheet.text([text.seenFrom(plan.seen), ...(grained ? [text.grain(plan.grainAlong ? "↔" : "↕")] : [])].join(", "), 0, bottom + 3, { anchor: "start", color: soft, weight: 520 });
    return marks.length > 0 ? signs(sheet, marks, 0, bottom + 8, page) + 1.5 : bottom + 6;
  }
  if (marks.length > 0 && !crowded) bottom = legend(sheet, marks, ox, bottom + 3.5, page);
  if (several) return bottom + 5;
  sheet.text(scaleText(1 / s), page, bottom + 3, { anchor: "end", color: soft, weight: 560 });
  summary(sheet, plan, row, ox, bottom + 3);
  return bottom + 6;
}

/**
 * One hole seen from above. At this scale a pilot hole and a dowel hole are both a dot, and the wrong drill
 * spoils the board: so the shape says the diameter, filled is through, dashed is a blind one in the other face.
 */
function sign({ diameter, through, from }: Pick<Mark, "diameter" | "through" | "from">, x: number, y: number, r: number, data = ""): string {
  const at = (dx: number, dy: number) => `${n(x + dx * r)} ${n(y + dy * r)}`;
  const circle = `M${at(-1, 0)}A${n(r)} ${n(r)} 0 1 1 ${at(1, 0)}A${n(r)} ${n(r)} 0 1 1 ${at(-1, 0)}Z`;
  const shape =
    diameter <= 3
      ? `M${at(0, -1.15)}L${at(1.1, 0.8)}L${at(-1.1, 0.8)}Z`
      : diameter <= 4
        ? `M${at(0, -1.25)}L${at(1.25, 0)}L${at(0, 1.25)}L${at(-1.25, 0)}Z`
        : diameter <= 6
          ? circle
          : diameter <= 7
            ? `M${at(-0.95, -0.95)}H${n(x + 0.95 * r)}V${n(y + 0.95 * r)}H${n(x - 0.95 * r)}Z`
            : `${circle}M${at(-1, 0)}L${at(1, 0)}M${at(0, -1)}L${at(0, 1)}`;
  return `<path${data} d="${shape}" fill="${through ? INK : "#fff"}" stroke="${INK}" stroke-width="${HAIR + 0.07}"${from === "far" && !through ? ` stroke-dasharray=".6 .5"` : ""}/>`;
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
    const wide = (kind === "edge" ? 3.4 : signs.reduce((sum, { words }) => sum + textWidth(words) + 4.4, 0)) + textWidth(text.signs[kind]) + 1;
    if (cx > x && cx + wide > page) [cx, cy] = [x, cy + 4.6];
    if (kind === "edge") {
      sheet.add(edgeSign(20, cx, cy));
      cx += 3.4;
    } else
      for (const { d, words } of signs) {
        sheet.add(sign({ diameter: d, through: kind === "through", from: kind === "far" ? "far" : "near" }, cx + 1.1, cy, 0.95));
        sheet.text(words, cx + 2.9, cy, { anchor: "start", color: "#565b61", weight: 640 });
        cx += textWidth(words) + 4.4;
      }
    sheet.text(text.signs[kind], cx - 0.4, cy, { anchor: "start", color: "#565b61", weight: 520 });
    cx += textWidth(text.signs[kind]) + 3.4;
  }
  return cy + 1.5;
}

/** A hole in the edge, lying down: a deep one is longer. */
const edgeSign = (depth: number, x: number, y: number) =>
  `<rect x="${n(x)}" y="${n(y - 0.7)}" width="${n(Math.min(2.8, Math.max(1.4, depth / 12)))}" height="1.4" fill="#fff" stroke="${INK}" stroke-width=".18" stroke-dasharray=".8 .4"/>`;

/** What to drill: diameter, depth and how many, in the signs used on the board. */
function legend(sheet: Sheet, marks: Mark[], x: number, y: number, page: number): number {
  const groups = new Map<string, { mark: Mark; count: number }>();
  for (const mark of marks) {
    const side = mark.from === "near" || mark.from === "far" ? mark.from : "edge";
    const key = [side, mark.diameter, mark.depth, mark.through].join();
    const known = groups.get(key);
    if (known) known.count++;
    else groups.set(key, { mark, count: 1 });
  }
  let [cx, cy] = [x, y];
  const order = (m: Mark) => (m.from === "near" ? 0 : m.from === "far" ? 1 : 2);
  for (const { mark, count } of [...groups.values()].sort((a, b) => order(a.mark) - order(b.mark) || b.mark.diameter - a.mark.diameter)) {
    const { from, diameter, depth, through } = mark;
    const words = text.hole(mmHalf(diameter), through ? null : mmHalf(Math.round(depth * 2) / 2), count, from === "near" ? "near" : from === "far" ? "far" : "edge");
    const wide = textWidth(words) + 4;
    if (cx > x && cx + wide > page) [cx, cy] = [x, cy + 4.6];
    if (from === "near" || from === "far")
      sheet.add(sign(mark, cx + 1.1, cy, 1));
    else sheet.add(edgeSign(depth, cx, cy));
    sheet.text(words, cx + 3.2, cy, { anchor: "start", weight: 560 });
    cx += wide + 4;
  }
  return cy + 1.5;
}

const mmHalf = (value: number) => (Number.isInteger(value) ? mm(value) : `${mm(Math.floor(value))},5`);

/** How the board is cut out of the sheet and what is glued on. */
function summary(sheet: Sheet, { grainAlong, bands, seen }: Plan, row: NumberedPart, x: number, y: number) {
  const words = [`A ${grainAlong ? "↔" : "↕"} ${mm(row.a)}, B ${grainAlong ? "↕" : "↔"} ${mm(row.b)}`, `${row.thickness} mm`, seen];
  const banded = [...new Set(Object.values(bands).filter((b) => b > 0))];
  if (MATERIALS[row.material!].grain) words.push(text.grain(grainAlong ? "↔" : "↕"));
  if (banded.length > 0) words.push(text.band(banded.map((b) => String(b).replace(".", ",")).join(", ")));
  sheet.text(words.join("  ·  "), x, y, { anchor: "start", weight: 560 });
}
