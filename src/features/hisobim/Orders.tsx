"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Button, ButtonLink, SamplePriceTag, TextField } from "@/components/ui";
import { TextButton } from "@/features/konstruktor/controls";
import { useWeakDevice } from "@/features/konstruktor/useDevice";
import { Mini } from "@/features/konstruktor/panels";
import { RoomStage } from "@/features/viewer3d/room-stage";
import { ORDER_STATUSES, kindOf, type PublicOrder } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { getRepository } from "@/lib/data";
import { dataMode } from "@/lib/data/mode";
import { addWorkingDays } from "@/lib/engine";
import { formatDate, formatSom, todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import { coveredOf, hasDoors } from "./Front";
import { sizeOf } from "./logic";
import { useScreenWidth } from "./useScreenWidth";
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

const TITLE = "display text-[2.75rem] leading-[0.95] lg:text-[5rem]";

/** `first`: they open the page, and its title says how the current one is doing. */
export function Orders({ orders: { state, current, again }, first }: { orders: OrdersState; first: boolean }) {
  const [note, setNote] = useState<string | null>(null);
  const list = typeof state === "object" ? state.list : [];
  const top = first ? list.find(({ order }) => order !== null && order === current) : undefined;
  const rest = list.filter((one) => one !== top);
  const others = (
    <ul aria-label={text.title} className={cx("border-t-2 border-graphite", top ? "mt-10" : "mt-6")}>
      {rest.map(({ link, order }) =>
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
  );
  const more = (
    <div>
      {note ? (
        <p role="status" className="mb-2 font-medium">
          {note}
        </p>
      ) : null}
      <AddLink
        onAdd={(order) => {
          setNote(text.added(order.number));
          again();
        }}
      />
    </div>
  );
  if (top?.order)
    return (
      <section aria-labelledby="orders" className="page-x pb-10 pt-5 lg:pb-14 lg:pt-10">
        <Current order={top.order}>{more}</Current>
        {rest.length > 0 ? others : null}
      </section>
    );
  const nothing = typeof state === "object" && list.length === 0;
  const Heading = first ? "h1" : "h2";
  return (
    <section aria-labelledby="orders" className={cx("page-x", first ? "pb-12 pt-5 lg:pb-16 lg:pt-10" : nothing ? "py-8 lg:flex lg:items-baseline lg:gap-x-10 lg:py-9" : "py-12 lg:py-20")}>
      <Heading id="orders" className={first ? "text-poster" : nothing ? "text-head" : "text-title"}>
        {text.title}
      </Heading>
      {state === "loading" ? (
        <p role="status" className={cx("mt-4", first && "min-h-80")}>
          {text.loading}
        </p>
      ) : state === "failed" ? (
        <div className="mt-4 flex flex-wrap items-center gap-x-4">
          <p role="alert">{text.failed}</p>
          <TextButton onClick={again}>{t.common.retry}</TextButton>
        </div>
      ) : nothing ? null : (
        others
      )}
      <div className={nothing ? "max-lg:mt-2 lg:flex lg:grow lg:flex-wrap lg:items-baseline lg:justify-between lg:gap-x-10" : "mt-6"}>
        {nothing ? <p className="text-lg">{text.empty}</p> : null}
        {more}
      </div>
    </section>
  );
}

const localDay = (at: string) => todayIso(new Date(at));

const dayOf = ({ createdAt, quote }: Pick<PublicOrder, "createdAt" | "quote">) => formatDate(addWorkingDays(localDay(createdAt), quote.leadDays));
/** When it will be ready, or since when it stands. */
function whenOf({ status, createdAt, quote }: PublicOrder): string {
  if (status === "installed") return text.since(formatDate(localDay(createdAt)));
  return (status === "new" ? text.about : text.ready)(dayOf({ createdAt, quote }));
}

/** Six stages, the ones behind filled. A phone has room for the names of this one and the next. */
function Track({ order, large = false }: { order: PublicOrder; large?: boolean }) {
  const reached = ORDER_STATUSES.indexOf(order.status);
  const next = ORDER_STATUSES[reached + 1];
  return (
    <div>
      <ol aria-label={text.step(reached + 1, ORDER_STATUSES.length)} className="grid grid-cols-6 gap-1 lg:gap-2.5">
        {ORDER_STATUSES.map((status, i) => (
          <li key={status} aria-current={i === reached ? "step" : undefined}>
            <span aria-hidden className={cx("block rounded-full", large ? "h-2" : "h-1.5", i <= reached ? "bg-graphite" : "bg-line")} />
            <span className={cx("mt-2 block max-lg:sr-only", "text-sm", i === reached ? "font-semibold" : i > reached && "text-graphite-soft")}>{text.track[status]}</span>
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
    <p className="flex items-baseline gap-2.5">
      {formatSom(order.quote.total)} <SamplePriceTag />
    </p>
    <p className="truncate text-graphite-soft">{text.maker(order.makerName)}</p>
  </>
);

/** The order that is being made now: how far it is, what it is and what comes next. */
function Current({ order, children }: { order: PublicOrder; children: ReactNode }) {
  const narrow = useScreenWidth() < 1024;
  const weak = useWeakDevice();
  const [open, setOpen] = useState(false);
  const { spec, selection } = order;
  const build = useMemo(() => coveredOf({ spec, selection }), [spec, selection]);
  const what = t.konstruktor.kinds[kindOf(spec)];
  return (
    <div className="grid gap-x-16 gap-y-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:grid-rows-[auto_1fr_auto] lg:gap-y-8">
      <div>
        <p className="mb-1 flex gap-4 lg:text-lg">
          <span className="font-semibold">{t.hisobim.metaTitle}</span>
          <span className="text-graphite-soft">{text.number(order.number)}</span>
        </p>
        <h1 id="orders" className={TITLE}>
          {text.now[order.status](what)}
        </h1>
        {/* First that it is a trial: a date after that word promises nothing. */}
        <p className="mt-2 lg:mt-4 lg:text-xl">
          {dataMode === "demo" ? <span className="font-semibold lg:block">{text.trial} </span> : null}
          {dataMode === "demo" && order.status === "new" ? text.trialAbout(dayOf(order)) : `${whenOf(order)}.`}
        </p>
      </div>
      {/* In the same room as in the constructor. A finger over it scrolls the page, a mouse turns it. */}
      <div className="relative h-60 overflow-hidden rounded-md bg-paper-deep max-lg:-mx-5 max-lg:rounded-none lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:h-auto lg:min-h-144">
        <RoomStage build={build} selection={selection} style="sage" doors={open ? "open" : "closed"} pad={narrow ? { x: 160, top: 160, bottom: 200 } : { x: 200, top: 220, bottom: 260 }} inset={{ top: 0, right: 0, bottom: 0, left: narrow ? 70 : 0 }} lite={weak} turnable={!narrow} label={text.picture(what, sizeOf(order))} className="absolute! inset-0">
          <span className="pointer-events-none absolute left-3 top-3 rounded-sm lg:left-4 lg:top-4 bg-paper px-2 py-0.5 text-sm">{t.common.render}</span>
          {hasDoors(order) ? (
            <button type="button" onClick={() => setOpen(!open)} className="absolute bottom-3 left-3 min-h-11 rounded-md bg-paper px-4 font-semibold hover:bg-white lg:bottom-4 lg:left-4">
              {open ? t.konstruktor.stage.close : t.konstruktor.stage.open}
            </button>
          ) : null}
        </RoomStage>
      </div>
      <ul aria-label={text.title}>
        <li className="grid gap-6 lg:gap-8">
          <Track order={order} large />
          <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 *:nth-[n+3]:col-span-2 lg:flex lg:flex-wrap lg:gap-x-6">
            <Facts order={order} />
          </div>
          <ButtonLink href={`/b/${order.token}`} aria-label={`${order.number}: ${text.details}`} className="min-h-12 max-lg:w-full lg:justify-self-start lg:px-8">
            {text.see}
          </ButtonLink>
        </li>
      </ul>
      {children}
    </div>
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
    <details className="max-w-2xl">
      <summary className="flex min-h-11 items-center text-graphite-soft underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite">{text.addTitle}</summary>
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
