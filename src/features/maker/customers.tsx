"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { Message } from "@/components/ui";
import type { CustomerRecord, Order } from "@/lib/contracts";
import { formatDate, todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import { formatPhone } from "./describe";
import { customersOf, findCustomers } from "./logic/report";
import { orderPath } from "./next-step";
import { Furniture } from "./picture";
import { Page, PageHeading, Price } from "./pieces";
import { Loading, useCabinet } from "./shell";
import { useData } from "./use-data";

const text = t.maker.customers;
/** Older people open with a button: a long list is slow on a cheap phone. */
const SHOWN = 30;

/** Everybody who ever ordered, with their furniture. Nothing here is typed by hand. */
export function MakerCustomers() {
  const { repo } = useCabinet();
  const { data: orders, error } = useData(useCallback(() => repo.listOrders(), [repo]));
  const [query, setQuery] = useState("");
  const [all, setAll] = useState(false);
  const people = useMemo(() => customersOf(orders ?? []), [orders]);
  const byId = useMemo(() => new Map((orders ?? []).map((order) => [order.id, order])), [orders]);

  if (error && !orders) return <Page><Message tone="error">{error}</Message></Page>;
  if (!orders) return <Page><PageHeading title={text.title} /><Loading /></Page>;
  if (!people.length)
    return (
      <Page>
        <PageHeading title={text.emptyTitle} intro={text.emptyText} />
      </Page>
    );
  const found = findCustomers(people, query);
  const shown = all ? found : found.slice(0, SHOWN);
  return (
    <Page>
      <PageHeading title={text.title} intro={text.count(people.length)} />
      <input
        type="search"
        aria-label={text.search}
        placeholder={text.search}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        className="mt-7 min-h-14 w-full max-w-2xl rounded-md border border-graphite-soft bg-white px-4 text-lg placeholder:text-graphite-soft"
      />
      <p role="status" className="sr-only">
        {query ? text.count(found.length) : null}
      </p>
      {found.length ? (
        <ul className="mt-6 border-b border-line">
          {shown.map((person) => (
            <Person key={person.phone} person={person} byId={byId} />
          ))}
        </ul>
      ) : (
        <p className="mt-8 text-lg">{text.notFound}</p>
      )}
      {found.length > shown.length ? (
        <button type="button" onClick={() => setAll(true)} className="mt-3 min-h-13 font-semibold underline underline-offset-4">
          {t.maker.board.showAll(found.length - shown.length)}
        </button>
      ) : null}
    </Page>
  );
}

function Person({ person: { name, phone, address, orders, total }, byId }: { person: CustomerRecord; byId: Map<string, Order> }) {
  const sample = orders.some(({ id }) => byId.get(id)?.quote.isSample);
  return (
    <li className="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-4 border-t border-line py-6 [--k:0.03] lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:[--k:0.038]">
      <div className="min-w-0">
        <h2 className="break-words text-[1.75rem]">{name}</h2>
        <p className="mt-1 break-words text-graphite-soft">{address}</p>
        <a href={`tel:${phone}`} className="mt-2 inline-flex min-h-12 items-center gap-2 text-lg font-semibold tabular-nums underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite">
          {formatPhone(phone)}
        </a>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
          <span className="text-graphite-soft">{text.orders(orders.length)},</span>
          <Price amount={total} sample={sample} className="font-semibold" />
        </p>
      </div>
      <ul className="flex flex-wrap items-end gap-x-8 gap-y-5">
        {orders.map(({ id, number, status, createdAt }) => {
          const order = byId.get(id);
          return (
            <li key={id}>
              <Link href={orderPath(id)} className="group grid gap-2">
                {order ? <Furniture small spec={order.spec} selection={order.selection} scale="var(--k)" /> : null}
                <span>
                  <b className="display text-[1.35rem] underline-offset-4 group-hover:underline">{number}</b>
                  <span className="block text-[15px] leading-tight text-graphite-soft">
                    {t.maker.statuses[status]}, {formatDate(todayIso(new Date(createdAt)))}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </li>
  );
}
