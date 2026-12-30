import {
  DEFAULT_SHEET,
  DRAWER_HANDLE_SPACE_MM,
  LIMITS,
  MAX_SECTION_MM,
  wardrobeSpecSchema,
  type BuildResult,
  type CutItem,
  type Edges,
  type Issue,
  type Part,
  type PartName,
  type PartRole,
  type WardrobeSpec,
} from "@/lib/contracts";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";

/** Body board, doors and drawer fronts. */
const BOARD = 16;
/** HDF. */
const BACK = 3;
const DOOR_GAP = 3;
/** Air between the body and the closed door. */
const DOOR_OFFSET = 2;
const PLINTH = 80;
const PLINTH_SETBACK = 40;
const MIN_SECTION = 200;
const SHELF_SETBACK = 20;
const SHELF_STEP = 350;
const MAX_SHELF_SPAN = 800;
const RAIL_SIZE = 25;
const MIN_RAIL_DEPTH = 480;
const DRAWER_STEP = 200;
const DRAWER_BOX_HEIGHT = 140;
/** Slides need this much on each side of the drawer box. */
const SLIDE_SPACE = 13;
const MIN_DRAWER_LENGTH = 250;
/** Air behind the drawer box. */
const DRAWER_BACK_SPACE = 24;
/** Hinge plate and arm reach this far back from the front edge of the side. Drawer liners start behind them. */
const HINGE_ZONE = 70;
/** A wider section gets two doors. */
const MAX_DOOR_WIDTH = 600;
const FRONT_EDGE = 2;
const BODY_EDGE = 0.4;

const USABLE_LENGTH = DEFAULT_SHEET.length - 2 * DEFAULT_SHEET.trim;
const USABLE_WIDTH = DEFAULT_SHEET.width - 2 * DEFAULT_SHEET.trim;

const text = t.engine.issues;
type Axis = Part["grain"];

/** Whole-number split of `total` into `count` parts that differ by at most 1. */
function split(total: number, count: number): number[] {
  const base = Math.floor(total / count);
  const rest = total - base * count;
  return Array.from({ length: count }, (_, i) => base + (i < rest ? 1 : 0));
}

function specIssues(spec: unknown): Issue[] {
  const parsed = wardrobeSpecSchema.safeParse(spec);
  if (parsed.success) return [];
  const issues = new Map<string, Issue>();
  for (const { path, code } of parsed.error.issues) {
    const field = path[0];
    if (issues.has(String(field))) continue;
    if (field === "width" || field === "height" || field === "depth") {
      const name = t.engine.sizeNames[field];
      const { min, max } = LIMITS[field];
      issues.set(
        field,
        code === "too_small" || code === "too_big"
          ? {
              code: `${field}-range`,
              field,
              message: text.range.message(name, formatMm(min), formatMm(max)),
              fix: text.range.fix(formatMm(min), formatMm(max)),
            }
          : { code: "not-integer", field, message: text.notInteger.message(name), fix: text.notInteger.fix },
      );
    } else if (field === "sections") {
      const { min, max } = LIMITS.sections;
      issues.set(field, {
        code: "sections-range",
        field,
        message: text.sectionsRange.message(min, max),
        fix: text.sectionsRange.fix,
      });
    } else {
      issues.set(String(field), {
        code: "not-integer",
        ...(field === "doors" && { field }),
        ...text.invalidSpec,
      });
    }
  }
  return [...issues.values()];
}

export function buildWardrobe(spec: WardrobeSpec): BuildResult {
  const errors = specIssues(spec);
  if (errors.length > 0) return rejected(spec, errors);

  const { width, height, depth, sections, doors } = spec;
  const count = sections.length;
  const inner = width - (count + 1) * BOARD;
  if (inner < count * MIN_SECTION) {
    const maxSections = Math.floor((width - BOARD) / (MIN_SECTION + BOARD));
    const minWidth = count * MIN_SECTION + (count + 1) * BOARD;
    errors.push({
      code: "section-too-narrow",
      field: "sections",
      message: text.sectionTooNarrow.message(formatMm(Math.floor(inner / count)), formatMm(MIN_SECTION)),
      fix: text.sectionTooNarrow.fix(maxSections, formatMm(minWidth)),
    });
    return rejected(spec, errors);
  }

  if (inner > count * MAX_SECTION_MM) {
    const minSections = Math.ceil((width - BOARD) / (MAX_SECTION_MM + BOARD));
    errors.push({
      code: "section-too-wide",
      field: "sections",
      message: text.sectionTooWide.message(formatMm(Math.ceil(inner / count)), formatMm(MAX_SECTION_MM)),
      fix: text.sectionTooWide.fix(minSections, formatMm(width)),
    });
    return rejected(spec, errors);
  }

  const warnings: Issue[] = [];
  const parts: Part[] = [];
  const add = (
    name: PartName,
    role: PartRole,
    [x, y, z]: [number, number, number],
    [w, h, d]: [number, number, number],
    extra: Partial<Part> = {},
  ) => {
    const sameName = parts.filter((p) => p.name === name).length;
    parts.push({ id: `${name}-${sameName + 1}`, name, role, x, y, z, w, h, d, grain: grainAxis(role, w, h, d), ...extra });
  };

  const sectionWidths = split(inner, count);
  const sectionX: number[] = [];
  let cursor = BOARD;
  for (const w of sectionWidths) {
    sectionX.push(cursor);
    cursor += w + BOARD;
  }

  const bodyFront = depth - (doors ? BOARD + DOOR_OFFSET : 0);
  const bodyDepth = bodyFront - BACK;
  const shelfDepth = bodyDepth - SHELF_SETBACK;
  const floorY = PLINTH + BOARD;
  const ceilingY = height - BOARD;
  const innerHeight = ceilingY - floorY;
  const between = width - 2 * BOARD;

  add("side", "body", [0, 0, BACK], [BOARD, height, bodyDepth]);
  add("side", "body", [width - BOARD, 0, BACK], [BOARD, height, bodyDepth]);
  add("top", "body", [BOARD, ceilingY, BACK], [between, BOARD, bodyDepth]);
  add("bottom", "body", [BOARD, PLINTH, BACK], [between, BOARD, bodyDepth]);
  add("plinth", "body", [BOARD, 0, bodyFront - PLINTH_SETBACK], [between, PLINTH, BOARD]);

  // A back panel wider than a sheet is joined behind the middle of a divider.
  const backHeight = height - PLINTH;
  const joints = [...sectionX.slice(1).map((x) => x - BOARD / 2), width];
  let backX = 0;
  joints.forEach((joint, i) => {
    const next = joints[i + 1];
    if (next !== undefined && fitsRotated(next - backX, backHeight)) return;
    add("back", "back", [backX, PLINTH, 0], [joint - backX, backHeight, BACK]);
    backX = joint;
  });

  sectionX.slice(1).forEach((x) => add("divider", "body", [x - BOARD, floorY, BACK], [BOARD, innerHeight, bodyDepth]));

  sections.forEach((kind, section) => {
    const x = sectionX[section]!;
    const w = sectionWidths[section]!;
    const shelf = (y: number) => add("shelf", "body", [x, y, BACK], [w, BOARD, shelfDepth], { section });
    const shelvesBetween = (from: number, to: number, shelves: number) => {
      const free = to - from - shelves * BOARD;
      for (let i = 1; i <= shelves; i++) shelf(from + Math.floor((i * free) / (shelves + 1)) + (i - 1) * BOARD);
    };

    if (kind === "shelves") {
      shelvesBetween(floorY, ceilingY, Math.max(1, Math.round(innerHeight / SHELF_STEP) - 1));
    }

    if (kind === "rail") {
      const hatShelf = innerHeight > 1500;
      const under = hatShelf ? ceilingY - 300 - BOARD : ceilingY;
      if (hatShelf) shelf(under);
      add(
        "rail",
        "metal",
        [x, under - 65, BACK + Math.floor(bodyDepth / 2) - 12],
        [w, RAIL_SIZE, RAIL_SIZE],
        { section },
      );
      if (bodyDepth < MIN_RAIL_DEPTH) {
        warnings.push({
          code: "rail-depth",
          field: "depth",
          section,
          message: text.railDepth.message(section + 1),
          fix: text.railDepth.fix(formatMm(depth + MIN_RAIL_DEPTH - bodyDepth)),
        });
      }
    }

    if (kind === "drawers") {
      const drawers = Math.max(1, Math.min(4, Math.floor((innerHeight - 200) / DRAWER_STEP)));
      const cover = floorY + drawers * DRAWER_STEP + 2;
      // Behind hinged doors the drawers run between two liners, clear of the hinges.
      const liner = doors ? BOARD : 0;
      const openingX = x + liner;
      const opening = w - 2 * liner;
      const boxWidth = opening - 2 * SLIDE_SPACE;
      const frontZ = (doors ? depth - BOARD - DRAWER_HANDLE_SPACE_MM : BACK + shelfDepth) - BOARD;
      const boxLength = Math.floor((frontZ - BACK - DRAWER_BACK_SPACE) / 50) * 50;
      const boxZ = frontZ - boxLength;
      if (opening < MIN_SECTION) {
        if (!errors.some((e) => e.code === "section-too-narrow")) {
          const needed = MIN_SECTION + 2 * liner;
          errors.push({
            code: "section-too-narrow",
            field: "sections",
            section,
            message: text.drawerTooNarrow.message(section + 1, formatMm(w), formatMm(needed)),
            fix: text.drawerTooNarrow.fix(
              Math.floor((width - BOARD) / (needed + BOARD)),
              formatMm(count * needed + (count + 1) * BOARD),
            ),
          });
        }
        return;
      }
      if (boxLength < MIN_DRAWER_LENGTH) {
        if (!errors.some((e) => e.code === "drawer-depth")) {
          const minDepth = depth + BACK + DRAWER_BACK_SPACE + MIN_DRAWER_LENGTH - frontZ;
          errors.push({
            code: "drawer-depth",
            field: "depth",
            section,
            message: text.drawerDepth.message,
            fix: text.drawerDepth.fix(formatMm(minDepth)),
          });
        }
        return;
      }
      if (doors) {
        const size: [number, number, number] = [BOARD, cover - floorY, bodyFront - HINGE_ZONE - BACK];
        add("drawer-liner", "body", [x, floorY, BACK], size, { section });
        add("drawer-liner", "body", [x + w - BOARD, floorY, BACK], size, { section });
      }
      for (let drawer = 0; drawer < drawers; drawer++) {
        const y = floorY + drawer * DRAWER_STEP + 2;
        const boxX = openingX + SLIDE_SPACE;
        const boxY = y + 20;
        const cross = boxWidth - 2 * BOARD;
        const extra = { section, drawer };
        add("drawer-front", "front", [openingX + 2, y, frontZ], [opening - 4, DRAWER_STEP - 4, BOARD], extra);
        add("drawer-side", "body", [boxX, boxY, boxZ], [BOARD, DRAWER_BOX_HEIGHT, boxLength], extra);
        add("drawer-side", "body", [boxX + boxWidth - BOARD, boxY, boxZ], [BOARD, DRAWER_BOX_HEIGHT, boxLength], extra);
        add("drawer-inner-front", "body", [boxX + BOARD, boxY, frontZ - BOARD], [cross, DRAWER_BOX_HEIGHT, BOARD], extra);
        add("drawer-back", "body", [boxX + BOARD, boxY, boxZ], [cross, DRAWER_BOX_HEIGHT, BOARD], extra);
        add("drawer-bottom", "back", [boxX, boxY - BACK, boxZ], [boxWidth, BACK, boxLength], extra);
      }
      shelf(cover);
      const rest = ceilingY - cover - BOARD;
      if (rest > 500) shelvesBetween(cover + BOARD, ceilingY, Math.max(1, Math.round(rest / SHELF_STEP) - 1));
    }
  });

  const widest = Math.max(...sectionWidths);
  if (widest > MAX_SHELF_SPAN && sections.some((kind) => kind !== "rail")) {
    warnings.push({
      code: "shelf-span",
      field: "sections",
      message: text.shelfSpan.message(formatMm(widest), formatMm(MAX_SHELF_SPAN)),
      fix: text.shelfSpan.fix,
    });
  }

  let hinges = 0;
  if (doors) {
    const doorCount = count * (width / count > MAX_DOOR_WIDTH ? 2 : 1);
    const doorHeight = backHeight - 4;
    const doorWidths = split(width - (doorCount + 1) * DOOR_GAP, doorCount);
    let x = DOOR_GAP;
    doorWidths.forEach((w, i) => {
      const left = doorCount > count ? i % 2 === 0 : i < doorCount / 2;
      add("door", "door", [x, PLINTH + 2, depth - BOARD], [w, doorHeight, BOARD], { hinge: left ? "left" : "right" });
      x += w + DOOR_GAP;
    });
    hinges = doorCount * hingesPerDoor(doorHeight);
  }

  const cutList = toCutList(parts);
  // The section limits already rule this out; a wrong saw list is too costly to trust that.
  for (const item of cutList) {
    const { name, role, a, b, cutA, cutB } = item;
    if (role === "back" ? fitsRotated(cutA, cutB) : cutA <= USABLE_LENGTH && cutB <= USABLE_WIDTH) continue;
    errors.push({
      code: "part-too-big",
      field: "sections",
      message: text.partTooBig.message(t.engine.parts[name], formatMm(a), formatMm(b)),
      fix: text.partTooBig.fix,
    });
  }
  if (errors.length > 0) return rejected(spec, errors);

  const quantity = (name: PartName) => parts.filter((p) => p.name === name).length;
  const drawers = quantity("drawer-front");
  return {
    spec,
    ok: true,
    parts,
    cutList,
    hardwareItems: [],
    hardware: { hinges, slides: drawers, handles: drawers + quantity("door"), rails: quantity("rail") },
    edgeMm: bandingByRole(cutList),
    sectionWidths,
    errors,
    warnings,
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

function rejected(spec: WardrobeSpec, errors: Issue[]): BuildResult {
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

const hingesPerDoor = (height: number) => (height <= 900 ? 2 : height <= 1600 ? 3 : height <= 2000 ? 4 : 5);

const fitsRotated = (a: number, b: number) => Math.max(a, b) <= USABLE_LENGTH && Math.min(a, b) <= USABLE_WIDTH;

function grainAxis(role: PartRole, w: number, h: number, d: number): Axis {
  if (role === "front" || role === "door") return "y";
  const longest = Math.max(w, h, d);
  return w === longest ? "x" : h === longest ? "y" : "z";
}

/** Direction of the one visible edge of a body part. */
const VISIBLE_EDGE: Partial<Record<PartName, Axis>> = {
  side: "y",
  divider: "y",
  "drawer-liner": "y",
  "drawer-side": "z",
};

function edgesOf(part: Part): Edges {
  if (part.role === "front" || part.role === "door") return { a1: FRONT_EDGE, a2: FRONT_EDGE, b1: FRONT_EDGE, b2: FRONT_EDGE };
  if (part.role === "back") return { a1: 0, a2: 0, b1: 0, b2: 0 };
  const alongGrain = (VISIBLE_EDGE[part.name] ?? "x") === part.grain;
  return { a1: alongGrain ? BODY_EDGE : 0, a2: 0, b1: alongGrain ? 0 : BODY_EDGE, b2: 0 };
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
    const edges = edgesOf(part);
    const key = `${part.name}|${a}|${b}|${edges.a1}`;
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
