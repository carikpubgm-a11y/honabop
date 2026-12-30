"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { ButtonLink, Message } from "@/components/ui";
import { ORDER_STATUSES, type Order, type OrderStatus } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { formatDate } from "@/lib/format";
import { t } from "@/lib/i18n";
import { selectionName, sizeText } from "./describe";
import { Price } from "./pieces";
import { Loading, useCabinet } from "./shell";
import { useData } from "./use-data";

const text = t.maker.orders;

export function MakerOrders() {
  const { repo } = useCabinet();
  const { data: orders, error } = useData(useCallback(() => repo.listOrders(), [repo]));
  const [filter, setFilter] = useState<OrderStatus | "all">("all");

  if (error && !orders) return <Message tone="error">{error}</Message>;
  if (!orders) return <Loading />;
  if (!orders.length) return <NoOrders />;

  const inStatus = (status: OrderStatus) => orders.filter((order) => order.status === status);
  const shown = ORDER_STATUSES.filter((status) => filter === "all" || filter === status);
  return (
    <>
      <h1 className="text-3xl sm:text-4xl">{text.title}</h1>
      <div role="group" aria-label={text.filterLabel} className="mt-5 flex flex-wrap gap-2">
        <FilterButton label={text.all} count={orders.length} active={filter === "all"} onClick={() => setFilter("all")} />
        {ORDER_STATUSES.map((status) => (
          <FilterButton
            key={status}
            label={t.maker.statuses[status]}
            count={inStatus(status).length}
            active={filter === status}
            onClick={() => setFilter(status)}
          />
        ))}
      </div>
      <div className="mt-8 grid gap-10">
        {shown.map((status) => {
          const list = inStatus(status);
          if (!list.length) return filter === status ? <p key={status}>{text.noneInStatus}</p> : null;
          return (
            <section key={status} aria-labelledby={`status-${status}`}>
              <h2 id={`status-${status}`} className="text-xl">
                {t.maker.statuses[status]} <span className="font-normal text-graphite-soft tabular-nums">{list.length}</span>
              </h2>
              <ul className="mt-3 border-b border-line">
                {list.map((order) => (
                  <OrderRow key={order.id} order={order} />
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}

function FilterButton({ label, count, active, onClick }: { label: string; count: number; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cx(
        "min-h-11 rounded-md border px-3.5 text-[15px]",
        active ? "border-graphite bg-graphite text-paper" : "border-line hover:border-graphite",
        !active && count === 0 && "text-graphite-soft",
      )}
    >
      {label} <span className="tabular-nums">{count}</span>
    </button>
  );
}

function OrderRow({ order }: { order: Order }) {
  return (
    <li className="border-t border-line">
      <Link
        href={`/usta/buyurtma/${order.id}`}
        className="grid gap-x-6 gap-y-1 py-4 hover:bg-paper-deep sm:grid-cols-2 lg:grid-cols-[7rem_1.2fr_1.6fr_1.2fr] lg:items-baseline lg:px-3"
      >
        <span className="text-xl font-semibold tabular-nums">{order.number}</span>
        <span className="min-w-0">
          <span className="block break-words font-semibold">{order.customer.name}</span>
          <span className="block text-graphite-soft">{text.wantedDate(formatDate(order.customer.preferredDate))}</span>
        </span>
        <span>
          <span className="block text-lg tabular-nums">{sizeText(order.spec)}</span>
          <span className="block text-graphite-soft">{selectionName(order.selection)}</span>
          {order.siteMeasured ? null : <span className="mt-1 block font-medium text-danger">{text.needsMeasuring}</span>}
        </span>
        <Price amount={order.quote.total} sample={order.quote.isSample} className="text-lg font-semibold lg:justify-self-end" />
      </Link>
    </li>
  );
}

function NoOrders() {
  const { repo, maker } = useCabinet();
  const demo = repo.mode === "demo";
  const share = {
    text: demo ? text.emptyDemoShareText : text.emptyShareText,
    action: (
      <ButtonLink tone={demo ? "secondary" : "primary"} href="/usta/havola">
        {demo ? text.emptyDemoShare : text.emptyShare}
      </ButtonLink>
    ),
  };
  const test = {
    text: text.emptyTestText,
    action: (
      <ButtonLink tone={demo ? "primary" : "secondary"} href={demo ? "/demo" : `/m/${maker.slug}`}>
        {text.emptyTest}
      </ButtonLink>
    ),
  };
  const steps = [
    ...(demo ? [test, share] : [share, test]),
    ...(maker.priceList.confirmed
      ? []
      : [
          {
            text: text.emptyPricesText,
            action: (
              <ButtonLink tone="secondary" href="/usta/narxlar">
                {text.emptyPrices}
              </ButtonLink>
            ),
          },
        ]),
  ];
  return (
    <div className="max-w-2xl py-4">
      <h1 className="text-3xl sm:text-4xl">{text.emptyTitle}</h1>
      <p className="mt-4 text-lg">{demo ? text.emptyDemoText : text.emptyText}</p>
      <ul className="mt-8 border-b border-line">
        {steps.map((step) => (
          <li key={step.text} className="grid gap-3 border-t border-line py-5 sm:grid-cols-[1fr_16rem] sm:items-center">
            <p>{step.text}</p>
            {step.action}
          </li>
        ))}
      </ul>
    </div>
  );
}
