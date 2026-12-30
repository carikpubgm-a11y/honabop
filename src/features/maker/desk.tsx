"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Button, ButtonLink, Message } from "@/components/ui";
import { samples } from "@/content/samples";
import { TelegramNudge } from "@/features/telegram/TelegramNudge";
import type { CalendarEvent, Order, OrderStatus } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { formatDate, formatNumber, formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";
import { addDays, dayPlan, lateDays, shopFloor, todaysTasks, weekdayOf, type Task } from "./logic/agenda";
import { moveOrder } from "./logic/board";
import { batchOf, blockedBy } from "./batch-work";
import { nextStepOf, orderPath, type NextStep } from "./next-step";
import { Furniture } from "./picture";
import { NOTE_PLACE, Price, UndoNote, type Undoable } from "./pieces";
import { addSamples, isSampleOrder, removeSamples } from "./samples";
import { Loading, useCabinet } from "./shell";
import { useAction, useNote } from "./use-data";
import { eventDraft, useShop } from "./use-shop";

const text = t.maker.desk;

const FLOOR = "radial-gradient(ellipse 60% 75% at 38% 30%, #4a4a48 0%, #2b2d2f 48%, #17191c 100%)";
/** The light falls on the furniture, wherever it stands. */
const FLOOR_LOW = "radial-gradient(ellipse 52% 90% at 62% 40%, #4a4a48 0%, #2b2d2f 48%, #17191c 100%)";
const EDGE = "px-4 sm:px-8 lg:px-10";

/** The first screen of the day: what stands in the shop and what to do now. */
export function MakerDesk() {
  const { data, error, reload } = useShop();
  if (error && !data) return <Message tone="error" className="m-4 lg:m-10">{error}</Message>;
  if (!data) return <div className={EDGE}><Loading /></div>;
  return data.orders.length || data.events.some((event) => !event.done && event.date >= data.today) ? (
    <Desk {...data} reload={reload} />
  ) : (
    <EmptyShop onChange={reload} />
  );
}

interface DeskProps {
  orders: Order[];
  events: CalendarEvent[];
  today: string;
  reload: () => Promise<void>;
}

function Desk({ orders, events, today, reload }: DeskProps) {
  const { repo, workshop, maker } = useCabinet();
  const { busy, error, run } = useAction();
  const [note, setNote] = useNote<Undoable>();
  const tasks = useMemo(() => todaysTasks(orders, events, today), [orders, events, today]);
  const floor = useMemo(() => shopFloor(orders, tasks), [orders, tasks]);
  /** One or two pieces would stand in an empty hall: the hall gets lower and the work comes up. */
  const few = floor.length < 3;
  const late = tasks.filter(({ kind }) => kind === "late").length;
  const sampleCount = orders.filter(isSampleOrder).length;

  /** Runs, shows the new state whatever happened, and offers the way back. */
  const act = (action: () => Promise<Undoable | null>) =>
    void run(async () => {
      try {
        setNote(await action());
      } finally {
        await reload();
      }
    });
  const move = (order: Order, to: OrderStatus) =>
    act(async () => {
      await moveOrder(repo, order.id, order.status, to);
      return {
        text: t.maker.moved(order.number, t.maker.statuses[to]),
        undo: () =>
          act(async () => {
            await moveOrder(repo, order.id, to, order.status);
            return null;
          }),
      };
    });
  const finish = (event: CalendarEvent) =>
    act(async () => {
      await workshop.saveEvent({ ...eventDraft(event), id: event.id, done: true });
      return {
        text: text.eventDone(event.title),
        undo: () =>
          act(async () => {
            await workshop.saveEvent({ ...eventDraft(event), id: event.id, done: false });
            return null;
          }),
      };
    });

  return (
    <>
      <section
        data-scene={few ? "low" : "full"}
        className={cx(
          "relative overflow-hidden bg-graphite-deep text-paper",
          few ? "py-4 [--k:0.04] sm:pt-6 lg:py-7 lg:[--k:0.074] xl:[--k:0.095]" : "pb-5 pt-5 [--k:0.057] sm:pt-10 lg:pb-8 lg:[--k:0.107]",
        )}
        style={{ backgroundImage: few ? FLOOR_LOW : FLOOR }}
      >
        <div aria-hidden className={cx("absolute inset-x-0 bottom-0 bg-[linear-gradient(#3b3733,#211f1e)]", few ? "h-7 lg:h-12" : "h-24 lg:h-[8.8rem]")} />
        <div className={cx("relative", few && (floor.length > 1 ? "xl:flex xl:items-stretch" : "lg:flex lg:items-stretch"))}>
          <div className={cx("grid", EDGE, few ? cx("mb-3 content-start gap-1 lg:mb-5 lg:gap-2.5 xl:mb-0 xl:shrink-0 xl:pr-0", floor.length > 1 ? "xl:w-92" : "lg:mb-0 lg:shrink-0 lg:pr-0") : "mb-5 gap-1.5 lg:mb-10 lg:gap-4")}>
            <h1 className={few ? "text-[clamp(1.9rem,9vw,2.25rem)] lg:text-[3.5rem]" : "text-[clamp(2rem,10.4vw,2.5rem)] lg:text-poster"}>{text.heading(formatDate(today), t.maker.weekdays[weekdayOf(today)]!)}</h1>
            <p className="text-paper/85 lg:text-lg">
              {text.summary(tasks.length)} {late ? text.summaryLate(late) : null}
            </p>
          </div>
          {floor.length ? <Floor orders={floor} tasks={tasks} few={few} /> : null}
        </div>
      </section>
      <div className={cx("grid grid-cols-[minmax(0,1fr)] gap-12 py-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:gap-16 lg:py-12", EDGE)}>
        <section>
          <h2 className="text-head">{text.tasks}</h2>
          {error ? <Message tone="error" className="mt-4">{error}</Message> : null}
          {tasks.length ? (
            <div className="mt-3 border-b border-line lg:mt-4">
              {tasks.map((task, i) => (
                <TaskRow key={`${task.kind}-${task.event?.id ?? task.orders[0]?.id}`} task={task} first={i === 0} busy={busy} onMove={move} onFinish={finish} />
              ))}
            </div>
          ) : (
            <p className="mt-4 max-w-xl text-graphite-soft">{text.noTasks}</p>
          )}
          {sampleCount ? (
            <p className="mt-6 flex flex-wrap items-center gap-x-3 text-graphite-soft">
              {text.samples.here(sampleCount)}
              <button type="button" disabled={busy} onClick={() => act(async () => (await removeSamples(), { text: text.samples.removed }))} className="min-h-11 font-semibold text-graphite underline decoration-line decoration-2 underline-offset-4">
                {text.samples.remove}
              </button>
            </p>
          ) : null}
          <TelegramNudge makerId={maker.id} />
        </section>
        <Week orders={orders} events={events} today={today} />
      </div>
      <UndoNote note={note} className={NOTE_PLACE} />
    </>
  );
}

/** What the tag over a piece of furniture says, loudest first. */
function tagOf(order: Order, task: Task | undefined): { text: string; short?: string; tone: "late" | "hot" | "calm" } {
  if (task?.kind === "late") return { text: text.late(task.daysLate!), tone: "late" };
  if (task?.event) return { text: text.tags.at(task.event.time ?? t.maker.today, t.maker.eventKinds[task.event.kind]), tone: "hot" };
  if (order.status === "new") return { text: text.tags.new, tone: "hot" };
  if (task?.kind === "measure") return { text: text.tags.measure, tone: "hot" };
  if (order.status === "accepted") return order.siteMeasured ? { text: text.tags.ready, short: text.tags.readyShort, tone: "calm" } : { text: text.tags.measure, tone: "calm" };
  return { text: t.maker.statuses[order.status], tone: "calm" };
}

/** All open work on one floor and at one scale, so sizes can be compared by eye. */
function Floor({ orders, tasks, few }: { orders: Order[]; tasks: Task[]; few: boolean }) {
  const row = useRef<HTMLDivElement>(null);
  /** Pieces that stand past the right edge. */
  const [hidden, setHidden] = useState(0);
  useEffect(() => {
    const element = row.current;
    if (!element) return;
    const count = () => {
      const edge = element.getBoundingClientRect().right;
      setHidden([...element.querySelectorAll("li")].filter((item) => item.getBoundingClientRect().right > edge + 24).length);
    };
    const size = new ResizeObserver(count);
    size.observe(element);
    element.addEventListener("scroll", count, { passive: true });
    return () => {
      size.disconnect();
      element.removeEventListener("scroll", count);
    };
  }, [orders]);
  const wide = orders.reduce((sum, { spec }) => sum + spec.width, 0);
  return (
    <div
      className={cx("relative", few && "min-w-0 [--room:var(--room-phone)] lg:[--room:var(--room-desk)]", few && (orders.length > 1 ? "xl:grow" : "lg:grow"))}
      // Two wide kitchens must not push each other out: one scale for both, small enough.
      style={few ? ({ "--room-phone": (orders.length > 1 ? 164 : 220) / wide, "--room-desk": 410 / wide } as CSSProperties) : undefined}
    >
      {hidden && !few ? (
        <div aria-hidden>
          <span className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-linear-to-l from-graphite-deep to-transparent lg:w-28" />
          <button
            type="button"
            tabIndex={-1}
            onClick={() => row.current?.scrollBy({ left: row.current.clientWidth * 0.7, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
            className="absolute -top-24 right-10 z-10 hidden min-h-11 whitespace-nowrap rounded-md border border-paper/60 px-4 font-semibold text-paper hover:border-paper lg:block"
          >
            {text.moreOnFloor(hidden)} →
          </button>
        </div>
      ) : null}
      <div ref={row} className="overflow-x-auto [scrollbar-width:none]" role="group" aria-label={text.floorLabel} tabIndex={0}>
        <ul className={cx("flex min-w-max items-end", EDGE, few && "gap-x-4 lg:gap-x-10", few && (orders.length > 1 ? "xl:justify-end" : "lg:justify-center"))}>
          {orders.map((order) => {
            const tag = tagOf(order, tasks.find((task) => task.orders.includes(order)));
            const { quote, spec, customer, number } = order;
            const label = (
              <span className={cx("inline-block rounded-sm py-1 text-[15px] font-semibold leading-tight", few ? "lg:whitespace-nowrap" : "mb-3 whitespace-nowrap lg:mb-4", (!few || tag.tone !== "calm") && "px-2", tag.tone === "late" ? "bg-clay text-graphite-deep" : tag.tone === "hot" ? "bg-paper text-graphite" : "font-medium text-paper/80")}>
                {few && orders.length > 1 && tag.short ? (
                  <>
                    <span className="lg:hidden">{tag.short}</span>
                    <span className="hidden lg:inline">{tag.text}</span>
                  </>
                ) : (
                  tag.text
                )}
              </span>
            );
            const size = `${formatNumber(spec.width)} × ${formatNumber(spec.height)}`;
            const price = (
              <span className="sr-only">
                {t.maker.prices.amount}: {formatSom(quote.total)}
                {quote.isSample ? `, ${t.common.samplePrice}` : ""}
              </span>
            );
            if (few)
              return (
                <li key={order.id}>
                  <Link href={orderPath(order.id)} className="group flex items-end gap-2.5 focus-visible:outline-paper lg:gap-5">
                    {/* On the floor, not on its edge. */}
                    <span className="pb-1 lg:pb-2">
                      <Furniture spec={spec} selection={order.selection} scale="min(var(--k), var(--room))" shadow="dark" />
                    </span>
                    <span className={cx("grid justify-items-start pb-3 lg:pb-6", orders.length > 1 && "max-w-22 lg:max-w-none")}>
                      {/* On a phone the numbers of two pieces stand on one line, however long the tags are. */}
                      <span className={cx("order-1 mt-1 lg:order-none lg:mt-0", orders.length > 1 && "max-lg:min-h-7")}>{label}</span>
                      <span className="display mt-1.5 block text-[1.75rem] text-paper underline-offset-8 group-hover:underline lg:mt-2.5 lg:text-[2rem]">{number}</span>
                      {/* Two of them on a phone: the work under the scene says the names. */}
                      <span className={cx("max-w-[12rem] truncate text-paper/85", orders.length > 1 && "hidden lg:block")}>{customer.name}</span>
                      <span className="hidden text-sm tabular-nums text-paper/65 lg:block">{size}</span>
                      {price}
                    </span>
                  </Link>
                </li>
              );
            return (
              <li key={order.id} className="px-2.5 first:pl-0 sm:px-5">
                <Link href={orderPath(order.id)} className="group grid justify-items-center focus-visible:outline-paper">
                  {label}
                  <Furniture spec={spec} selection={order.selection} scale="var(--k)" shadow="dark" />
                  <span className="relative -mx-5 block w-[calc(100%+2.5rem)] pt-3.5 text-center lg:pt-5">
                    <span className="display block text-[1.75rem] text-paper underline-offset-8 group-hover:underline lg:text-[2rem]">{number}</span>
                    <span className="mx-auto mt-1 block max-w-[13rem] truncate text-paper/85">{customer.name}</span>
                    <span className="hidden text-sm tabular-nums text-paper/65 lg:block">{size}</span>
                    {price}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

interface TaskRowProps {
  task: Task;
  first: boolean;
  busy: boolean;
  onMove: (order: Order, to: OrderStatus) => void;
  onFinish: (event: CalendarEvent) => void;
}

function TaskRow({ task, first, busy, onMove, onFinish }: TaskRowProps) {
  const order = task.orders[0];
  const { title, details, late, action } = describe(task);
  const tone = first ? "primary" : "secondary";
  const look = "min-h-13 w-full sm:w-auto sm:min-w-44";
  return (
    <div className={cx("grid items-center gap-x-6 gap-y-3 border-t border-line py-4 sm:grid-cols-[minmax(0,1fr)_auto] lg:py-5", late && "border-t-3 border-clay")}>
      <div className="min-w-0">
        <p className="flex flex-wrap items-baseline gap-x-3">
          <span className="display text-[1.75rem]">{title}</span>
          <span className="display text-[1.35rem] text-graphite-soft">{task.orders.map(({ number }) => number).join(", ")}</span>
        </p>
        <p className={cx("mt-1 break-words", late ? "font-medium text-danger" : "text-graphite-soft")}>{details}</p>
        {task.kind === "answer" && order ? <Price amount={order.quote.total} sample={order.quote.isSample} className="mt-1 font-semibold" /> : null}
      </div>
      {action.kind === "open" ? (
        <ButtonLink tone={tone} href={action.href} className={look}>
          {action.label}
        </ButtonLink>
      ) : action.kind === "move" ? (
        <Button tone={tone} disabled={busy} className={look} onClick={() => onMove(order!, action.to)}>
          {action.label}
        </Button>
      ) : (
        <Button tone={tone} disabled={busy} className={look} onClick={() => onFinish(task.event!)}>
          {action.label}
        </Button>
      )}
    </div>
  );
}

/** How many sheets joint cutting saves, counted by the same plan the cutting page draws. */
function Together({ orders }: { orders: Order[] }) {
  const { maker } = useCabinet();
  const rules = maker.hardwareRules;
  const stamp = JSON.stringify([orders.map(({ id, spec, selection, cutRules }) => [id, spec, selection, cutRules]), rules]);
  const batch = useMemo(() => {
    const usable = orders.filter((order) => blockedBy(order, rules) === null);
    return usable.length > 1 ? batchOf(usable, rules) : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stamp]);
  return (
    <>
      {text.togetherText(orders.length)} {batch && batch.joined < batch.alone ? text.togetherSaves(batch.alone, batch.joined) : null}
    </>
  );
}

type Action = Exclude<NextStep, null> | { kind: "finish"; label: string };

function describe(task: Task): { title: string; details: ReactNode; late?: boolean; action: Action } {
  const order = task.orders[0]!;
  const planDay = { kind: "open", href: "/usta/kalendar", label: text.actions.planDay, title: "" } as const;
  if (task.kind === "cut" && task.orders.length > 1)
    return {
      title: text.titles.together,
      details: <Together orders={task.orders} />,
      action: { kind: "open", href: "/usta/kesish", label: text.actions.ready, title: "" },
    };
  if (task.event) {
    const { event } = task;
    const kind = t.maker.eventKinds[event.kind];
    const title = event.time ? text.tags.at(event.time, event.kind === "other" ? event.title : kind) : event.kind === "other" ? event.title : kind;
    if (!order) return { title, details: [event.kind === "other" ? "" : event.title, event.note].filter(Boolean).join(". "), action: { kind: "finish", label: text.actions.done } };
    const next = nextStepOf(order);
    // The button does what the visit is for; any other visit is simply ticked off.
    const fits =
      (event.kind === "measure" && order.status === "accepted" && !order.siteMeasured) ||
      (event.kind === "delivery" && (order.status === "assembled" || order.status === "delivering")) ||
      (event.kind === "install" && order.status === "delivering");
    return { title, details: `${order.customer.name}, ${order.customer.address}`, action: fits && next ? next : { kind: "finish", label: text.actions.done } };
  }
  const next = nextStepOf(order) ?? planDay;
  if (task.kind === "late")
    return { title: next.title, late: true, details: `${text.lateText(order.customer.name, formatDate(order.customer.preferredDate))} ${text.late(task.daysLate!)}.`, action: next };
  if (task.kind === "measure" || task.kind === "deliver")
    return {
      title: task.kind === "measure" ? text.titles.planMeasure : text.titles.planDelivery,
      details: `${order.customer.name}, ${order.customer.address}`,
      action: planDay,
    };
  return { title: next.title, details: <>{order.customer.name}, <span className="whitespace-nowrap">{formatNumber(order.spec.width)} × {formatNumber(order.spec.height)} mm</span></>, action: next };
}

function Week({ orders, events, today }: Omit<DeskProps, "reload">) {
  const nameOf = (event: CalendarEvent) => {
    const order = orders.find(({ id }) => id === event.orderId);
    return order ? `${t.maker.eventKinds[event.kind].toLowerCase()}, ${order.number}, ${order.customer.name}` : event.title;
  };
  const open = orders.filter(({ status }) => status !== "installed");
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((day) => {
    const plan = dayPlan(day, orders, events);
    const lines = [
      ...plan.events.map((event) => ({ key: event.id, done: event.done, line: `${event.time ? `${event.time} ` : ""}${nameOf(event)}` })),
      ...plan.due.filter((order) => !lateDays(order, today)).map((order) => ({ key: order.id, done: false, line: text.due(order.number) })),
    ];
    return { day, lines };
  });
  return (
    <section>
      <h2 className="text-head">
        <Link href="/usta/kalendar" className="underline-offset-8 hover:underline">
          {text.week}
        </Link>
      </h2>
      <div className="mt-4 border-b border-line">
        {/* Seven times "nothing" would be the loudest thing on the page. */}
        {days.every(({ lines }) => !lines.length) ? (
          <p className="border-t-3 border-graphite py-4 text-graphite-soft">
            {text.freeWeek}{" "}
            <Link href="/usta/kalendar" className="whitespace-nowrap font-semibold text-graphite underline decoration-line decoration-2 underline-offset-4">
              {text.actions.planDay}
            </Link>
          </p>
        ) : days.map(({ day, lines }, i) => {
          return (
            <div key={day} className={cx("grid min-h-13 grid-cols-[2rem_3rem_minmax(0,1fr)] items-baseline gap-2 border-t border-line py-3", i === 0 && "border-t-3 border-graphite")}>
              <span className="display text-[1.6rem]">{Number(day.slice(8))}</span>
              <span className="text-graphite-soft">{t.maker.weekdaysShort[weekdayOf(day)]}</span>
              <span className="grid gap-1 break-words">
                {lines.length ? (
                  lines.map(({ key, line, done }) => (
                    <span key={key} className={done ? "text-graphite-soft line-through" : undefined}>
                      {line}
                    </span>
                  ))
                ) : (
                  <span className="text-graphite-soft">{text.free}</span>
                )}
              </span>
            </div>
          );
        })}
      </div>
      {open.length ? (
        <dl className="mt-8">
          <dt className="display text-[1.35rem]">{text.openTotal}</dt>
          <dd className="mt-1 flex flex-wrap items-baseline gap-x-2">
            <span className="text-graphite-soft">{text.openCount(open.length)}</span>
            <Price amount={open.reduce((sum, { quote }) => sum + quote.total, 0)} sample={open.some(({ quote }) => quote.isSample)} className="font-semibold" />
          </dd>
        </dl>
      ) : null}
    </section>
  );
}

function EmptyShop({ onChange }: { onChange: () => Promise<void> }) {
  const { repo, maker } = useCabinet();
  const { busy, error, run } = useAction();
  const demo = repo.mode === "demo";
  const { spec, selection } = samples[0]!;
  const confirmed = { prices: maker.priceList.confirmed, rules: maker.hardwareRules?.confirmed ?? false };
  const steps = [
    { ...(confirmed.prices ? text.empty.steps.pricesDone : text.empty.steps.prices), href: "/usta/narxlar" },
    { ...(confirmed.rules ? text.empty.steps.rulesDone : text.empty.steps.rules), href: "/usta/qoidalar" },
    { ...text.empty.steps.share, href: "/usta/havola" },
  ];
  return (
    <>
      <section
        className="relative overflow-hidden bg-graphite-deep text-paper [--k:0.083] lg:[--k:0.185]"
        style={{ backgroundImage: "radial-gradient(ellipse 60% 75% at 70% 40%, #4a4a48 0%, #2b2d2f 48%, #17191c 100%)" }}
      >
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-20 bg-[linear-gradient(#3b3733,#211f1e)]" />
        <div className={cx("relative grid gap-7 pt-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-10 lg:pt-14", EDGE)}>
          <div className="max-w-xl">
            <h1 className="text-poster">{text.empty.title}</h1>
            <p className="mt-4 text-paper/85 lg:mt-5 lg:text-lg">{demo ? text.empty.demoText : text.empty.text}</p>
            <div className="mt-5 grid gap-2.5 sm:flex sm:flex-wrap lg:mt-7 lg:gap-3">
              {demo ? (
                <>
                  <ButtonLink href="/demo" className="min-h-13">{text.empty.order}</ButtonLink>
                  <Button tone="ghost" className="min-h-13" disabled={busy} onClick={() => void run(async () => (await addSamples(repo, maker.slug), onChange()))}>
                    {busy ? text.empty.samplesBusy : text.empty.samples}
                  </Button>
                </>
              ) : (
                <>
                  <ButtonLink href="/usta/havola" className="min-h-13">{text.empty.share}</ButtonLink>
                  <ButtonLink tone="ghost" href={`/m/${maker.slug}`} className="min-h-13">{text.empty.order}</ButtonLink>
                </>
              )}
            </div>
            {error ? <Message tone="error" className="mt-4 text-graphite">{error}</Message> : null}
          </div>
          <div className="relative mt-10 justify-self-center pb-[4.6rem] text-paper lg:mr-10 lg:mt-10">
            <span className="absolute -top-9 left-0 rounded-sm bg-paper px-2 py-0.5 text-sm text-graphite">{text.empty.tag}</span>
            <Furniture spec={spec} selection={selection} open scale="var(--k)" shadow="dark" label={text.empty.pictureLabel} />
          </div>
        </div>
      </section>
      <ol className={cx("grid gap-x-14 gap-y-2 py-9 lg:grid-cols-3 lg:py-12", EDGE)}>
        {steps.map(({ title, text: about, action, href }, i) => (
          <li key={title} className="grid grid-cols-[3rem_minmax(0,1fr)] border-t-3 border-graphite py-5">
            <span className="display text-[3rem]">{i + 1}</span>
            <div>
              <h2 className="text-[1.75rem]">{title}</h2>
              <p className="mt-2 text-graphite-soft">{about}</p>
              <Link href={href} className="mt-2 inline-flex min-h-11 items-center font-semibold underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite">
                {action}
              </Link>
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}
