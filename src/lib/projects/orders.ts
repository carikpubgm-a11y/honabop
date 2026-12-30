import { z } from "zod";
import { readJson, writeJson } from "./storage";

/**
 * Links of the customer's own orders. The constructor remembers only the last
 * order at each maker, so every token that is seen is also kept here.
 */
const entrySchema = z.object({ token: z.string().min(1).max(200), number: z.string().max(40) });
export type OrderLink = z.infer<typeof entrySchema>;

export const ORDERS_KEY = "xonabop.last-order.all.v1";
const LAST_PREFIX = "xonabop.last-order.v1.";
const MAX_LINKS = 50;

const own = (): OrderLink[] => {
  const raw = readJson(ORDERS_KEY);
  return Array.isArray(raw) ? raw.flatMap((item) => entrySchema.safeParse(item).data ?? []) : [];
};

/** Newest first. */
export function rememberOrder(link: OrderLink): boolean {
  return writeJson(ORDERS_KEY, [entrySchema.parse(link), ...own().filter(({ token }) => token !== link.token)].slice(0, MAX_LINKS));
}
export const forgetOrder = (token: string) => writeJson(ORDERS_KEY, own().filter((link) => link.token !== token));

export function orderLinks(): OrderLink[] {
  const all = [...own()];
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i) ?? "";
      const link = key.startsWith(LAST_PREFIX) ? entrySchema.safeParse(readJson(key)).data : undefined;
      if (link && !all.some(({ token }) => token === link.token)) all.push(link);
    }
  } catch {
    // Nothing can be read, so there is nothing to add.
  }
  return all;
}

/** The secret part of a pasted link, or null. Accepts the bare token too. */
export function tokenFrom(text: string): string | null {
  const token = text.trim().match(/(?:^|\/b\/)([A-Za-z0-9_-]{16,200})(?:[/?#].*)?$/)?.[1];
  return token ?? null;
}
