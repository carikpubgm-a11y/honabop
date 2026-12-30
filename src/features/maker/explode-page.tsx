"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { Message, Slider } from "@/components/ui";
import { t } from "@/lib/i18n";
import { orderPath } from "./next-step";
import { OrderMissing } from "./order";
import { workOf } from "./order-work";
import { edgeText, pairText } from "./parts";
import { Page } from "./pieces";
import { Loading, useCabinet } from "./shell";
import { useData } from "./use-data";

const ExplodeStage = dynamic(() => import("@/features/explode/ExplodeStage").then((module) => module.ExplodeStage), { ssr: false });

export function MakerExplode({ id }: { id: string }) {
  const { repo, maker } = useCabinet();
  const { data, error } = useData(useCallback(async () => ({ order: await repo.getOrder(id) }), [repo, id]));
  const [apart, setApart] = useState(1);
  const [selected, setSelected] = useState<number | null>(null);
  const order = data?.order;
  const stamp = JSON.stringify([order?.spec, order?.selection, maker.hardwareRules]);
  const work = useMemo(() => (order ? workOf(order, maker.hardwareRules) : null), [stamp]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error && !data) return <Page><Message tone="error">{error}</Message></Page>;
  if (!data) return <Page><Loading /></Page>;
  if (!order || !work?.build.ok) return <OrderMissing />;
  const row = selected === null ? undefined : work.rows[selected - 1];
  return (
    <div className="ember-stage relative h-[calc(100dvh-6rem)] text-paper lg:h-dvh">
      <h1 className="sr-only">
        {t.maker.order.heading(order.number)}: {t.maker.order.explode}
      </h1>
      <ExplodeStage build={work.build} selection={order.selection} t={apart} selected={selected} onSelect={setSelected} inset={{ top: 70, bottom: 130 }} className="h-full" />
      <Link href={orderPath(order.id)} className="absolute left-4 top-4 flex min-h-12 items-center rounded-md bg-paper px-4 font-semibold text-graphite focus-visible:outline-paper">
        {t.maker.documents.back(order.number)}
      </Link>
      <div className="absolute inset-x-4 bottom-4 grid gap-3 rounded-md bg-paper p-4 text-graphite sm:left-auto sm:w-96">
        {row ? (
          <p className="tabular-nums">
            <b className="display mr-2 text-[1.6rem]">{row.no}</b>
            {row.name}, {row.item.b ? pairText(row.item.a, row.item.b) : row.item.a} mm, {t.maker.parts.pieces(row.item.qty)}
            <span className="block text-graphite-soft">{t.maker.parts.edges}: {edgeText(row.item.edges)}</span>
          </p>
        ) : null}
        <Slider from={t.explode.assembled} to={t.explode.apart} label={t.maker.order.explode} min={0} max={100} value={Math.round(apart * 100)} onChange={(value) => setApart(value / 100)} />
      </div>
    </div>
  );
}
