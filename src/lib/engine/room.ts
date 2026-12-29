import {
  LIMITS,
  SIDE_CLEARANCE_MM,
  roomInputSchema,
  sectionKindSchema,
  type Issue,
  type RoomInput,
  type WardrobeSpec,
} from "@/lib/contracts";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";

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

/** What the place leaves for the wardrobe, before the production limits. */
function available(room: RoomInput, mount: WardrobeSpec["mount"]) {
  const clearance = mount === "freestanding" ? 2 * SIDE_CLEARANCE_MM : 0;
  return {
    width: Math.min(...room.widths) - clearance,
    height: Math.min(...room.heights, room.ceiling),
    depth: room.depth,
    clearance,
  };
}

export function fitToRoom(room: RoomInput): WardrobeSpec {
  const mount = room?.mount === "wall-to-wall" ? "wall-to-wall" : "freestanding";
  const numbers = (values: unknown) => (Array.isArray(values) ? values.map(Number) : [NaN]);
  const max = available(
    {
      ...room,
      widths: numbers(room?.widths) as RoomInput["widths"],
      heights: numbers(room?.heights) as RoomInput["heights"],
      depth: Number(room?.depth),
      ceiling: Number(room?.ceiling),
    },
    mount,
  );
  const depth = clamp(max.depth, LIMITS.depth);
  const height = mount === "freestanding" ? Math.min(max.height, tiltHeight(Number(room?.ceiling), depth)) : max.height;
  const sections = (Array.isArray(room?.sections) ? room.sections : [])
    .filter((kind) => sectionKindSchema.safeParse(kind).success)
    .slice(0, LIMITS.sections.max);
  return {
    width: clamp(max.width, LIMITS.width),
    height: clamp(height, LIMITS.height),
    depth,
    sections: sections.length > 0 ? sections : ["shelves"],
    doors: room?.doors !== false,
    mount,
  };
}

export function checkFit(room: RoomInput, spec: WardrobeSpec): { errors: Issue[]; warnings: Issue[] } {
  const errors = roomIssues(room);
  if (errors.length > 0) return { errors, warnings: [] };
  if (!spec) return { errors: [{ code: "not-integer", ...text.invalidSpec }], warnings: [] };

  const max = available(room, spec.mount);
  for (const field of ["width", "height", "depth"] satisfies SizeField[]) {
    const smallest = LIMITS[field].min;
    if (max[field] < smallest) {
      const needed = formatMm(smallest + (field === "width" ? max.clearance : 0));
      errors.push({
        code: "exceeds-room",
        field,
        message: text.placeTooSmall.message(names[field], needed),
        fix: field === "width" && max.width + max.clearance >= smallest ? text.placeTooSmall.fixWidth : text.placeTooSmall.fix,
      });
    } else if (!(spec[field] <= max[field])) {
      const limit = formatMm(max[field]);
      errors.push({
        code: "exceeds-room",
        field,
        message:
          field === "width" && max.clearance > 0
            ? text.exceedsRoom.messageClearance(limit, formatMm(SIDE_CLEARANCE_MM))
            : text.exceedsRoom.message(names[field], limit),
        fix: text.exceedsRoom.fix(names[field], limit),
      });
    }
  }

  if (spec.mount === "freestanding" && !(spec.height ** 2 + spec.depth ** 2 < room.ceiling ** 2)) {
    const height = Math.min(tiltHeight(room.ceiling, spec.depth), LIMITS.height.max);
    errors.push({
      code: "cannot-tilt",
      field: "height",
      message: text.cannotTilt.message,
      fix: height >= LIMITS.height.min ? text.cannotTilt.fix(formatMm(height)) : text.cannotTilt.fixDepth,
    });
  }

  const warnings: Issue[] = spec.mount === "wall-to-wall" ? [{ code: "preliminary", ...text.preliminary }] : [];
  return { errors, warnings };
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
