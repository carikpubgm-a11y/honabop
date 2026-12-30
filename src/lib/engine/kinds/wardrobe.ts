import {
  DEFAULT_HARDWARE_RULES,
  LIMITS,
  MAX_SECTION_MM,
  isWardrobe,
  wardrobeSpecSchema,
  type BuildResult,
  type FurnitureBuild,
  type HardwareRules,
  type Interior,
  type Issue,
  type WardrobeSpec,
} from "@/lib/contracts";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";
import { carcass, coverHeight, fillSection, maxDrawers } from "../carcass";
import { BOARD, DOOR_GAP, DOOR_OFFSET, MAX_DOOR_WIDTH, MAX_SHELF_SPAN, MIN_SECTION, PLINTH, Plan, rejected, split } from "../panels";

const text = t.engine.issues;
/** Clear height left around a shelf that was moved by hand. */
export const MIN_SHELF_GAP = 100;
/** Clear height under which nothing can be hung. */
const MIN_RAIL_GAP = 400;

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
    } else if (field === "interior") {
      issues.set(field, { code: "interior", field, ...text.interiorInvalid });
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

/** What was moved by hand and cannot be made. Nothing is corrected silently. */
function interiorIssues({ sections, doors, height }: WardrobeSpec, own: Interior, inner: number, even: number[]): Issue[] {
  const issues: Issue[] = [];
  const no = (reason: { message: string; fix: string }, section?: number) =>
    issues.push({ code: "interior", field: "interior", ...(section !== undefined && { section }), ...reason });
  for (const list of [own.widths, own.shelves, own.drawers])
    if (list && list.length !== sections.length) return [{ code: "interior", field: "interior", ...text.interiorInvalid }];

  const widths = own.widths ?? even;
  const sum = widths.reduce((s, w) => s + w, 0);
  widths.forEach((w, i) => {
    const min = sections[i] === "drawers" && doors ? MIN_SECTION + 2 * BOARD : MIN_SECTION;
    if (own.widths && (w < min || w > MAX_SECTION_MM)) no(text.sectionWidth(i + 1, formatMm(min), formatMm(MAX_SECTION_MM)), i);
  });
  if (own.widths && issues.length === 0 && sum !== inner) no(text.widthsSum(formatMm(sum), formatMm(inner)));

  const innerHeight = height - 2 * BOARD - PLINTH;
  sections.forEach((kind, i) => {
    const drawers = own.drawers?.[i];
    const most = maxDrawers(innerHeight);
    if (kind === "drawers" && drawers != null && drawers > most) return void no(text.tooManyDrawers(i + 1, most), i);
    const shelves = own.shelves?.[i];
    if (!shelves) return;
    let floor = kind === "drawers" ? coverHeight(drawers ?? Math.min(4, most)) + BOARD : 0;
    const gaps: number[] = [];
    for (const y of [...shelves, innerHeight]) {
      gaps.push(y - floor);
      floor = y + BOARD;
    }
    if (shelves.length > 0 && gaps.some((gap) => gap < MIN_SHELF_GAP)) no(text.shelfGap(i + 1, formatMm(MIN_SHELF_GAP)), i);
    else if (kind === "rail" && Math.max(...gaps) < MIN_RAIL_GAP) no(text.railGap(i + 1, formatMm(MIN_RAIL_GAP)), i);
  });
  return issues;
}

export function buildWardrobe(spec: WardrobeSpec, rules: HardwareRules = DEFAULT_HARDWARE_RULES): BuildResult {
  const invalid = specIssues(spec);
  if (invalid.length > 0) return rejected(spec, invalid);

  const { width, height, depth, sections, doors, interior } = spec;
  const count = sections.length;
  const inner = width - (count + 1) * BOARD;
  if (inner < count * MIN_SECTION) {
    const maxSections = Math.floor((width - BOARD) / (MIN_SECTION + BOARD));
    const minWidth = count * MIN_SECTION + (count + 1) * BOARD;
    return rejected(spec, [
      {
        code: "section-too-narrow",
        field: "sections",
        message: text.sectionTooNarrow.message(formatMm(Math.floor(inner / count)), formatMm(MIN_SECTION)),
        fix: text.sectionTooNarrow.fix(maxSections, formatMm(minWidth)),
      },
    ]);
  }
  if (inner > count * MAX_SECTION_MM) {
    const minSections = Math.ceil((width - BOARD) / (MAX_SECTION_MM + BOARD));
    return rejected(spec, [
      {
        code: "section-too-wide",
        field: "sections",
        message: text.sectionTooWide.message(formatMm(Math.ceil(inner / count)), formatMm(MAX_SECTION_MM)),
        fix: text.sectionTooWide.fix(minSections, formatMm(width)),
      },
    ]);
  }

  const even = split(inner, count);
  if (interior) {
    const issues = interiorIssues(spec, interior, inner, even);
    if (issues.length > 0) return rejected(spec, issues);
  }
  const widths = interior?.widths ?? even;

  const plan = new Plan();
  const bodyFront = depth - (doors ? BOARD + DOOR_OFFSET : 0);
  const body = carcass(plan, { x: 0, width, widths, y: 0, height, bodyFront, base: "plinth" });
  body.cells.forEach((cell, section) =>
    fillSection(plan, body, cell, sections[section]!, section, {
      depth,
      doors,
      shelves: interior?.shelves?.[section],
      drawers: interior?.drawers?.[section],
      tooNarrow: (needed) =>
        text.drawerTooNarrow.fix(
          Math.floor((width - BOARD) / (needed + BOARD)),
          formatMm(count * needed + (count + 1) * BOARD),
        ),
    }),
  );
  plan.fix({ kind: "brackets", board: body.top! });

  const widest = Math.max(...widths);
  if (widest > MAX_SHELF_SPAN && sections.some((kind) => kind !== "rail")) {
    plan.warnings.push({
      code: "shelf-span",
      field: "sections",
      message: text.shelfSpan.message(formatMm(widest), formatMm(MAX_SHELF_SPAN)),
      fix: text.shelfSpan.fix,
    });
  }

  if (doors && plan.errors.length === 0) {
    const uneven = widths.some((w, i) => w !== even[i]);
    const rows = uneven ? doorsBySection(width, widths) : evenDoors(width, count);
    for (const { x, w, hinge, section } of rows) {
      const door = plan.add("door", "door", [x, PLINTH + 2, depth - BOARD], [w, height - PLINTH - 4, BOARD], { hinge });
      plan.fix({ kind: "hinges", door, panel: body.cells[section]!.panels[hinge === "left" ? 0 : 1] }, { kind: "handle", front: door });
    }
  }
  return plan.finish(spec, widths, rules);
}

interface DoorPlace {
  x: number;
  w: number;
  hinge: "left" | "right";
  section: number;
}

/** Doors of equal width over the whole front. */
function evenDoors(width: number, count: number): DoorPlace[] {
  const doorCount = count * (width / count > MAX_DOOR_WIDTH ? 2 : 1);
  let x = DOOR_GAP;
  return split(width - (doorCount + 1) * DOOR_GAP, doorCount).map((w, i) => {
    const left = doorCount > count ? i % 2 === 0 : i < doorCount / 2;
    const place: DoorPlace = { x, w, hinge: left ? "left" : "right", section: doorCount > count ? i >> 1 : i };
    x += w + DOOR_GAP;
    return place;
  });
}

/** Sections moved by hand: every door ends in the middle of a divider, a wide section gets two. */
export function doorsBySection(width: number, widths: number[], from = 0): DoorPlace[] {
  let start = from + DOOR_GAP;
  let x = from + BOARD;
  return widths.flatMap((inside, section) => {
    const last = section === widths.length - 1;
    x += inside + BOARD;
    const end = last ? from + width - DOOR_GAP : x - BOARD / 2 - 2;
    const pair = end - start > MAX_DOOR_WIDTH;
    const sizes = pair ? split(end - start - DOOR_GAP, 2) : [end - start];
    let at = start;
    start = end + DOOR_GAP;
    return sizes.map((w, i): DoorPlace => {
      const left = pair ? i === 0 : section < widths.length / 2;
      const place: DoorPlace = { x: at, w, hinge: left ? "left" : "right", section };
      at += w + DOOR_GAP;
      return place;
    });
  });
}

/**
 * Widths, shelves and drawers of a wardrobe as they are now, written out as if
 * set by hand. Building with them gives the same wardrobe: the starting point
 * for moving a single board.
 */
export function interiorOf(build: FurnitureBuild): Required<Interior> | null {
  const { ok, spec, parts, sectionWidths } = build;
  if (!ok || !isWardrobe(spec)) return null;
  const floorY = PLINTH + BOARD;
  const own = (name: string, section: number) => parts.filter((p) => p.name === name && p.section === section);
  return {
    widths: [...sectionWidths],
    shelves: spec.sections.map((kind, i) => {
      const heights = own("shelf", i).map((p) => p.y - floorY).sort((a, b) => a - b);
      // The lowest board in a drawer section covers the drawers and does not move.
      return kind === "drawers" ? heights.slice(1) : heights;
    }),
    drawers: spec.sections.map((kind, i) => (kind === "drawers" ? own("drawer-front", i).length : null)),
  };
}
