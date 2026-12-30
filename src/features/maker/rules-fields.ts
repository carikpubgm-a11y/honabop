import { DEFAULT_HARDWARE_RULES, hardwareRulesSchema, type HardwareRules } from "@/lib/contracts";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";

/* The rules as a form: where every number lives and what it may be. The limits come from the contract itself. */

const words = t.maker.rules;
type Section = Exclude<keyof HardwareRules, "confirmed">;

export interface RuleField {
  /** "nails.stepMm", "hinges.byHeight.0.count" */
  path: string;
  label: string;
  unit: string;
  step: number;
  min: number;
  max: number;
}

function field(section: Section, key: string, label: string, unit: keyof typeof words.units): RuleField {
  const shape = (hardwareRulesSchema.shape[section] as unknown as { shape: Record<string, { minValue: number; maxValue: number }> }).shape[key]!;
  return { path: `${section}.${key}`, label, unit: words.units[unit], step: unit === "mm" ? 10 : 1, min: shape.minValue, max: shape.maxValue };
}

const f = words.fields;
export const RULE_GROUPS: { key: keyof typeof words.groups; fields: RuleField[] }[] = [
  {
    key: "carcass",
    fields: [
      field("carcassJoint", "endMm", f.endMm, "mm"),
      field("carcassJoint", "maxStepMm", f.maxStepMm, "mm"),
      field("carcassJoint", "min", f.min, "piece"),
      field("dowels", "perJoint", f.perJoint, "piece"),
      field("dowels", "minJointMm", f.minJointMm, "mm"),
    ],
  },
  { key: "shelves", fields: [field("shelfPins", "perShelf", f.perShelf, "piece"), field("shelfPins", "extraFromMm", f.extraFromMm, "mm")] },
  {
    key: "doors",
    fields: [field("hinges", "heavyKg", f.heavyKg, "kg"), field("hinges", "endMm", f.hingeEnd, "mm"), field("hinges", "screwsPerHinge", f.screwsPerHinge, "piece")],
  },
  { key: "drawers", fields: [field("slides", "screwsPerPair", f.screwsPerPair, "piece"), field("handles", "screwsPerHandle", f.screwsPerHandle, "piece"), field("boardScrews", "perJoint", f.boardScrews, "piece")] },
  { key: "rail", fields: [field("hangingRail", "holdersPerRail", f.holdersPerRail, "piece"), field("hangingRail", "screwsPerHolder", f.screwsPerHolder, "piece")] },
  { key: "back", fields: [field("nails", "stepMm", f.stepMm, "mm"), field("nails", "endMm", f.nailEnd, "mm")] },
  {
    key: "stand",
    fields: [
      field("legs", "maxStepMm", f.legStep, "mm"),
      field("legs", "screwsPerLeg", f.screwsPerLeg, "piece"),
      field("wallBrackets", "fromHeightMm", f.fromHeightMm, "mm"),
      field("wallBrackets", "maxStepMm", f.bracketStep, "mm"),
      field("wallBrackets", "min", f.bracketMin, "piece"),
      field("wallBrackets", "screwsPerBracket", f.screwsPerBracket, "piece"),
    ],
  },
  { key: "units", fields: [field("unitBolts", "perJoint", f.unitBolts, "piece"), field("worktopScrews", "perStretcher", f.perStretcher, "piece")] },
];

const HINGE_TOP = { min: 300, max: 3000 };
const HINGE_COUNT = { min: 2, max: 8 };
/** The table of hinges by door height. The last row always reaches the tallest door. */
export const hingeFields = ({ hinges }: HardwareRules): { top: RuleField; count: RuleField }[] =>
  hinges.byHeight.map((_, i) => ({
    top: { path: `hinges.byHeight.${i}.upToMm`, label: f.upTo(i + 1), unit: words.units.mm, step: 50, ...HINGE_TOP },
    count: { path: `hinges.byHeight.${i}.count`, label: f.count(i + 1), unit: words.units.piece, step: 1, ...HINGE_COUNT },
  }));

type Tree = { [key: string]: Tree | number };
export const readRule = (rules: HardwareRules, path: string) => path.split(".").reduce<unknown>((at, key) => (at as Tree)[key], rules) as number;

export function writeRule(rules: HardwareRules, path: string, value: number): HardwareRules {
  const next = structuredClone(rules);
  const keys = path.split(".");
  const last = keys.pop()!;
  const parent = keys.reduce<unknown>((at, key) => (at as Tree)[key], next) as Tree;
  parent[last] = value;
  return next;
}

/** What is wrong with a typed value, in words, or null. */
export function ruleError({ min, max }: Pick<RuleField, "min" | "max">, typed: string): string | null {
  const value = /^\d+$/.test(typed.trim()) ? Number(typed) : NaN;
  return value >= min && value <= max ? null : words.badNumber(formatNumber(min), formatNumber(max));
}

/** Limits of single numbers are not enough: heights must rise. */
export function rulesError(rules: HardwareRules): string | null {
  const tops = rules.hinges.byHeight.map(({ upToMm }) => upToMm);
  if (tops.some((top, i) => i > 0 && top <= tops[i - 1]!)) return words.badOrder;
  return hardwareRulesSchema.safeParse(rules).success ? null : words.unsaved;
}

export const startRules = (): HardwareRules => structuredClone(DEFAULT_HARDWARE_RULES);
