import {
  LIMITS,
  SIDE_CLEARANCE_MM,
  WALL_FIT_GAP_MM,
  roomInputSchema,
  sectionKindSchema,
  type Issue,
  type RoomInput,
  KIND_LIMITS,
  kindOf,
  type FurnitureKind,
  type FurnitureSpec,
  type WardrobeSpec,
} from "@/lib/contracts";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";
import { HUTCH } from "./kinds/desk";

const text = t.engine.issues;
const names = t.engine.sizeNames;
type SizeField = "width" | "height" | "depth";

const clamp = (value: number, { min, max }: { min: number; max: number }) =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, Math.floor(value))) : min;

/** Tallest wardrobe of this depth whose diagonal stays strictly below the ceiling. */
function tiltHeight(ceiling: number, depth: number): number {
  const room = ceiling ** 2 - depth ** 2;
  if (!(room > 0 && Number.isFinite(room))) return 0;
  let height = Math.floor(Math.sqrt(room));
  while (height ** 2 >= room) height--;
  return height;
}

/** Put together on the floor and then raised. The others are put together standing, or hang in parts. */
const ASSEMBLED_LYING = new Set<FurnitureKind>(["wardrobe", "walk-in", "chest", "bookcase"]);

/** What the place leaves for the wardrobe, before the production limits. */
function available(room: RoomInput, { mount, depth }: Pick<WardrobeSpec, "mount" | "depth">, kind: FurnitureKind = "wardrobe", over = 0) {
  const freestanding = mount === "freestanding";
  const clearance = freestanding ? 2 * SIDE_CLEARANCE_MM : 0;
  const place = Math.min(...room.heights);
  const tilt = freestanding && ASSEMBLED_LYING.has(kind) ? tiltHeight(room.ceiling, depth) : Infinity;
  const height = Math.min(place, room.ceiling, tilt);
  // `over`: what stands on the furniture and is not part of its height.
  return {
    width: Math.min(...room.widths) - clearance,
    height: height - over,
    depth: room.depth,
    clearance,
    heightLimitedBy: height === place ? "place" : height === tilt ? "tilt" : "ceiling",
  } as const;
}

export function fitToRoom(room: RoomInput): WardrobeSpec {
  const mount = room?.mount === "wall-to-wall" ? "wall-to-wall" : "freestanding";
  const numbers = (values: unknown) => (Array.isArray(values) ? values.map(Number) : [NaN]);
  const depth = clamp(Number(room?.depth), LIMITS.depth);
  const max = available(
    {
      ...room,
      widths: numbers(room?.widths) as RoomInput["widths"],
      heights: numbers(room?.heights) as RoomInput["heights"],
      ceiling: Number(room?.ceiling),
    },
    { mount, depth },
  );
  const sections = (Array.isArray(room?.sections) ? room.sections : [])
    .filter((kind) => sectionKindSchema.safeParse(kind).success)
    .slice(0, LIMITS.sections.max);
  return {
    width: clamp(max.width - (mount === "wall-to-wall" ? WALL_FIT_GAP_MM : 0), LIMITS.width),
    height: clamp(max.height, LIMITS.height),
    depth,
    sections: sections.length > 0 ? sections : ["shelves"],
    doors: room?.doors !== false,
    mount,
  };
}

export function checkFit(room: RoomInput, spec: FurnitureSpec): { errors: Issue[]; warnings: Issue[] } {
  const errors = roomIssues(room);
  if (errors.length > 0) return { errors, warnings: [] };
  if (!spec) return { errors: [{ code: "not-integer", ...text.invalidSpec }], warnings: [] };

  const kind = kindOf(spec);
  const max = available(room, spec, kind, spec.kind === "desk" && spec.hutch ? HUTCH.height : 0);
  const limits = kind === "wardrobe" ? LIMITS : KIND_LIMITS[kind];
  for (const field of ["width", "height", "depth"] satisfies SizeField[]) {
    if (spec[field] <= max[field] && max[field] >= limits[field].min) continue;
    errors.push(
      field === "height" && max.heightLimitedBy === "tilt"
        ? tiltIssue(max.height, limits.height.min)
        : max[field] < limits[field].min
          ? tooSmallIssue(field, max, limits[field].min)
          : tooBigIssue(field, max),
    );
  }

  const warnings: Issue[] = [];
  if (spec.mount === "wall-to-wall") {
    if (spec.width <= max.width && spec.width > max.width - WALL_FIT_GAP_MM) {
      warnings.push({
        code: "exceeds-room",
        field: "width",
        message: text.wallGap.message(formatMm(WALL_FIT_GAP_MM)),
        fix:
          max.width - WALL_FIT_GAP_MM >= limits.width.min
            ? text.exceedsRoom.fix(names.width, formatMm(max.width - WALL_FIT_GAP_MM))
            : text.placeTooSmall.fix,
      });
    }
    warnings.push({ code: "preliminary", ...text.preliminary });
  }
  return { errors, warnings };
}

function tiltIssue(height: number, least: number): Issue {
  return {
    code: "cannot-tilt",
    field: "height",
    message: text.cannotTilt.message,
    fix: height >= least ? text.cannotTilt.fix(formatMm(height)) : text.cannotTilt.fixDepth,
  };
}

function tooSmallIssue(size: SizeField, max: ReturnType<typeof available>, smallest: number): Issue {
  const field = size === "height" && max.heightLimitedBy === "ceiling" ? "ceiling" : size;
  const needed = smallest + (size === "width" ? max.clearance : 0);
  return {
    code: "exceeds-room",
    field,
    message: text.placeTooSmall.message(names[field], formatMm(needed)),
    fix: size === "width" && max.width + max.clearance >= smallest ? text.placeTooSmall.fixWidth : text.placeTooSmall.fix,
  };
}

function tooBigIssue(field: SizeField, max: ReturnType<typeof available>): Issue {
  const limit = formatMm(max[field]);
  return {
    code: "exceeds-room",
    field,
    message:
      field === "height" && max.heightLimitedBy === "ceiling"
        ? text.exceedsRoom.messageCeiling(limit)
        : field === "width" && max.clearance > 0
          ? text.exceedsRoom.messageClearance(limit, formatMm(SIDE_CLEARANCE_MM))
          : text.exceedsRoom.message(names[field], limit),
    fix: text.exceedsRoom.fix(names[field], limit),
  };
}

const MEASURED = { min: 100, max: 10_000 };

function roomIssues(room: unknown): Issue[] {
  const parsed = roomInputSchema.safeParse(room);
  if (parsed.success) return [];
  const issues = new Map<string, Issue>();
  for (const { path, code } of parsed.error.issues) {
    const key = String(path[0]);
    if (issues.has(key)) continue;
    const field = key === "widths" ? "width" : key === "heights" ? "height" : key === "depth" || key === "ceiling" ? key : null;
    if (field === null) {
      const { min, max } = LIMITS.sections;
      issues.set(
        key,
        key === "sections"
          ? {
              code: "sections-range",
              field: key,
              message: text.sectionsRange.message(min, max),
              fix: text.sectionsRange.fix,
            }
          : { code: "not-integer", ...text.invalidSpec },
      );
    } else if (code === "too_small" || code === "too_big") {
      const [min, max] = [formatMm(MEASURED.min), formatMm(MEASURED.max)];
      issues.set(key, {
        code: field === "ceiling" ? "height-range" : `${field}-range`,
        field,
        message: text.range.message(names[field], min, max),
        fix: text.range.fix(min, max),
      });
    } else {
      issues.set(key, { code: "not-integer", field, message: text.notInteger.message(names[field]), fix: text.notInteger.fix });
    }
  }
  return [...issues.values()];
}
