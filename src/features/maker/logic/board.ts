import { DataError, ORDER_STATUSES, type Order, type OrderStatus, type Repository } from "@/lib/contracts";
import { t } from "@/lib/i18n";

type Store = Pick<Repository, "getOrder" | "setOrderStatus">;

const rank = (status: OrderStatus) => ORDER_STATUSES.indexOf(status);

/** Statuses to go through, one at a time, as the workshop does. */
export function stepsBetween(from: OrderStatus, to: OrderStatus): OrderStatus[] {
  const start = rank(from);
  const end = rank(to);
  return start <= end ? ORDER_STATUSES.slice(start + 1, end + 1) : ORDER_STATUSES.slice(end, start).reverse();
}

/** May the card be dropped there? Nothing passes "cut" before it is measured. */
export const canMove = ({ status, siteMeasured }: Pick<Order, "status" | "siteMeasured">, to: OrderStatus) =>
  status !== to && (siteMeasured || rank(to) < rank("cut") || rank(to) < rank(status));

/**
 * Moves an order from the status this window shows. When another window or phone
 * has moved it meanwhile, nothing is overwritten: the person sees the new place first.
 */
export async function moveOrder(store: Store, id: string, from: OrderStatus, to: OrderStatus): Promise<Order> {
  const now = await store.getOrder(id);
  if (!now) throw new DataError("not-found", t.maker.data.orderNotFound);
  if (now.status !== from) throw new DataError("conflict", t.maker.board.movedElsewhere(now.number, t.maker.statuses[now.status]));
  if (!canMove(now, to)) throw new DataError("invalid", t.maker.data.measureFirst);
  let order = now;
  for (const status of stepsBetween(from, to)) order = await store.setOrderStatus(id, status);
  return order;
}
