"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Button, ButtonLink, Message, SamplePriceTag } from "@/components/ui";
import { samples } from "@/content/samples";
import { ORDER_STATUSES, type CalendarEvent, type Order, type OrderStatus } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { nextStatus, previousStatus } from "@/lib/data/rules";
import { formatDate, formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";
import { byTime, lateDays } from "./logic/agenda";
import { canMove, moveOrder } from "./logic/board";
import { MEASURE_ANCHOR, orderPath } from "./next-step";
import { Furniture } from "./picture";
import { Page, PageHeading, UndoNote, type Undoable } from "./pieces";
import { Loading, useCabinet } from "./shell";
import { useAction, useNote } from "./use-data";
import { useDrag, type Drag, type Dragging } from "./use-drag";
import { useShop } from "./use-shop";

const text = t.maker.board;
/** A finished column grows for ever: older work opens with a button. */
const SHOWN = 8;

type LaneDrag = Drag<Order, OrderStatus>;

/** All orders by stage. Moved with a mouse, a finger or a button: the same function behind all three. */
export function MakerBoard() {
  const { repo } = useCabinet();
  const { data, error, reload } = useShop();
  const action = useAction();
  const [note, setNote] = useNote<Undoable & { to?: OrderStatus }>();
  const [stage, setStage] = useState<OrderStatus | null>(null);

  const move = useCallback(
    (order: Order, to: OrderStatus, back = false) =>
      void action.run(async () => {
        try {
          await moveOrder(repo, order.id, order.status, to);
          setNote(back ? null : { to, text: t.maker.moved(order.number, t.maker.statuses[to]), undo: () => move({ ...order, status: to }, order.status, true) });
        } finally {
          await reload();
        }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `run` is stable, the rest of `action` changes on every press
    [repo, reload, setNote, action.run],
  );
  const drag = useDrag<Order, OrderStatus>("lane", canMove, move);

  if (error && !data) return <Page><Message tone="error">{error}</Message></Page>;
  if (!data) return <Page><PageHeading title={text.title} /><Loading /></Page>;
  const { orders, events, today } = data;
  const lanes = ORDER_STATUSES.map((status) => {
    const list = orders.filter((order) => order.status === status);
    // The nearest promise on top; finished work: the latest on top.
    list.sort((a, b) => (status === "installed" ? b.createdAt.localeCompare(a.createdAt) : a.customer.preferredDate.localeCompare(b.customer.preferredDate) || a.number.localeCompare(b.number)));
    return { status, list };
  });
  const lateIn = (list: Order[]) => list.filter((order) => lateDays(order, today) > 0).length;
  const open = stage ?? lanes.find(({ list }) => lateIn(list))?.status ?? lanes.find(({ status, list }) => list.length && status !== "installed")?.status ?? "new";
  const sample = orders.some((order) => order.quote.isSample);
  const card = { events, today, busy: action.busy, onMove: move, drag };

  if (!orders.length) return <EmptyBoard />;
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 px-4 pt-6 sm:px-8 lg:px-10 lg:pt-10">
        <h1 className="text-[clamp(2.25rem,13vw,3.25rem)] lg:text-poster">{text.title}</h1>
        <p className="hidden max-w-sm text-graphite-soft lg:block">{text.hint}</p>
        <p className="mt-2 flex w-full items-center gap-2 text-graphite-soft lg:mt-4">
          {text.count(orders.length)} {sample ? <SamplePriceTag /> : null}
        </p>
        {action.error ? <Message tone="error" className="mt-3 w-full">{action.error}</Message> : null}
      </div>

      <div className="mt-6 hidden min-h-[34rem] grid-cols-6 gap-2 px-10 pb-28 lg:grid">
        {lanes.map(({ status, list }) => (
          <Lane key={status} status={status} list={list} {...card} />
        ))}
      </div>

      <div className="lg:hidden">
        <div className="sticky top-0 z-10 mt-4 border-y border-graphite bg-line">
          <div className="grid grid-cols-3 gap-px" role="group" aria-label={text.stagesLabel}>
            {lanes.map(({ status, list }) => (
              <button
                key={status}
                type="button"
                data-lane={status}
                aria-pressed={status === open}
                onClick={() => setStage(status)}
                className={cx(
                  "flex min-h-14 min-w-0 items-center justify-between gap-1 px-2.5 text-left text-[15px] leading-tight",
                  drag.active?.over === status && canMove(drag.active.item, status) ? "bg-oak-pale outline-2 -outline-offset-2 outline-graphite" : status === open ? "bg-graphite font-semibold text-paper" : "bg-paper",
                )}
              >
                <span className="min-w-0 break-words">
                  {t.maker.statuses[status]}
                  {lateIn(list) ? <span className={cx("mt-0.5 block text-sm font-semibold", status === open ? "text-clay-pale" : "text-danger")}>{text.lateCount(lateIn(list))}</span> : null}
                </span>
                <span className="display text-[1.35rem]">{list.length}</span>
              </button>
            ))}
          </div>
          {note ? (
            <p role="status" className="flex min-h-12 items-center justify-between gap-3 border-t border-line bg-oak-pale px-4">
              {note.to && note.to !== open ? (
                <button type="button" onClick={() => setStage(note.to!)} className="min-h-11 text-left underline decoration-graphite-soft underline-offset-4">
                  {note.text}
                </button>
              ) : (
                note.text
              )}
              {note.undo ? (
                <button type="button" onClick={note.undo} className="min-h-11 shrink-0 font-semibold underline underline-offset-4">
                  {t.maker.undo}
                </button>
              ) : null}
            </p>
          ) : null}
        </div>
        <PhoneList status={open} list={lanes.find(({ status }) => status === open)!.list} {...card} />
      </div>

      {drag.active ? <Ghost drag={drag.active} today={today} /> : null}
      <UndoNote note={note} className="fixed bottom-8 left-[calc(50%+6.75rem)] z-20 hidden -translate-x-1/2 lg:block" />
    </>
  );
}

/** Before the first order: where it will land, and how to get it. */
function EmptyBoard() {
  const { repo } = useCabinet();
  const { spec, selection } = samples.find(({ slug }) => slug === "shpon-kechki-shkaf") ?? samples[0]!;
  const demo = repo.mode === "demo";
  const card = (scale: string) => (
    <div aria-hidden className="rounded-md border-2 border-dashed border-graphite-soft bg-white p-2.5">
      <span className="flex gap-3">
        <Furniture spec={spec} selection={selection} scale={scale} shadow="light" />
        <span className="grid grow content-start gap-2.5">
          <span className="justify-self-end rounded-sm bg-paper-deep px-1.5 py-0.5 text-sm">{text.first.tag}</span>
          <span className="h-4 w-3/4 rounded-sm bg-paper-deep" />
          <span className="h-3 w-full rounded-sm bg-paper-deep" />
          <span className="h-3 w-1/2 rounded-sm bg-paper-deep" />
        </span>
      </span>
      <span className="mt-3 block h-9 rounded-md border-2 border-paper-deep" />
    </div>
  );
  return (
    <>
      <div className="grid gap-6 px-4 pt-6 sm:px-8 lg:grid-cols-[auto_minmax(0,34rem)] lg:items-end lg:justify-between lg:px-10 lg:pt-10">
        <h1 className="text-[clamp(2.25rem,13vw,3.25rem)] lg:text-poster">{text.title}</h1>
        <div>
          <h2 className="text-[1.75rem]">{text.first.title}</h2>
          <p className="mt-2 text-graphite-soft">{text.first.text}</p>
        </div>
        <div className="grid gap-2.5 sm:flex sm:flex-wrap lg:col-start-2">
          {demo ? <ButtonLink href="/demo" className="min-h-13">{text.first.order}</ButtonLink> : null}
          <ButtonLink tone={demo ? "secondary" : "primary"} href="/usta/havola" className="min-h-13">{text.first.share}</ButtonLink>
        </div>
      </div>
      <div className="mt-8 hidden grid-cols-6 gap-2 px-10 pb-16 lg:grid">
        {ORDER_STATUSES.map((status, i) => (
          <section key={status} className="min-h-[24rem] min-w-0 rounded-b-md border-t-4 border-graphite bg-paper-deep/70 px-1.5 pb-4 pt-3">
            <h2 className="px-1 text-[clamp(1.2rem,1.65vw,1.5rem)]">{t.maker.statuses[status]}</h2>
            <div className="mt-3">{i ? <p className="px-1 text-[15px] text-graphite-soft">{text.empty[status]}</p> : card("0.032")}</div>
          </section>
        ))}
      </div>
      <div className="mt-8 px-4 pb-10 sm:px-8 lg:hidden">
        <ol className="grid grid-cols-3 gap-px border-y border-graphite bg-line">
          {ORDER_STATUSES.map((status, i) => (
            <li key={status} className={cx("flex min-h-12 items-center px-2.5 text-[15px] leading-tight", i ? "bg-paper text-graphite-soft" : "bg-graphite font-semibold text-paper")}>{t.maker.statuses[status]}</li>
          ))}
        </ol>
        <div className="mt-4">{card("0.06")}</div>
      </div>
    </>
  );
}

interface CardProps {
  events: CalendarEvent[];
  today: string;
  busy: boolean;
  onMove: (order: Order, to: OrderStatus) => void;
  drag: Dragging<Order, OrderStatus>;
}

/* ------------------------------------------------------------------ */

function Lane({ status, list, ...rest }: CardProps & { status: OrderStatus; list: Order[] }) {
  const [all, setAll] = useState(false);
  const { active } = rest.drag;
  const target = active !== null && active.over === status && active.item.status !== status;
  const allowed = target && canMove(active.item, status);
  const shown = all ? list : list.slice(0, SHOWN);
  return (
    <section
      data-lane={status}
      aria-labelledby={`lane-${status}`}
      className={cx("min-w-0 rounded-b-md border-t-4 px-1.5 pb-4 pt-3 transition-colors", target && !allowed ? "border-danger bg-clay-pale" : "border-graphite", allowed ? "bg-oak-pale" : target ? null : "bg-paper-deep/70")}
    >
      <h2 id={`lane-${status}`} className="flex items-baseline justify-between gap-1 px-1 text-[clamp(1.2rem,1.65vw,1.5rem)]">
        {t.maker.statuses[status]} <span className="text-graphite-soft">{list.length}</span>
      </h2>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-3">
        {target ? (
          <p className="min-h-56 rounded-md border-2 border-dashed border-graphite px-2 pt-2 text-center text-[15px]">{allowed ? text.dropHere : text.measureFirst}</p>
        ) : null}
        {shown.map((order) =>
          active?.item.id === order.id ? (
            <div key={order.id} className="grid min-h-56 place-items-center rounded-md border-2 border-dashed border-line text-graphite-soft">{order.number}</div>
          ) : (
            <Card key={order.id} order={order} {...rest} />
          ),
        )}
        {list.length > shown.length ? (
          <button type="button" onClick={() => setAll(true)} className="min-h-11 rounded-md font-semibold underline underline-offset-4">
            {text.showAll(list.length - shown.length)}
          </button>
        ) : null}
        {!list.length && !target ? <p className="px-1 text-[15px] text-graphite-soft">{text.empty[status]}</p> : null}
      </div>
    </section>
  );
}

/** When it is wanted, or how late it is. */
function Due({ order, today, long }: { order: Order; today: string; long?: boolean }) {
  const late = lateDays(order, today);
  if (late) return <span className="font-semibold text-danger">{t.maker.desk.late(late)}</span>;
  const date = order.customer.preferredDate;
  if (order.status === "installed" || !long) return <>{date === today ? t.maker.today : t.maker.shortDate(date)}</>;
  return <>{date === today ? text.neededToday : text.needed(formatDate(date))}</>;
}

/** "Bugun 10:00 oʻlchash", or that nobody has measured it yet. */
function Visit({ order, events, today }: Pick<CardProps, "events" | "today"> & { order: Order }) {
  if (order.status === "installed") return null;
  const visit = events.filter((event) => event.orderId === order.id && !event.done && event.date >= today).sort(byTime)[0];
  if (visit)
    return <span className="block break-words font-medium leading-tight">{text.planned(visit.date === today ? t.maker.today : t.maker.shortDate(visit.date), visit.time, t.maker.eventKinds[visit.kind])}</span>;
  return order.status === "accepted" && !order.siteMeasured ? <span className="block font-medium leading-tight text-danger">{t.maker.desk.tags.measure}</span> : null;
}

const Forward = () => <span aria-hidden className="ml-1.5">→</span>;

/** The step the button makes. An order that is not measured cannot be cut, so it leads to the measuring. */
const forward = (order: Order) => {
  const to = nextStatus(order.status);
  if (!to) return null;
  return to === "cut" && !order.siteMeasured ? { href: `${orderPath(order.id)}#${MEASURE_ANCHOR}` } : { to };
};

function CardFace({ order, today, events }: { order: Order; today: string; events: CalendarEvent[] }) {
  return (
    <>
      <span className="flex gap-2.5">
        <span className="flex h-[calc(var(--k)*2850px)] w-[calc(var(--k)*2850px)] shrink-0 items-end justify-center overflow-hidden rounded-sm bg-paper-deep pb-1 [--k:0.0185] xl:[--k:0.025] 2xl:[--k:0.029]">
          <Furniture small spec={order.spec} selection={order.selection} scale="var(--k)" shadow="light" />
        </span>
        <span className="min-w-0">
          <span className="display block whitespace-nowrap text-[1.45rem]">{order.number}</span>
          <span className="mt-1 block break-words text-sm leading-tight text-graphite-soft">
            <Due order={order} today={today} />
          </span>
        </span>
      </span>
      <span className="mt-2 block truncate">{order.customer.name}</span>
      <Visit order={order} events={events} today={today} />
      <span className="mt-0.5 block text-[15px] tabular-nums text-graphite-soft">{formatSom(order.quote.total)}</span>
    </>
  );
}

const SMALL = "flex min-h-11 min-w-0 items-center justify-center rounded-md bg-paper-deep px-1.5 text-center text-[15px] leading-tight hover:bg-line disabled:opacity-50";

function Card({ order, events, today, busy, onMove, drag }: CardProps & { order: Order }) {
  const next = forward(order);
  const back = previousStatus(order.status);
  const label = order.status === "installed" ? "" : text.next[order.status];
  return (
    <article
      data-testid="board-card"
      onPointerDown={(event) => event.pointerType === "mouse" && drag.start(event, order)}
      className={cx("cursor-grab select-none rounded-md bg-white p-2.5", lateDays(order, today) > 0 && "outline-2 outline-clay")}
    >
      <Link href={orderPath(order.id)} draggable={false} className="block rounded-sm">
        <CardFace order={order} today={today} events={events} />
      </Link>
      <div className="mt-2 grid">
        {next && "href" in next ? (
          <Link href={next.href!} className={cx(SMALL, "grow font-semibold")}>
            {text.measure}
          </Link>
        ) : next ? (
          <button type="button" disabled={busy} aria-label={text.nextLabel(order.number, label)} onClick={() => onMove(order, next.to!)} className={cx(SMALL, "grow font-semibold")}>
            {label}
            <Forward />
          </button>
        ) : null}
        {back ? (
          <button
            type="button"
            disabled={busy}
            aria-label={text.backLabel(order.number, t.maker.statuses[back])}
            title={text.backTitle(t.maker.statuses[back])}
            onClick={() => onMove(order, back)}
            className="-mb-1.5 min-h-11 rounded-md text-[15px] text-graphite-soft hover:text-graphite hover:underline disabled:opacity-50"
          >
            <span aria-hidden className="mr-1.5">←</span>
            {t.maker.statuses[back]}
          </button>
        ) : null}
      </div>
    </article>
  );
}

const LARGE = "flex min-h-13 items-center justify-center rounded-md bg-graphite px-3 text-center text-lg font-semibold leading-tight text-paper disabled:opacity-50";

function PhoneList({ status, list, events, today, busy, onMove, drag }: CardProps & { status: OrderStatus; list: Order[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? list : list.slice(0, SHOWN);
  if (!list.length) return <p className="px-4 py-10 text-lg text-graphite-soft sm:px-8">{text.empty[status]}</p>;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3 px-4 pb-8 pt-4 [--k:0.05] sm:px-8 sm:[--k:0.058]">
      {shown.map((order) => {
        const next = forward(order);
        const back = previousStatus(order.status);
        return (
          <article key={order.id} data-testid="board-card" className={cx("rounded-md bg-white p-3", lateDays(order, today) > 0 && "outline-2 outline-clay", drag.active?.item.id === order.id && "opacity-40")}>
            <div className="relative">
              <Link href={orderPath(order.id)} className="flex min-w-0 grow gap-4">
                <span className="flex h-[9.4rem] w-[8.8rem] shrink-0 items-end justify-center overflow-hidden rounded-sm bg-paper-deep pb-3 sm:h-[10.4rem] sm:w-[10.4rem]">
                  <Furniture spec={order.spec} selection={order.selection} scale="var(--k)" shadow="light" />
                </span>
                <span className="min-w-0">
                  <span className="display block whitespace-nowrap text-[clamp(1.6rem,8.4vw,2.25rem)]">{order.number}</span>
                  <span className="mt-1.5 block break-words leading-tight">{order.customer.name}</span>
                  <span className="mt-1.5 block leading-tight text-graphite-soft">
                    <Due long order={order} today={today} />
                  </span>
                  <span className="mt-1 block"><Visit order={order} events={events} today={today} /></span>
                  <span className="mt-1.5 block text-[15px] tabular-nums text-graphite-soft">{formatSom(order.quote.total)}</span>
                </span>
              </Link>
              {/* Only the handle drags under a finger: everywhere else the page has to scroll. */}
              <span
                aria-hidden
                title={text.drag(order.number)}
                onPointerDown={(event) => drag.start(event, order)}
                className="absolute -right-1 -top-1 grid h-12 w-10 cursor-grab touch-none place-items-center text-graphite-soft"
              >
                <svg width="16" height="26" viewBox="0 0 16 26" fill="currentColor">
                  {[3, 13, 23].flatMap((y) => [3, 13].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.4" />))}
                </svg>
              </span>
            </div>
            <div className={cx("mt-3 grid gap-2", back && next && "grid-cols-[auto_minmax(0,1fr)]")}>
              {back ? (
                <button
                  type="button"
                  disabled={busy}
                  aria-label={text.backLabel(order.number, t.maker.statuses[back])}
                  onClick={() => onMove(order, back)}
                  className="min-h-13 rounded-md border border-line px-3 font-medium text-graphite-soft"
                >
                  <span aria-hidden className="mr-1.5">←</span>
                  {t.maker.statuses[back]}
                </button>
              ) : null}
              {next && "href" in next ? (
                <Link href={next.href!} className={LARGE}>
                  {t.maker.desk.actions.measure}
                </Link>
              ) : next ? (
                <button type="button" disabled={busy} onClick={() => onMove(order, next.to!)} className={LARGE}>
                  {order.status === "new" ? text.next.new : text.markAs(t.maker.statuses[next.to!])}
                </button>
              ) : null}
            </div>
          </article>
        );
      })}
      {list.length > shown.length ? (
        <Button tone="secondary" className="min-h-13" onClick={() => setAll(true)}>
          {text.showAll(list.length - shown.length)}
        </Button>
      ) : null}
    </div>
  );
}

function Ghost({ drag: { item: order, x, y, dx, dy, width }, today }: { drag: LaneDrag; today: string }) {
  return (
    <div aria-hidden className="pointer-events-none fixed left-0 top-0 z-40" style={{ width, transform: `translate(${x - dx}px, ${y - dy}px) rotate(-2deg)` }}>
      <div className="rounded-md bg-white p-2.5 shadow-[0_22px_44px_rgb(23_25_28/0.34)] outline-2 outline-graphite">
        <CardFace order={order} today={today} events={[]} />
      </div>
    </div>
  );
}
