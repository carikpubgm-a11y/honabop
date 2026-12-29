import type { Maker, Order, OrderDraft, OrderStatus, PublicMaker, PublicOrder } from "./order";
import type { RoomInput, WardrobeSpec } from "./wardrobe";

export type DataMode = "demo" | "supabase";

/** Thrown by repositories. `message` is Uzbek and can be shown as is. */
export class DataError extends Error {
  constructor(
    public readonly code: "not-found" | "invalid" | "unauthorized" | "rate-limited" | "storage-full" | "network",
    message: string,
  ) {
    super(message);
    this.name = "DataError";
  }
}

/**
 * The only way UI code touches data. Get it with `getRepository()` from
 * `@/lib/data`. Works in the browser in both modes.
 */
export interface Repository {
  readonly mode: DataMode;

  /* Customer side */
  getPublicMaker(slug: string): Promise<PublicMaker | null>;
  /** Validates the draft, rebuilds and re-prices it, then saves. */
  createOrder(draft: OrderDraft): Promise<PublicOrder>;
  getOrderByToken(token: string): Promise<PublicOrder | null>;

  /* Maker side: only ever the signed-in maker's own data */
  getCurrentMaker(): Promise<Maker | null>;
  saveMaker(patch: Partial<Omit<Maker, "id">>): Promise<Maker>;
  listOrders(): Promise<Order[]>;
  getOrder(id: string): Promise<Order | null>;
  setOrderStatus(id: string, status: OrderStatus): Promise<Order>;
  /** After measuring on site: final room and spec, unlocks the cutting plan. */
  saveSiteMeasurement(id: string, room: RoomInput, spec: WardrobeSpec): Promise<Order>;
}
