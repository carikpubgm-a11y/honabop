import { z } from "zod";
import { IMAGE_LIMITS, imageRefSchema, mountSchema, sectionKindSchema, tierSelectionSchema, type ImageRef } from "@/lib/contracts";
import { newId } from "@/lib/data/random";

const typed = z.string().max(40).catch("");
const three = z.tuple([typed, typed, typed]).catch(["", "", ""]);

/**
 * Everything the customer has typed, as typed. Each field falls back on its
 * own, so one damaged value does not throw away the rest.
 */
export const draftSchema = z.object({
  step: z.number().int().min(0).max(4).catch(0),
  mount: mountSchema.catch("freestanding"),
  widths: three,
  heights: three,
  depth: z.string().max(40).catch("600"),
  ceiling: typed,
  /** Readings that looked like a slip and were confirmed, as "1840,800,1840". */
  kept: z.object({ widths: typed, heights: typed }).catch({ widths: "", heights: "" }),
  /** null: not touched yet, chosen from the width. */
  sections: z.array(sectionKindSchema).min(1).max(6).nullable().catch(null),
  selection: tierSelectionSchema.catch({ tier: "economy", variant: 2 }),
  wish: z.string().max(1000).catch(""),
  confirmed: z.boolean().catch(false),
  name: z.string().max(80).catch(""),
  phone: z.string().max(40).catch(""),
  address: z.string().max(300).catch(""),
  floor: z.string().max(4).catch(""),
  hasLift: z.boolean().nullable().catch(null),
  day: z.string().max(10).catch(""),
  /** null: decide from the device. */
  lite: z.boolean().nullable().catch(null),
  /** Every order key is made from it, see order-key.ts. */
  id: z.uuid().catch(() => newId()),
});
export type Draft = z.infer<typeof draftSchema>;

const lastOrderSchema = z.object({ token: z.string().min(1).max(200), number: z.string().max(40) });
export type LastOrder = z.infer<typeof lastOrderSchema>;

export function parseDraft(raw: string | null): Draft {
  return draftSchema.parse(asObject(raw));
}

export function parsePhotos(raw: string | null): ImageRef[] {
  const list = parseJson(raw);
  if (!Array.isArray(list)) return [];
  return list
    .map((item) => imageRefSchema.safeParse(item))
    .flatMap((r) => (r.success ? [r.data] : []))
    .slice(0, IMAGE_LIMITS.maxCount);
}

export function parseLastOrder(raw: string | null): LastOrder | null {
  return lastOrderSchema.safeParse(parseJson(raw)).data ?? null;
}

function parseJson(raw: string | null): unknown {
  if (raw === null) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function asObject(raw: string | null): object {
  const value = parseJson(raw);
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value : {};
}

type StoreName = "draft" | "photos" | "last-order";
const keyOf = (name: StoreName, slug: string) => `xonabop.${name}.v1.${slug}`;

/** Storage may be missing, blocked or full: reading then gives null, writing false. */
export function readStore(name: StoreName, slug: string): string | null {
  try {
    return window.localStorage.getItem(keyOf(name, slug));
  } catch {
    return null;
  }
}

export function writeStore(name: StoreName, slug: string, value: unknown): boolean {
  try {
    if (value === null) window.localStorage.removeItem(keyOf(name, slug));
    else window.localStorage.setItem(keyOf(name, slug), JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
