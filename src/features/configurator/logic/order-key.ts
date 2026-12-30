import type { OrderDraft } from "@/lib/contracts";
import { fingerprint } from "@/lib/data/rules";

const mix = (base: string, hash: number) => ((parseInt(base, 16) ^ hash) >>> 0).toString(16).padStart(8, "0");

/**
 * One key for one content: the draft's own random id, changed by what is ordered.
 * A repeated tap, a reload or a second tab with the same order gives the same
 * key, any difference gives another one. Version digits of the UUID stay.
 */
export function orderKey(content: Omit<OrderDraft, "idempotencyKey">, draftId: string): string {
  const [, a = "0", b = "0"] = fingerprint({ ...content, idempotencyKey: draftId }).split("-");
  return mix(draftId.slice(0, 8), parseInt(a, 16)) + draftId.slice(8, 28) + mix(draftId.slice(28), parseInt(b, 16));
}
