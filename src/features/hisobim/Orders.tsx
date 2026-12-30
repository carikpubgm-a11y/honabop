"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, ButtonLink, SamplePriceTag, TextField } from "@/components/ui";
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

export interface OrdersState {
  state: { list: Found[] } | "loading" | "failed";
  /** An order that is still being made: the account opens with it. */
  current: PublicOrder | null;
  /** This browser knows of an order, and it is on its way here. */
  expected: boolean;
  again: () => void;
}
export function useOrders(): OrdersState {
  const [state, setState] = useState<OrdersState["state"]>("loading");
  const [round, setRound] = useState(0);
  const [known] = useState(() => orderLinks().length > 0);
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
  const current = typeof state === "object" ? (state.list.find(({ order }) => order && order.status !== "installed")?.order ?? null) : null;
  return { state, current, expected: known && state === "loading", again: () => setRound((n) => n + 1) };
}

/** `first`: they open the page, and its title says how the current one is doing. */
export function Orders({ orders: { state, current, again }, first }: { orders: OrdersState; first: boolean }) {
  const [note, setNote] = useState<string | null>(null);
  const list = typeof state === "object" ? state.list : [];
  const sorted = first ? [...list].sort((a, b) => Number(b.order === current) - Number(a.order === current)) : list;
  return (
    <section aria-labelledby="orders" className={cx("page-x", first ? "pb-12 pt-5 lg:pb-16 lg:pt-10" : list.length ? "py-12 lg:py-20" : "py-10 lg:py-14")}>
      {first ? (
        <h1 id="orders" className="text-poster">
          {current ? text.now(current.number, text.track[current.status].toLowerCase()) : text.title}
        </h1>
      ) : (
        <h2 id="orders" className="text-title">
          {text.title}
        </h2>
      )}
      {state === "loading" ? (
        <p role="status" className={cx("mt-4", first && "min-h-80")}>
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
        <ul aria-label={text.title} className={first ? "mt-4 lg:mt-8" : "mt-6 border-t-2 border-graphite"}>
          {sorted.map(({ link, order }) =>
            order && first && order === current ? (
              <Current key={link.token} order={order} />
            ) : order ? (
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

/** When it will be ready, or since when it stands. */
function whenOf({ status, createdAt, quote }: PublicOrder): string {
  if (status === "installed") return text.since(formatDate(localDay(createdAt)));
  return (status === "new" ? text.about : text.ready)(formatDate(addWorkingDays(localDay(createdAt), quote.leadDays)));
}

/** Six stages, the ones behind filled. A phone has room for the names of this one and the next. */
function Track({ order, large = false }: { order: PublicOrder; large?: boolean }) {
  const reached = ORDER_STATUSES.indexOf(order.status);
  const next = ORDER_STATUSES[reached + 1];
  return (
    <div>
      <ol aria-label={text.step(reached + 1, ORDER_STATUSES.length)} className="grid grid-cols-6 gap-1">
        {ORDER_STATUSES.map((status, i) => (
          <li key={status} aria-current={i === reached ? "step" : undefined}>
            <span aria-hidden className={cx("block rounded-full", large ? "h-2" : "h-1.5", i <= reached ? "bg-graphite" : "bg-line")} />
            <span className={cx("mt-2 block max-lg:sr-only", large ? "text-base" : "text-sm", i === reached ? "font-semibold" : i > reached && "text-graphite-soft")}>{text.track[status]}</span>
          </li>
        ))}
      </ol>
      <p className="mt-2.5 lg:hidden">
        <span className="font-semibold">{text.track[order.status]}</span>
        {next ? <span className="text-graphite-soft">. {text.after(text.next[next])}</span> : null}
      </p>
    </div>
  );
}

const Facts = ({ order }: { order: PublicOrder }) => (
  <>
    <p className="font-semibold">{t.konstruktor.kinds[kindOf(order.spec)]}</p>
    <p className="whitespace-nowrap">{sizeOf(order)} mm</p>
    <p>
      {formatSom(order.quote.total)} <SamplePriceTag />
    </p>
    <p className="truncate text-graphite-soft">{text.maker(order.makerName)}</p>
  </>
);

/** The order that is being made now: what it is, how far it is and what comes next. */
function Current({ order }: { order: PublicOrder }) {
  const next = ORDER_STATUSES[ORDER_STATUSES.indexOf(order.status) + 1];
  return (
    <li className="grid gap-x-16 gap-y-6 lg:grid-cols-[auto_1fr] lg:items-end">
      <div className="flex items-end gap-5 max-lg:order-2">
        <span className="shrink-0 border-b-2 border-graphite bg-[#e3dfd4] px-3 pt-3 lg:px-9 lg:pt-7">
          <Mini spec={order.spec} selection={order.selection} className="h-32 w-auto max-w-36 lg:h-68 lg:max-w-88" />
        </span>
        <div className="grid min-w-0 gap-0.5 max-lg:text-[15px] lg:hidden">
          <Facts order={order} />
        </div>
      </div>
      <div className="grid gap-6 max-lg:contents lg:gap-9">
        <div className="max-lg:order-1">
          <p className="mb-5 text-lg lg:mb-7 lg:text-xl">
            <span className="font-semibold">{whenOf(order)}.</span>
            {next ? <span className="max-lg:hidden"> {text.after(text.next[next])}.</span> : null}
          </p>
          <Track order={order} large />
        </div>
        <div className="flex flex-wrap items-end justify-between gap-6 max-lg:order-3">
          <div className="flex flex-wrap gap-x-6 gap-y-1 max-lg:hidden">
            <Facts order={order} />
          </div>
          <ButtonLink href={`/b/${order.token}`} aria-label={`${order.number}: ${text.details}`} className="min-h-12 max-lg:w-full">
            {text.see}
          </ButtonLink>
        </div>
      </div>
    </li>
  );
}

function OrderRow({ order }: { order: PublicOrder }) {
  return (
    <li className="relative grid items-center gap-x-10 gap-y-5 border-b border-line py-6 first:border-t first:border-t-transparent lg:grid-cols-[23rem_1fr_auto]">
      <div className="flex items-center gap-4">
        <Mini spec={order.spec} selection={order.selection} className="h-24 w-auto max-w-28 shrink-0" />
        <div className="min-w-0 max-lg:text-sm">
          <p className="display mb-1.5 text-[1.75rem]">{order.number}</p>
          <Facts order={order} />
        </div>
      </div>
      <div>
        <Track order={order} />
        <p className="mt-1.5 font-medium">{whenOf(order)}</p>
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
