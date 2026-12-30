import type { Order, OrderStatus } from "@/lib/contracts";
import { nextStatus } from "@/lib/data/rules";
import { buildFurniture } from "@/lib/engine";
import { t } from "@/lib/i18n";

const text = t.maker.desk;

export const orderPath = (id: string) => `/usta/buyurtma/${id}`;
/** Where the sizes measured on site are typed in. */
export const MEASURE_ANCHOR = "olchov";

export type NextStep =
  | { kind: "move"; to: OrderStatus; title: string; label: string }
  | { kind: "open"; href: string; title: string; label: string }
  /** Finished, or stopped by today's rules. */
  | null;

/** The one thing that brings this order forward. */
export function nextStepOf(order: Order): NextStep {
  const to = nextStatus(order.status);
  if (!to || order.status === "installed") return null;
  if (order.status !== "accepted") return { kind: "move", to, title: text.titles[order.status], label: text.actions[order.status] };
  if (!order.siteMeasured) return { kind: "open", href: `${orderPath(order.id)}#${MEASURE_ANCHOR}`, title: text.titles.measure, label: text.actions.measure };
  if (!buildFurniture(order.spec).ok) return { kind: "open", href: orderPath(order.id), title: t.maker.batch.cannotBuild, label: text.actions.measure };
  return { kind: "open", href: `${orderPath(order.id)}#kesish`, title: text.titles.ready, label: text.actions.ready };
}
