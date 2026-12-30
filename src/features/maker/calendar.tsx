"use client";

import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";
import { Button, Message, Segmented, Sheet, TextField } from "@/components/ui";
import { DataError, type CalendarEvent, type Order } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { formatDate } from "@/lib/format";
import { t } from "@/lib/i18n";
import { SelectField } from "./form";
import { addDays, dayPlan, lateDays, mondayOf, waitingForDay, weekdayOf } from "./logic/agenda";
import { orderPath } from "./next-step";
import { Furniture } from "./picture";
import { Page, UndoNote, type Undoable } from "./pieces";
import { Loading, useCabinet } from "./shell";
import { useAction, useNote } from "./use-data";
import { useDrag, type Dragging } from "./use-drag";
import { eventDraft, useShop } from "./use-shop";

const text = t.maker.calendar;
const WEEKS = 3;
/** A day shows so many lines, the rest open with a tap. */
const SHOWN = 2;

type Kind = CalendarEvent["kind"];
type Draft = Omit<CalendarEvent, "id"> & { id?: string };
const TONE: Record<Kind, string> = {
  measure: "border-oak bg-oak-pale",
  delivery: "border-graphite bg-graphite text-paper",
  install: "border-clay bg-clay-pale",
  other: "border-graphite-soft bg-paper-deep",
};
const DONE = "border-line bg-paper text-graphite-soft line-through";
const toneOf = ({ kind, done }: Pick<CalendarEvent, "kind" | "done">) => (done ? DONE : TONE[kind]);

const monthOf = (iso: string) => {
  const name = t.maker.months[Number(iso.slice(5, 7)) - 1]!;
  return name[0]!.toUpperCase() + name.slice(1);
};
const titleOf = (kind: Kind, order: Order | undefined, typed = "") => (order && kind !== "other" ? `${t.maker.eventKinds[kind]}, ${order.number}` : typed.trim());

/** Furniture at one scale for the whole page, but never wider than its column. */
const scaleOf = ({ spec }: Order, room: number, scale = 0.034) => Math.min(scale, room / spec.width);

/** What is dragged: something planned, or work that has no day yet. */
type Dragged = { event: CalendarEvent } | { order: Order; kind: "measure" | "delivery" };

export function MakerCalendar() {
  const { workshop } = useCabinet();
  const { data, error, reload } = useShop();
  const action = useAction();
  const [note, setNote] = useNote<Undoable>();
  const [shift, setShift] = useState(0);
  const [form, setForm] = useState<Draft | null>(null);
  const [choosing, setChoosing] = useState(false);
  const today = data?.today ?? "";
  const { run } = action;

  /** Runs, shows the new state whatever happened, and offers the way back. */
  const act = useCallback(
    (work: () => Promise<Undoable | null>) =>
      void run(async () => {
        try {
          setNote(await work());
        } finally {
          await reload();
        }
      }),
    [run, reload, setNote],
  );
  /** Changes one thing of what is stored now: another window may have changed the rest. */
  const change = useCallback(
    async (id: string, date: string, part: Partial<CalendarEvent>) => {
      const now = (await workshop.listEvents(addDays(date, -400), addDays(date, 400))).find((event) => event.id === id);
      if (!now) throw new DataError("conflict", text.gone);
      return workshop.saveEvent({ ...eventDraft(now), ...part, id });
    },
    [workshop],
  );
  const drop = useCallback(
    (dragged: Dragged, date: string) =>
      act(async () => {
        if ("event" in dragged) {
          const { id, date: from, title } = dragged.event;
          await change(id, from, { date });
          return { text: text.planned(title, formatDate(date)), undo: () => act(async () => (await change(id, date, { date: from }), null)) };
        }
        const { order, kind } = dragged;
        const saved = await workshop.saveEvent({ kind, date, time: null, orderId: order.id, title: titleOf(kind, order), note: "", done: false });
        return { text: text.planned(saved.title, formatDate(date)), undo: () => act(async () => (await workshop.deleteEvent(saved.id), null)) };
      }),
    [act, change, workshop],
  );
  const canDrop = useCallback((dragged: Dragged, date: string) => ("event" in dragged ? dragged.event.date !== date : date >= today), [today]);
  const drag = useDrag<Dragged, string>("day", canDrop, drop);

  if (error && !data) return <Page><Message tone="error">{error}</Message></Page>;
  if (!data) return <Page><Loading /></Page>;
  const { orders, events } = data;
  const from = addDays(mondayOf(today), shift * 7);
  const days = Array.from({ length: WEEKS * 7 }, (_, i) => addDays(from, i));
  const months = [...new Set(days.map(monthOf))];
  const unanswered = orders.filter(({ status }) => status === "new").sort((a, b) => a.customer.preferredDate.localeCompare(b.customer.preferredDate));
  const late = orders.filter((order) => lateDays(order, today) > 0).sort((a, b) => a.customer.preferredDate.localeCompare(b.customer.preferredDate));
  const overdue = events.filter((event) => !event.done && event.date < today);
  const allWaiting = waitingForDay(orders, events, today);
  const waiting = allWaiting.filter(({ order }) => !late.includes(order));
  const blank = (date: string): Draft => ({ kind: orders.length ? "measure" : "other", date, time: null, orderId: null, title: "", note: "", done: false });
  const planFor = ({ order, kind }: { order: Order; kind: "measure" | "delivery" }): void => {
    setChoosing(false);
    setForm({ ...blank(""), kind, orderId: order.id });
  };
  const add = () => setForm(blank(today));
  const empty = !days.some((day) => {
    const plan = dayPlan(day, orders, events);
    return plan.events.length || plan.due.length;
  });

  const lateList =
    late.length || overdue.length ? (
      <div className="grid gap-2">
        {late.map((order) => {
          const plan = allWaiting.find((item) => item.order === order);
          return (
            <div key={order.id} className="flex items-end justify-between gap-3 rounded-md border-l-4 border-clay bg-clay-pale px-3 py-2.5">
              <div className="min-w-0">
                <b className="font-semibold text-danger">{t.maker.desk.late(lateDays(order, today))}</b>
                <Link href={orderPath(order.id)} className="block break-words underline-offset-4 hover:underline">
                  <b className="display text-[1.4rem]">{order.number}</b> {order.customer.name}
                </Link>
                {plan ? (
                  <button type="button" onClick={() => planFor(plan)} className="min-h-11 font-semibold underline underline-offset-4">
                    {text.chooseDay}
                  </button>
                ) : null}
              </div>
              <Furniture small spec={order.spec} selection={order.selection} scale={scaleOf(order, 70, 0.022)} />
            </div>
          );
        })}
        {overdue.map((event) => (
          <button key={event.id} type="button" onClick={() => setForm(event)} className="rounded-md border-l-4 border-clay bg-clay-pale px-3 py-2.5 text-left">
            <b className="font-semibold text-danger">{formatDate(event.date)}</b>
            <span className="block break-words">{event.title}</span>
          </button>
        ))}
      </div>
    ) : null;
  const waitingList = (
    <div className="border-b border-line">
      {waiting.map((item) => {
        const { order, kind } = item;
        return (
          <button
            key={order.id}
            type="button"
            onPointerDown={(event) => event.pointerType === "mouse" && drag.start(event, item)}
            onClick={() => planFor(item)}
            className="flex min-h-18 w-full select-none items-center justify-between gap-2 border-t border-line py-2.5 text-left xl:cursor-grab"
          >
            <span className="min-w-0">
              <b className="display text-[1.3rem]">{order.number}</b>
              <span className="block break-words text-[15px] leading-tight">{t.maker.eventKinds[kind]}<span className="block text-graphite-soft">{order.customer.name}</span></span>
            </span>
            <Furniture small spec={order.spec} selection={order.selection} scale={scaleOf(order, 80, 0.022)} />
          </button>
        );
      })}
    </div>
  );
  const unansweredList = (
    <div className="border-b border-line">
      {unanswered.map((order) => (
        <Link key={order.id} href={orderPath(order.id)} className="flex min-h-18 items-center justify-between gap-2 border-t border-line py-2.5">
          <span className="min-w-0">
            <b className="display text-[1.3rem]">{order.number}</b>
            <span className="block break-words text-[15px] leading-tight text-graphite-soft">{order.customer.name}</span>
          </span>
          <Furniture small spec={order.spec} selection={order.selection} scale={scaleOf(order, 80, 0.022)} />
        </Link>
      ))}
    </div>
  );
  const step = (by: number, sign: string, label: string) => (
    <button type="button" aria-label={label} onClick={() => setShift((now) => now + by)} className="min-h-12 min-w-12 rounded-md border border-graphite text-xl font-semibold">
      <span aria-hidden>{sign}</span>
    </button>
  );
  const day = { orders, events, today, drag, onOpen: setForm };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 px-4 pt-6 sm:px-8 lg:px-10 lg:pt-10">
        <h1 aria-live="polite" className="text-[clamp(2.25rem,11.5vw,3.25rem)] lg:text-poster">{text.title(months[0]!, months[1]?.toLowerCase() ?? null)}</h1>
        <div className="flex gap-1.5 lg:gap-2">
          {step(-1, "‹", text.previous)}
          <button type="button" disabled={shift === 0} onClick={() => setShift(0)} className={cx(shift === 0 && "max-sm:hidden", "min-h-12 rounded-md border border-graphite px-5 font-semibold disabled:border-line disabled:text-graphite-soft")}>
            {t.maker.today}
          </button>
          {step(1, "›", text.next)}
          <span className="hidden lg:block">
            <Button className="min-h-12" onClick={add}>{text.add}</Button>
          </span>
        </div>
      </div>
      {action.error && !form ? <Message tone="error" className="mx-4 mt-4 sm:mx-8 lg:mx-10">{action.error}</Message> : null}
      <p className="mt-5 hidden flex-wrap items-end gap-x-6 gap-y-1 px-10 xl:flex">
        {(["measure", "delivery", "install", "other"] as const).map((kind) => (
          <span key={kind} className="inline-flex items-center gap-2">
            <span className={cx("h-4 w-6 rounded-sm border-l-4", TONE[kind])} />
            {t.maker.eventKinds[kind]}
          </span>
        ))}
        {orders[0] ? (
          <span className="inline-flex items-center gap-2">
            <Furniture small spec={orders[0].spec} selection={orders[0].selection} scale={0.009} />
            {text.due}
          </span>
        ) : null}
      </p>

      <div className="mt-6 hidden grid-cols-[minmax(0,1fr)_15rem] gap-8 px-10 pb-16 xl:grid">
        <div>
          <div aria-hidden className="grid grid-cols-7 text-graphite-soft">
            {t.maker.weekdays.map((name) => (
              <span key={name} className="pb-2">{name}</span>
            ))}
          </div>
          <ol className="grid grid-cols-7 border-l border-t border-line">
            {days.map((date) => (
              <DayCell key={date} date={date} {...day} first={!orders.length && !events.length} onAdd={() => setForm(blank(date))} />
            ))}
          </ol>
        </div>
        <aside className="grid content-start gap-7">
          {lateList ? (
            <section>
              <h2 className="mb-3 text-[1.6rem]">{text.late}</h2>
              {lateList}
            </section>
          ) : null}
          <section>
            <h2 className="mb-1 text-[1.6rem]">{orders.length ? text.waiting : text.nothingYet}</h2>
            <p className="mb-3 text-[15px] leading-tight text-graphite-soft">{waiting.length ? text.waitingHint : orders.length ? text.noWaiting : text.emptyText}</p>
            {waiting.length ? waitingList : null}
          </section>
          {unanswered.length ? (
            <section>
              <h2 className="mb-3 text-[1.6rem]">{text.unanswered}</h2>
              {unansweredList}
            </section>
          ) : null}
        </aside>
      </div>

      <div className="mt-4 px-4 pb-24 sm:px-8 lg:px-10 lg:pb-16 xl:hidden">
        {shift === 0 ? lateList : null}
        {waiting.length || unanswered.length ? (
          <div className="mt-2 flex gap-2">
            {waiting.length ? (
              <button type="button" aria-expanded={choosing} onClick={() => setChoosing(!choosing)} className="min-h-13 grow basis-0 rounded-md bg-paper-deep px-3 py-2 text-left font-semibold leading-tight underline underline-offset-4">
                {text.waitingCount(waiting.length)}
              </button>
            ) : null}
            {unanswered.length ? (
              <Link href="/usta/buyurtmalar" className="flex min-h-13 grow basis-0 items-center rounded-md bg-paper-deep px-3 py-2 font-semibold leading-tight underline underline-offset-4">
                {text.answerCount(unanswered.length)}
              </Link>
            ) : null}
          </div>
        ) : null}
        {choosing && waiting.length ? <div className="mt-2">{waitingList}</div> : null}
        {empty ? (
          <div className="mt-6 max-w-xl">
            <h2 className="text-head">{orders.length || events.length ? text.emptyTitle : text.nothingYet}</h2>
            <p className="mt-2 text-graphite-soft">{text.emptyText}</p>
            <ol className="mt-5 border-b border-line">
              {days.filter((date) => date >= today).slice(0, 7).map((date) => (
                <li key={date} className={cx("border-t", date === today ? "border-t-3 border-graphite" : "border-line")}>
                  <button type="button" aria-label={text.addOn(formatDate(date))} onClick={() => setForm(blank(date))} className="grid min-h-14 w-full grid-cols-[3rem_minmax(0,1fr)_auto] items-center text-left">
                    <span className="display text-[1.75rem]">{Number(date.slice(8))}</span>
                    <span className="text-graphite-soft">{date === today ? text.today : t.maker.weekdays[weekdayOf(date)]}</span>
                    <span aria-hidden className="grid size-11 place-items-center text-2xl">+</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        ) : (
          <DayList days={days} {...day} />
        )}
        <div className="fixed inset-x-0 bottom-16 z-20 border-t border-line bg-paper px-4 py-2.5 sm:px-8 lg:hidden">
          <Button className="min-h-13 w-full text-lg" onClick={add}>{text.add}</Button>
        </div>
      </div>

      {drag.active ? <Ghost {...drag.active} /> : null}
      {form ? (
        <EventForm
          key={form.id ?? `${form.orderId}-${form.date}`}
          draft={form}
          orders={orders}
          busy={action.busy}
          error={action.error}
          onClose={() => setForm(null)}
          onSave={(draft) =>
            act(async () => {
              const { id, ...rest } = draft;
              const saved = id ? await change(id, form.date, rest) : await workshop.saveEvent(rest);
              setForm(null);
              return { text: text.planned(saved.title, formatDate(saved.date)) };
            })
          }
          onRemove={(draft) =>
            act(async () => {
              const { id, ...rest } = draft;
              await workshop.deleteEvent(id!);
              setForm(null);
              return { text: text.removed(rest.title), undo: () => act(async () => (await workshop.saveEvent(rest), null)) };
            })
          }
        />
      ) : null}
      <UndoNote note={note} className="fixed inset-x-4 bottom-36 z-30 lg:inset-x-auto lg:bottom-8 lg:right-10" />
    </>
  );
}

interface DayProps {
  orders: Order[];
  events: CalendarEvent[];
  today: string;
  drag: Dragging<Dragged, string>;
  onOpen: (event: CalendarEvent) => void;
}

const whoOf = (event: CalendarEvent, orders: Order[]) => {
  const order = orders.find(({ id }) => id === event.orderId);
  return event.kind === "other" || !order ? { number: "", name: event.title } : { number: order.number, name: order.customer.name };
};

/** One square of the month. The whole square takes what is dropped on it. */
function DayCell({ date, orders, events, today, drag, onOpen, onAdd, first }: DayProps & { date: string; onAdd: () => void; first: boolean }) {
  const [all, setAll] = useState(false);
  const { events: planned, due } = dayPlan(date, orders, events);
  const waiting = due.filter((order) => !lateDays(order, today));
  const past = date < today;
  const over = drag.active?.over === date;
  const shown = all ? planned : planned.slice(0, SHOWN);
  const weekday = t.maker.weekdays[weekdayOf(date)]!;
  return (
    <li
      data-day={date}
      aria-label={text.dayLabel(formatDate(date), weekday, planned.length + waiting.length)}
      className={cx(
        "group relative flex min-h-48 min-w-0 flex-col border-b border-r border-line p-2",
        over ? "bg-oak-pale outline-2 -outline-offset-2 outline-graphite" : date === today ? "bg-white outline-3 -outline-offset-1 outline-graphite" : past && "bg-paper-deep/60",
      )}
    >
      <div className="flex items-start justify-between">
        <span className={cx("display text-[1.75rem]", past && "text-graphite-soft")}>
          {Number(date.slice(8))}
          {date.endsWith("-01") ? <span className="ml-1 text-[1.1rem]">{t.maker.monthsShort[Number(date.slice(5, 7)) - 1]}</span> : null}
        </span>
        {past ? null : (
          <button
            type="button"
            aria-label={text.addOn(formatDate(date))}
            onClick={onAdd}
            className="-mr-1 -mt-1 grid size-9 place-items-center rounded-md text-xl leading-none text-graphite-soft opacity-0 hover:bg-paper-deep focus-visible:opacity-100 group-hover:opacity-100"
          >
            <span aria-hidden>+</span>
          </button>
        )}
      </div>
      {first && date === today ? (
        <button type="button" onClick={onAdd} className="mt-2 grow rounded-md border-2 border-dashed border-graphite-soft px-2 text-[15px] font-semibold leading-tight hover:bg-oak-pale">
          {text.first}
        </button>
      ) : null}
      <div className="mt-1.5 grid grid-cols-[minmax(0,1fr)] gap-1.5">
        {shown.map((event) => (
          <button
            key={event.id}
            type="button"
            data-event={event.id}
            onPointerDown={(e) => e.pointerType === "mouse" && drag.start(e, { event })}
            onClick={() => onOpen(event)}
            title={[event.time, t.maker.eventKinds[event.kind], whoOf(event, orders).number, whoOf(event, orders).name].filter(Boolean).join(" ")}
            className={cx("block w-full cursor-grab select-none rounded-sm border-l-4 px-1.5 py-1 text-left text-sm leading-tight", toneOf(event))}
          >
            <b className="block truncate font-semibold">{[event.time, whoOf(event, orders).number].filter(Boolean).join(" ") || t.maker.eventKinds[event.kind]}</b>
            <span className="block truncate">{whoOf(event, orders).number ? t.maker.eventKinds[event.kind] : event.title}</span>
          </button>
        ))}
        {planned.length > SHOWN ? (
          <button type="button" onClick={() => setAll(!all)} className="min-h-9 text-left text-[15px] font-semibold underline underline-offset-4">
            {all ? text.less : text.more(planned.length - SHOWN)}
          </button>
        ) : null}
      </div>
      {waiting.length ? (
        <div className="mt-auto grid gap-3 pt-3">
          {waiting.map((order) => (
            <Link key={order.id} href={orderPath(order.id)} draggable={false} aria-label={`${text.due}: ${order.number}, ${order.customer.name}`} className="grid gap-1 underline-offset-4 hover:underline">
              <Furniture small spec={order.spec} selection={order.selection} scale={scaleOf(order, 100)} />
              <b className="display text-[1.2rem]">{order.number}</b>
            </Link>
          ))}
        </div>
      ) : null}
    </li>
  );
}

/** Phone and tablet: only days with work, big enough for a thumb. */
function DayList({ days, orders, events, today, onOpen }: DayProps & { days: string[] }) {
  const filled = days
    .map((date) => {
      const plan = dayPlan(date, orders, events);
      return { date, events: plan.events, due: plan.due.filter((order) => !lateDays(order, today)) };
    })
    .filter(({ date, events: planned, due }) => date >= today || planned.length > 0 || due.length > 0)
    .filter(({ date, events: planned, due }) => date === today || planned.length > 0 || due.length > 0);
  return (
    <div>
      {filled.map(({ date, events: planned, due }, i) => (
        <section key={date} data-day={date}>
          {i === 0 || monthOf(filled[i - 1]!.date) !== monthOf(date) ? <h2 className="mb-2 mt-7 text-head">{monthOf(date)}</h2> : null}
          <div className={cx("grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3 border-t py-4", date === today ? "border-t-3 border-graphite" : "border-line")}>
            <h3>
              <span className="display block text-[2.5rem]">{Number(date.slice(8))}</span>
              <span className="block font-sans text-base font-normal tracking-normal text-graphite-soft">{date === today ? text.today : t.maker.weekdays[weekdayOf(date)]}</span>
            </h3>
            <div className="grid content-start gap-2">
              {planned.map((event) => (
                <button key={event.id} type="button" onClick={() => onOpen(event)} className={cx("min-h-14 rounded-md border-l-4 px-3 py-2.5 text-left", toneOf(event))}>
                  <b className="display mr-1.5 text-[1.5rem]">{event.time ?? t.maker.eventKinds[event.kind]}</b>
                  {event.time ? <span className="font-semibold">{t.maker.eventKinds[event.kind]}</span> : null}
                  <span className="block break-words">
                    {whoOf(event, orders).number ? <b className="font-semibold">{whoOf(event, orders).number} </b> : null}
                    {whoOf(event, orders).name}
                  </span>
                </button>
              ))}
              {due.map((order) => (
                <Link key={order.id} href={orderPath(order.id)} className="flex items-end justify-between gap-3">
                  <span className="min-w-0">
                    <b className="display text-[1.4rem]">{order.number}</b>
                    <span className="block break-words">{order.customer.name}</span>
                    <span className="block text-graphite-soft">{text.due.toLowerCase()}</span>
                  </span>
                  <Furniture small spec={order.spec} selection={order.selection} scale={scaleOf(order, 110)} />
                </Link>
              ))}
              {!planned.length && !due.length ? <p className="self-center text-graphite-soft">{t.maker.desk.free}</p> : null}
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}

function Ghost({ item, x, y, dx, dy, width }: { item: Dragged; x: number; y: number; dx: number; dy: number; width: number }) {
  const kind = "event" in item ? item.event.kind : item.kind;
  return (
    <div aria-hidden className="pointer-events-none fixed left-0 top-0 z-40" style={{ width: Math.min(width, 170), transform: `translate(${x - Math.min(dx, 150)}px, ${y - dy}px) rotate(-2deg)` }}>
      <div className={cx("rounded-sm border-l-4 px-2 py-2 text-[15px] leading-tight shadow-[0_22px_44px_rgb(23_25_28/0.34)]", TONE[kind])}>
        {t.maker.eventKinds[kind]}
        <b className="block font-semibold">{"event" in item ? item.event.title : item.order.number}</b>
      </div>
    </div>
  );
}

interface EventFormProps {
  draft: Draft;
  orders: Order[];
  busy: boolean;
  error: string | null;
  onSave: (draft: Draft) => void;
  onRemove: (draft: Draft) => void;
  onClose: () => void;
}

function EventForm({ draft, orders, busy, error, onSave, onRemove, onClose }: EventFormProps) {
  const [form, setForm] = useState(draft);
  const [tried, setTried] = useState(false);
  const order = orders.find(({ id }) => id === form.orderId);
  const own = form.kind === "other" || !order;
  // A name the program made is made again; one that was typed stays.
  const generated = orders.some((other) => (["measure", "delivery", "install"] as const).some((kind) => form.title === titleOf(kind, other)));
  const title = own ? (generated ? "" : form.title) : titleOf(form.kind, order);
  const open = orders.filter(({ id, status }) => status !== "installed" || id === draft.orderId);
  const set = (part: Partial<Draft>) => setForm((now) => ({ ...now, ...part }));
  const send = (part: Partial<Draft> = {}) => {
    setTried(true);
    if (form.date && title.trim()) onSave({ ...form, title: title.trim(), note: form.note.trim(), ...part });
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    send();
  };
  return (
    <Sheet open onClose={onClose} title={draft.id ? text.editTitle : text.addTitle}>
      <form onSubmit={submit} noValidate className="grid gap-5 px-4 pb-6 sm:px-5">
        <Segmented
          label={text.kind}
          options={(["measure", "delivery", "install", "other"] as const).map((value) => ({ value, label: t.maker.eventKinds[value] }))}
          value={form.kind}
          onChange={(kind) => set({ kind })}
        />
        <SelectField label={text.order} value={form.orderId ?? ""} onChange={(event) => set({ orderId: event.target.value || null })}>
          <option value="">{text.noOrder}</option>
          {open.map(({ id, number, customer }) => (
            <option key={id} value={id}>
              {number}, {customer.name}
            </option>
          ))}
        </SelectField>
        {own ? (
          <TextField label={form.kind === "other" ? text.whatTitle : text.whoTitle} hint={form.kind === "other" ? text.whatHint : text.whoHint} maxLength={120} value={title} error={tried && !title.trim() ? text.needKind : null} onChange={(event) => set({ title: event.target.value })} />
        ) : null}
        <div className="grid grid-cols-2 gap-4">
          <TextField label={text.date} type="date" value={form.date} error={tried && !form.date ? text.needDate : null} onChange={(event) => set({ date: event.target.value })} />
          <TextField label={text.time} type="time" hint={text.timeHint} value={form.time ?? ""} onChange={(event) => set({ time: event.target.value || null })} />
        </div>
        <TextField label={text.note} maxLength={500} value={form.note} onChange={(event) => set({ note: event.target.value })} />
        {order ? (
          <p className="text-graphite-soft">
            {order.customer.address}.{" "}
            <Link href={orderPath(order.id)} className="font-semibold text-graphite underline underline-offset-4">
              {t.maker.order.heading(order.number)}
            </Link>
          </p>
        ) : null}
        {error ? <Message tone="error">{error}</Message> : null}
        <Button type="submit" disabled={busy} className="min-h-14 w-full text-lg">{text.save}</Button>
        {draft.id ? (
          <div className="flex flex-wrap justify-between gap-2">
            <Button tone="secondary" disabled={busy} onClick={() => send({ done: !draft.done })}>{draft.done ? text.notDone : text.done}</Button>
            <Button tone="quiet" disabled={busy} onClick={() => onRemove(draft)}>{text.remove}</Button>
          </div>
        ) : null}
      </form>
    </Sheet>
  );
}

