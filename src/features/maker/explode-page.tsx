"use client";

import dynamic from "next/dynamic";
import { useCallback, useMemo } from "react";
import { Message } from "@/components/ui";
import { t } from "@/lib/i18n";
import { documentInfo } from "./documents-list";
import { orderPath } from "./next-step";
import { OrderMissing } from "./order";
import { workOf } from "./order-work";
import { Page } from "./pieces";
import { Loading, useCabinet } from "./shell";
import { useData } from "./use-data";

const ExplodeView = dynamic(() => import("@/features/explode").then((module) => module.ExplodeView), { ssr: false, loading: () => <Page><Loading /></Page> });

/** The order taken apart: every board, every fastener and the way together. */
export function MakerExplode({ id }: { id: string }) {
  const { repo, maker } = useCabinet();
  const { data, error } = useData(useCallback(async () => ({ order: await repo.getOrder(id) }), [repo, id]));
  const order = data?.order;
  // By value: another window coming back to front brings the same order in a new object.
  const stamp = JSON.stringify([order?.spec, order?.selection, order?.siteMeasured, order?.cutRules, maker.hardwareRules]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const work = useMemo(() => (order ? workOf(order, maker.hardwareRules) : null), [stamp]);

  if (error && !data) return <Page><Message tone="error">{error}</Message></Page>;
  if (!data) return <Page><Loading /></Page>;
  if (!order || !work?.build.ok) return <OrderMissing />;
  return <ExplodeView build={work.build} selection={order.selection} plans={work.plans} orderRef={order.number} about={documentInfo(order, maker)} back={{ href: orderPath(order.id), label: t.maker.documents.back(order.number) }} />;
}
