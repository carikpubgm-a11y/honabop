import {
  DEFAULT_SHEET,
  MATERIALS,
  PRICE_STALE_DAYS,
  TIERS,
  materialIdSchema,
  type MaterialId,
  type PriceEntry,
  type PriceList,
  type Tier,
} from "@/lib/contracts";
import { formatMm, formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";

const text = t.maker.prices;

type Hardware = keyof PriceList["hardware"][Tier];
type Single = "rail" | "edgeBody" | "edgeFront" | "cutting" | "delivery" | "installation";
export type PricePath = `materials.${MaterialId}` | `hardware.${Tier}.${Hardware}` | Single;

export interface PriceField {
  path: PricePath;
  label: string;
  per: string;
  material?: MaterialId;
  /** Free delivery is fine, a free sheet is a typing mistake. */
  allowZero: boolean;
}

export interface PriceGroup {
  title: string;
  fields: PriceField[];
}

const sheetSize = `${formatNumber(DEFAULT_SHEET.length)} × ${formatMm(DEFAULT_SHEET.width)}`;

const single = (path: Single, per: string, allowZero = false): PriceField => ({ path, label: text.fields[path], per, allowZero });

export const PRICE_GROUPS: PriceGroup[] = [
  {
    title: text.groups.materials,
    fields: materialIdSchema.options.map((material) => ({
      path: `materials.${material}`,
      label: t.engine.materials[material],
      per: MATERIALS[material].unit === "sheet" ? text.per.sheet(sheetSize) : text.per.m2,
      material,
      allowZero: false,
    })),
  },
  ...TIERS.map((tier) => ({
    title: text.groups.hardware(t.maker.tiers[tier]),
    fields: (["hinge", "slidePair", "handle"] as const).map((item) => ({
      path: `hardware.${tier}.${item}` as const,
      label: text.fields[item],
      per: item === "slidePair" ? text.per.pair : text.per.piece,
      allowZero: false,
    })),
  })),
  {
    title: text.groups.other,
    fields: [
      single("rail", text.per.piece),
      single("edgeBody", text.per.m),
      single("edgeFront", text.per.m),
      single("cutting", text.per.sheet(sheetSize), true),
    ],
  },
  {
    title: text.groups.services,
    fields: [single("delivery", text.per.order, true), single("installation", text.per.order, true)],
  },
];

export const PRICE_PATHS = PRICE_GROUPS.flatMap((group) => group.fields.map((field) => field.path));

type Tree = { [key: string]: Tree } & PriceEntry;

export const getEntry = (list: PriceList, path: PricePath): PriceEntry =>
  path.split(".").reduce((node, key) => node[key]!, list as unknown as Tree);

export function setEntry(list: PriceList, path: PricePath, entry: PriceEntry): PriceList {
  const put = (node: Tree, [key, ...rest]: string[]): Tree =>
    key === undefined ? (entry as Tree) : ({ ...node, [key]: put(node[key]!, rest) } as Tree);
  return put(list as unknown as Tree, path.split(".")) as unknown as PriceList;
}

/** Whole soʻm, spaces allowed: "480 000". null: not a number we accept. */
export function parseWhole(value: string, max: number): number | null {
  const digits = value.replace(/[\s\u00A0]/g, "");
  return /^\d{1,10}$/.test(digits) && Number(digits) <= max ? Number(digits) : null;
}

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** Days since the last check, or null while it is still fresh or was never checked. */
export function staleDays({ updatedAt }: PriceEntry, today: string): number | null {
  const days = updatedAt ? daysBetween(updatedAt, today) : 0;
  return days > PRICE_STALE_DAYS ? days : null;
}

export interface PriceDraft {
  amounts: Partial<Record<PricePath, string>>;
  suppliers: Partial<Record<PricePath, string>>;
  /** "The price has not changed": gets today's date without a new amount. */
  checked: PricePath[];
  laborPercent?: string;
}

export const EMPTY_DRAFT: PriceDraft = { amounts: {}, suppliers: {}, checked: [] };

const MAX_AMOUNT = 1_000_000_000;

/** Only a new amount or an explicit check moves the date, a new supplier does not. */
export function applyDraft(list: PriceList, draft: PriceDraft, today: string) {
  const errors: Partial<Record<PricePath | "laborPercent", string>> = {};
  let next = list;
  for (const { path, allowZero } of PRICE_GROUPS.flatMap((group) => group.fields)) {
    const entry = getEntry(list, path);
    const typed = draft.amounts[path];
    const amount = typed === undefined ? entry.amount : parseWhole(typed, MAX_AMOUNT);
    if (amount === null) errors[path] = text.badAmount;
    else if (amount === 0 && !allowZero) errors[path] = text.zeroAmount;
    else {
      const checked = amount !== entry.amount || draft.checked.includes(path);
      const supplier = draft.suppliers[path]?.trim() ?? entry.supplier;
      if (checked || supplier !== entry.supplier)
        next = setEntry(next, path, { amount, supplier, updatedAt: checked ? today : entry.updatedAt });
    }
  }
  if (draft.laborPercent !== undefined) {
    const laborPercent = parseWhole(draft.laborPercent, 300);
    if (laborPercent === null) errors.laborPercent = text.badPercent;
    else next = { ...next, laborPercent };
  }
  return { list: next, errors };
}

/** Confirming also says that the prices nobody has touched yet are right today. */
export function confirmPrices(list: PriceList, today: string): PriceList {
  const dated = PRICE_PATHS.reduce((result, path) => {
    const entry = getEntry(result, path);
    return entry.updatedAt ? result : setEntry(result, path, { ...entry, updatedAt: today });
  }, list);
  return { ...dated, confirmed: true };
}
