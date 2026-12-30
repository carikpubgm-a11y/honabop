"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Button, Message, SamplePriceTag } from "@/components/ui";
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
import { useShop } from "./use-shop";

const text = t.maker.board;
/** A finished column grows for ever: older work opens with a button. */
const SHOWN = 8;
/** A mouse that moved less than this has clicked. */
const DRAG_FROM_PX = 6;

interface Drag {
  order: Order;
  /** Pointer inside the card. */
  dx: number;
  dy: number;
  x: number;
  y: number;
  width: number;
  over: OrderStatus | null;
}

/** All orders by stage. Moved with a mouse, a finger or a button: the same function behind all three. */
export function MakerBoard() {
  const { repo } = useCabinet();
  const { data, error, reload } = useShop();
  const action = useAction();
  const [note, setNote] = useNote<Undoable>();
  const [stage, setStage] = useState<OrderStatus | null>(null);

  const move = useCallback(
    (order: Order, to: OrderStatus, back = false) =>
      void action.run(async () => {
        try {
          await moveOrder(repo, order.id, order.status, to);
          setNote(back ? null : { text: t.maker.moved(order.number, t.maker.statuses[to]), undo: () => move({ ...order, status: to }, order.status, true) });
        } finally {
          await reload();
        }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `run` is stable, the rest of `action` changes on every press
    [repo, reload, setNote, action.run],
  );
  const drag = useDrag(move);

  if (error && !data) return <Page><Message tone="error">{error}</Message></Page>;
  if (!data) return <Page><PageHeading title={text.title} /><Loading /></Page>;
  const { orders, events, today } = data;
  const lanes = ORDER_STATUSES.map((status) => {
    const list = orders.filter((order) => order.status === status);
    // The nearest promise on top; finished work: the latest on top.
    list.sort((a, b) => (status === "installed" ? b.createdAt.localeCompare(a.createdAt) : a.customer.preferredDate.localeCompare(b.customer.preferredDate) || a.number.localeCompare(b.number)));
    return { status, list };
  });
  const open = stage ?? lanes.find(({ status, list }) => list.length && status !== "installed")?.status ?? "new";
  const sample = orders.some((order) => order.quote.isSample);
  const card = { events, today, busy: action.busy, onMove: move, drag };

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
                  drag.active?.over === status && canMove(drag.active.order, status) ? "bg-oak-pale outline-2 -outline-offset-2 outline-graphite" : status === open ? "bg-graphite font-semibold text-paper" : "bg-paper",
                )}
              >
                <span className="min-w-0 break-words">{t.maker.statuses[status]}</span>
                <span className="display text-[1.35rem]">{list.length}</span>
              </button>
            ))}
          </div>
          {note ? (
            <p role="status" className="flex min-h-12 items-center justify-between gap-3 border-t border-line bg-oak-pale px-4">
              {note.text}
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
      <UndoNote note={note} className="fixed bottom-8 right-10 z-20 hidden lg:block" />
    </>
  );
}

interface CardProps {
  events: CalendarEvent[];
  today: string;
  busy: boolean;
  onMove: (order: Order, to: OrderStatus) => void;
  drag: ReturnType<typeof useDrag>;
}

/* ------------------------------------------------------------------ */

function Lane({ status, list, ...rest }: CardProps & { status: OrderStatus; list: Order[] }) {
  const [all, setAll] = useState(false);
  const { active } = rest.drag;
  const target = active !== null && active.over === status && active.order.status !== status;
  const allowed = target && canMove(active.order, status);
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
          active?.order.id === order.id ? (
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

/** "Bugun 10:00 oʻlchash", or what is wrong, or when it is wanted. */
function When({ order, events, today, long }: Pick<CardProps, "events" | "today"> & { order: Order; long?: boolean }) {
  const late = lateDays(order, today);
  if (late) return <span className="font-semibold text-danger">{t.maker.desk.late(late)}</span>;
  const date = order.customer.preferredDate;
  const dateText = long ? formatDate : t.maker.shortDate;
  if (order.status === "installed") return <>{dateText(date)}</>;
  const visit = events.filter((event) => event.orderId === order.id && !event.done && event.date >= today).sort(byTime)[0];
  if (visit) return <span className="font-medium text-graphite">{text.planned(visit.date === today ? t.maker.today : dateText(visit.date), visit.time, t.maker.eventKinds[visit.kind])}</span>;
  if (order.status === "accepted" && !order.siteMeasured) return <span className="font-medium text-danger">{t.maker.desk.tags.measure}</span>;
  return <>{date === today ? t.maker.today : long ? text.needed(dateText(date)) : dateText(date)}</>;
}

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
        <span className="flex h-[5.9rem] w-[clamp(3.2rem,5.1vw,5.4rem)] shrink-0 items-end justify-center overflow-hidden rounded-sm bg-paper-deep pb-1.5 [--k:0.0185] xl:[--k:0.0245] 2xl:[--k:0.029]">
          <Furniture small spec={order.spec} selection={order.selection} scale="var(--k)" shadow="light" />
        </span>
        <span className="min-w-0">
          <span className="display block whitespace-nowrap text-[1.45rem]">{order.number}</span>
          <span className="mt-1 block break-words text-sm leading-tight text-graphite-soft">
            <When order={order} events={events} today={today} />
          </span>
        </span>
      </span>
      <span className="mt-2 block truncate">{order.customer.name}</span>
      <span className="block text-[15px] tabular-nums text-graphite-soft">{formatSom(order.quote.total)}</span>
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
      <div className="mt-2 flex gap-1.5">
        {back ? (
          <button type="button" disabled={busy} aria-label={text.backLabel(order.number, t.maker.statuses[back])} title={text.back} onClick={() => onMove(order, back)} className={cx(SMALL, "w-9 shrink-0 text-graphite-soft")}>
            <span aria-hidden>←</span>
          </button>
        ) : null}
        {next && "href" in next ? (
          <Link href={next.href!} className={cx(SMALL, "grow font-semibold")}>
            {t.maker.desk.actions.measure}
          </Link>
        ) : next ? (
          <button type="button" disabled={busy} aria-label={text.nextLabel(order.number, label)} onClick={() => onMove(order, next.to!)} className={cx(SMALL, "grow font-semibold")}>
            {label}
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
          <article key={order.id} data-testid="board-card" className={cx("rounded-md bg-white p-3", lateDays(order, today) > 0 && "outline-2 outline-clay", drag.active?.order.id === order.id && "opacity-40")}>
            <div className="flex gap-3">
              <Link href={orderPath(order.id)} className="flex min-w-0 grow gap-4">
                <span className="flex h-[9.4rem] w-[8.8rem] shrink-0 items-end justify-center overflow-hidden rounded-sm bg-paper-deep pb-3 sm:h-[10.4rem] sm:w-[10.4rem]">
                  <Furniture spec={order.spec} selection={order.selection} scale="var(--k)" shadow="light" />
                </span>
                <span className="min-w-0">
                  <span className="display block whitespace-nowrap text-[clamp(1.6rem,8.4vw,2.25rem)]">{order.number}</span>
                  <span className="mt-1.5 block break-words leading-tight">{order.customer.name}</span>
                  <span className="mt-1.5 block leading-tight text-graphite-soft">
                    <When long order={order} events={events} today={today} />
                  </span>
                  <span className="mt-1.5 block text-[15px] tabular-nums text-graphite-soft">{formatSom(order.quote.total)}</span>
                </span>
              </Link>
              {/* Only the handle drags under a finger: everywhere else the page has to scroll. */}
              <span
                aria-hidden
                title={text.drag(order.number)}
                onPointerDown={(event) => drag.start(event, order)}
                className="grid h-12 w-8 shrink-0 cursor-grab touch-none place-items-center text-graphite-soft"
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
                  {text.back}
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

function Ghost({ drag: { order, x, y, dx, dy, width }, today }: { drag: Drag; today: string }) {
  return (
    <div aria-hidden className="pointer-events-none fixed left-0 top-0 z-40" style={{ width, transform: `translate(${x - dx}px, ${y - dy}px) rotate(-2deg)` }}>
      <div className="rounded-md bg-white p-2.5 shadow-[0_22px_44px_rgb(23_25_28/0.34)] outline-2 outline-graphite">
        <CardFace order={order} today={today} events={[]} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

const laneAt = (x: number, y: number) =>
  (document.elementsFromPoint(x, y).find((element) => element instanceof HTMLElement && element.dataset.lane) as HTMLElement | undefined)?.dataset.lane as OrderStatus | undefined;

/** Pointer events only: one code path for a mouse, a finger and a pen. Esc puts the card back. */
function useDrag(onDrop: (order: Order, to: OrderStatus) => void) {
  const [active, setActive] = useState<Drag | null>(null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  const start = useCallback(
    (event: ReactPointerEvent<HTMLElement>, order: Order) => {
      if (event.button !== 0 || (event.target as HTMLElement).closest("button")) return;
      const card = event.currentTarget.closest("article")!;
      const box = card.getBoundingClientRect();
      const touch = event.pointerType !== "mouse";
      if (touch) event.preventDefault();
      const from = { x: event.clientX, y: event.clientY };
      const width = Math.min(box.width, 220);
      const grip = { dx: touch ? width / 2 : Math.min(from.x - box.left, width - 12), dy: touch ? 60 : from.y - box.top };
      let last = from;
      let state: Drag | null = null;
      let frame = 0;

      const show = () => {
        state = { order, ...grip, ...last, width, over: laneAt(last.x, last.y) ?? null };
        setActive(state);
      };
      /** Near the top or bottom edge the page moves by itself. */
      const scroll = () => {
        const edge = 72;
        const speed = last.y < edge ? last.y - edge : last.y > innerHeight - edge ? last.y - innerHeight + edge : 0;
        if (speed) {
          scrollBy(0, speed / 5);
          show();
        }
        frame = requestAnimationFrame(scroll);
      };
      const move = (e: PointerEvent) => {
        if (e.pointerId !== event.pointerId) return;
        last = { x: e.clientX, y: e.clientY };
        if (!state) {
          if (Math.hypot(last.x - from.x, last.y - from.y) < DRAG_FROM_PX) return;
          frame = requestAnimationFrame(scroll);
        }
        show();
      };
      const end = (drop: boolean) => {
        stop.current?.();
        if (!state) return;
        // The click that ends a drag must not open the order.
        const swallow = (e: MouseEvent) => (e.preventDefault(), e.stopPropagation());
        window.addEventListener("click", swallow, { capture: true, once: true });
        setTimeout(() => window.removeEventListener("click", swallow, true), 0);
        setActive(null);
        const to = laneAt(last.x, last.y);
        if (drop && to && canMove(order, to)) onDrop(order, to);
      };
      const up = (e: PointerEvent) => e.pointerId === event.pointerId && end(true);
      const cancel = (e: PointerEvent) => e.pointerId === event.pointerId && end(false);
      const key = (e: KeyboardEvent) => e.key === "Escape" && end(false);
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", cancel);
      window.addEventListener("keydown", key);
      stop.current = () => {
        cancelAnimationFrame(frame);
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", cancel);
        window.removeEventListener("keydown", key);
        stop.current = null;
      };
    },
    [onDrop],
  );
  return useMemo(() => ({ active, start }), [active, start]);
}
