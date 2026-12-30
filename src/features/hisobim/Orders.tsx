"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, SamplePriceTag, TextField } from "@/components/ui";
import { TextButton } from "@/features/konstruktor/controls";
import { Mini } from "@/features/konstruktor/panels";
import { ORDER_STATUSES, kindOf, type PublicOrder } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { getRepository } from "@/lib/data";
import { addWorkingDays } from "@/lib/engine";
import { formatDate, formatSom, todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import { sizeOf } from "./logic";
import { forgetOrder, orderLinks, rememberOrder, tokenFrom, type OrderLink } from "@/lib/projects";

const text = t.hisobim.orders;
type Found = { link: OrderLink; order: PublicOrder | null };

/** Every order whose secret link this browser knows. In demo mode the orders themselves are here too. */
async function findOrders(): Promise<Found[]> {
  const repository = getRepository();
  const links = orderLinks();
  if (repository.mode === "demo") {
    const { isSampleOrder } = await import("@/features/maker/samples");
    for (const order of await repository.listOrders()) if (!isSampleOrder(order) && !links.some(({ token }) => token === order.token)) links.push({ token: order.token, number: order.number });
  }
  const list = await Promise.all(links.map(async (link) => ({ link, order: await repository.getOrderByToken(link.token) })));
  return list.sort((a, b) => (b.order?.createdAt ?? "").localeCompare(a.order?.createdAt ?? ""));
}

export function Orders() {
  const [state, setState] = useState<{ list: Found[] } | "loading" | "failed">("loading");
  const [round, setRound] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    findOrders().then(
      (list) => live && setState({ list }),
      () => live && setState("failed"),
    );
    return () => {
      live = false;
    };
  }, [round]);
  const again = () => setRound((n) => n + 1);
  const list = typeof state === "object" ? state.list : [];
  return (
    <section aria-labelledby="orders" className={cx("page-x", list.length ? "py-12 lg:py-20" : "py-10 lg:py-14")}>
      <h2 id="orders" className="text-title">
        {text.title}
      </h2>
      {state === "loading" ? (
        <p role="status" className="mt-4">
          {text.loading}
        </p>
      ) : state === "failed" ? (
        <div className="mt-4 flex flex-wrap items-center gap-x-4">
          <p role="alert">{text.failed}</p>
          <TextButton onClick={again}>{t.common.retry}</TextButton>
        </div>
      ) : list.length === 0 ? (
        <p className="mt-3 text-lg text-graphite-soft">{text.empty}</p>
      ) : (
        <ul className="mt-6 border-t-2 border-graphite">
          {list.map(({ link, order }) =>
            order ? (
              <OrderRow key={link.token} order={order} />
            ) : (
              <li key={link.token} className="flex flex-wrap items-center justify-between gap-x-6 border-b border-line py-3">
                <p>{text.gone(link.number)}</p>
                <TextButton
                  onClick={() => {
                    forgetOrder(link.token);
                    again();
                  }}
                >
                  {text.forget}
                </TextButton>
              </li>
            ),
          )}
        </ul>
      )}
      {note ? (
        <p role="status" className="mt-4 font-medium">
          {note}
        </p>
      ) : null}
      <AddLink
        onAdd={(order) => {
          setNote(text.added(order.number));
          again();
        }}
      />
    </section>
  );
}

const localDay = (at: string) => todayIso(new Date(at));

function OrderRow({ order }: { order: PublicOrder }) {
  const reached = ORDER_STATUSES.indexOf(order.status);
  const { spec, selection } = order;
  return (
    <li className="relative grid items-center gap-x-10 gap-y-5 border-b border-line py-6 lg:grid-cols-[23rem_1fr_auto]">
      <div className="flex items-center gap-4">
        <Mini spec={spec} selection={selection} className="h-24 w-auto max-w-28 shrink-0" />
        <div className="min-w-0">
          <p className="display text-[1.75rem] tabular-nums">{order.number}</p>
          <p className="mt-1.5 max-lg:text-sm">
            {t.konstruktor.kinds[kindOf(spec)]}, {sizeOf(order)} mm
          </p>
          <p className="max-lg:text-sm">
            {formatSom(order.quote.total)} <SamplePriceTag />
          </p>
          <p className="truncate text-sm text-graphite-soft">{text.maker(order.makerName)}</p>
        </div>
      </div>
      <div>
        <ol aria-label={text.step(reached + 1, ORDER_STATUSES.length)} className="grid grid-cols-6">
          {ORDER_STATUSES.map((status, i) => (
            <li key={status} aria-current={i === reached ? "step" : undefined} className="relative">
              <span aria-hidden className={cx("block h-1", i <= reached ? "bg-graphite" : "bg-line")} />
              <span className={cx("mt-2 block text-sm max-lg:sr-only", i === reached ? "font-semibold" : i < reached ? "" : "text-graphite-soft")}>{text.track[status]}</span>
            </li>
          ))}
        </ol>
        <p className="mt-2 flex flex-wrap justify-between gap-x-4 text-sm lg:mt-1">
          <span className="font-semibold lg:hidden">
            {text.track[order.status]} <span className="font-normal text-graphite-soft">{reached + 1}/6</span>
          </span>
          <span className="text-graphite-soft">{order.status === "installed" ? text.since(formatDate(localDay(order.createdAt))) : (order.status === "new" ? text.about : text.ready)(formatDate(addWorkingDays(localDay(order.createdAt), order.quote.leadDays)))}</span>
        </p>
      </div>
      <Link href={`/b/${order.token}`} aria-label={`${order.number}: ${text.details}`} className="min-h-11 content-center font-semibold underline max-lg:absolute max-lg:right-0 max-lg:top-4 decoration-line decoration-2 underline-offset-4 hover:decoration-graphite">
        {text.details}
      </Link>
    </li>
  );
}

function AddLink({ onAdd }: { onAdd: (order: PublicOrder) => void }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const add = async () => {
    const token = tokenFrom(value);
    if (!token) return setError(text.bad);
    setBusy(true);
    try {
      const order = await getRepository().getOrderByToken(token);
      if (!order) return setError(text.missing);
      rememberOrder({ token, number: order.number });
      setValue("");
      setError(null);
      onAdd(order);
    } catch {
      setError(text.failed);
    } finally {
      setBusy(false);
    }
  };
  return (
    <details className="mt-6 max-w-2xl">
      <summary className="flex min-h-11 items-center font-semibold underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite">{text.addTitle}</summary>
      <form
        noValidate
        className="mt-3 grid items-start gap-3 sm:grid-cols-[1fr_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          void add();
        }}
      >
        <TextField label={text.link} hint={text.addText} error={error} value={value} onChange={(event) => setValue(event.target.value)} autoComplete="off" />
        <Button type="submit" tone="secondary" disabled={busy} className="sm:mt-7.5">
          {text.add}
        </Button>
      </form>
    </details>
  );
}
