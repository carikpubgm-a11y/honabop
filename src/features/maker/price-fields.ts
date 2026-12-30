import {
  DEFAULT_SHEET,
  MATERIALS,
  PRICE_STALE_DAYS,
  TIERS,
  materialIdSchema,
  type Maker,
  type MaterialId,
  type PriceEntry,
  type PriceList,
  type Tier,
  type WardrobeSpec,
} from "@/lib/contracts";
import { formatMm, formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";

/** The wardrobe that the price page and the fastener page count with. */
export const SAMPLE_SPEC: WardrobeSpec = {
  width: 1800, height: 2300, depth: 600, sections: ["shelves", "rail", "drawers"], doors: true, mount: "freestanding",
};

const text = t.maker.prices;

type Hardware = keyof PriceList["hardware"][Tier];
type Fitting = keyof PriceList["fittings"];
type Single = "rail" | "edgeBody" | "edgeFront" | "cutting" | "delivery" | "installation";
export type PricePath = `materials.${MaterialId}` | `hardware.${Tier}.${Hardware}` | `fittings.${Fitting}` | Single;

export interface PriceField {
  path: PricePath;
  label: string;
  per: string;
  material?: MaterialId;
  /** Free delivery is fine, a free sheet is a typing mistake. */
  allowZero: boolean;
}

export interface PriceGroup {
  /** Said once beside the heading instead of in every row. */
  note?: string;
  title: string;
  fields: PriceField[];
}

const sheetSize = `${formatNumber(DEFAULT_SHEET.length)} × ${formatMm(DEFAULT_SHEET.width)}`;

const single = (path: Single, per: string, allowZero = false): PriceField => ({ path, label: text.fields[path], per, allowZero });

export const PRICE_GROUPS: PriceGroup[] = [
  {
    title: text.groups.materials,
    note: text.sheetSize(sheetSize),
    fields: materialIdSchema.options.map((material) => ({
      path: `materials.${material}`,
      label: t.engine.materials[material],
      per: MATERIALS[material].unit === "sheet" ? text.per.sheet : text.per.m2,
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
      { path: "fittings.leg", label: text.fields.leg, per: text.per.piece, allowZero: false },
      { path: "fittings.wallBracket", label: text.fields.wallBracket, per: text.per.piece, allowZero: false },
      single("edgeBody", text.per.m),
      single("edgeFront", text.per.m),
      single("cutting", text.per.sheet, true),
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

/** Spaces allowed: "480 000". null: not a whole number. */
export function parseWhole(value: string): number | null {
  const digits = value.replace(/[\s\u00A0]/g, "");
  return /^\d+$/.test(digits) ? Number(digits) : null;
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
  queueDays?: string;
}

export const EMPTY_DRAFT: PriceDraft = { amounts: {}, suppliers: {}, checked: [] };

const MAX_AMOUNT = 1_000_000_000;
const MAX_PERCENT = 300;
const MAX_QUEUE_DAYS = 120;

export type PriceErrors = Partial<Record<PricePath | "laborPercent" | "queueDays", string>>;

function amountError(amount: number | null, allowZero: boolean): string | null {
  if (amount === null) return text.badAmount;
  if (amount > MAX_AMOUNT) return text.hugeAmount;
  return amount === 0 && !allowZero ? text.zeroAmount : null;
}

/**
 * The saved prices with every valid change applied; a bad value gets an error
 * and leaves the saved one in place. Only a new amount or an explicit check
 * moves the date, a new supplier does not.
 */
export function applyDraft(saved: Pick<Maker, "priceList" | "queueDays">, draft: PriceDraft, today: string) {
  const errors: PriceErrors = {};
  let { priceList, queueDays } = saved;
  for (const { path, allowZero } of PRICE_GROUPS.flatMap((group) => group.fields)) {
    const entry = getEntry(saved.priceList, path);
    const typed = draft.amounts[path];
    const parsed = typed === undefined ? entry.amount : parseWhole(typed);
    const error = amountError(parsed, allowZero);
    if (error) errors[path] = error;
    const amount = error || parsed === null ? entry.amount : parsed;
    const checked = amount !== entry.amount || draft.checked.includes(path);
    const supplier = draft.suppliers[path]?.trim() ?? entry.supplier;
    if (checked || supplier !== entry.supplier)
      priceList = setEntry(priceList, path, { amount, supplier, updatedAt: checked ? today : entry.updatedAt });
  }
  if (draft.laborPercent !== undefined) {
    const laborPercent = parseWhole(draft.laborPercent);
    if (laborPercent === null || laborPercent > MAX_PERCENT) errors.laborPercent = text.badPercent;
    else if (laborPercent !== priceList.laborPercent) priceList = { ...priceList, laborPercent };
  }
  if (draft.queueDays !== undefined) {
    const days = parseWhole(draft.queueDays);
    if (days === null || days > MAX_QUEUE_DAYS) errors.queueDays = text.badDays;
    else queueDays = days;
  }
  return { priceList, queueDays, errors };
}

/** What is still to be saved: values with an error, and anything typed after `sent` left. */
export function withoutSaved(now: PriceDraft, sent: PriceDraft, errors: PriceErrors): PriceDraft {
  const keep = <V,>(current: Partial<Record<PricePath, V>>, old: Partial<Record<PricePath, V>>, bad: PriceErrors) =>
    Object.fromEntries(
      Object.entries(current).filter(([path, value]) => value !== old[path as PricePath] || bad[path as PricePath]),
    ) as Partial<Record<PricePath, V>>;
  const pending = (key: "laborPercent" | "queueDays") => (now[key] !== sent[key] || errors[key] ? now[key] : undefined);
  return {
    amounts: keep(now.amounts, sent.amounts, errors),
    suppliers: keep(now.suppliers, sent.suppliers, {}),
    checked: now.checked.filter((path) => !sent.checked.includes(path)),
    laborPercent: pending("laborPercent"),
    queueDays: pending("queueDays"),
  };
}

export const isEmptyDraft = (draft: PriceDraft) =>
  !Object.keys(draft.amounts).length &&
  !Object.keys(draft.suppliers).length &&
  !draft.checked.length &&
  draft.laborPercent === undefined &&
  draft.queueDays === undefined;

/** Confirming also says that the prices nobody has touched yet are right today. */
export function confirmPrices(list: PriceList, today: string): PriceList {
  const dated = PRICE_PATHS.reduce((result, path) => {
    const entry = getEntry(result, path);
    return entry.updatedAt ? result : setEntry(result, path, { ...entry, updatedAt: today });
  }, list);
  return { ...dated, confirmed: true };
}
