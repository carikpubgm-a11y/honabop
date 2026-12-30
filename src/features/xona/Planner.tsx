"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent as ReactKey, type ReactNode } from "react";
import { Button, DemoBanner, Message, SamplePriceTag, Sheet } from "@/components/ui";
import { ArrowIcon, TextButton } from "@/features/konstruktor/controls";
import { Mini } from "@/features/konstruktor/panels";
import { useWeakDevice, useWide } from "@/features/konstruktor/useDevice";
import { cx } from "@/lib/cx";
import { dataMode } from "@/lib/data/mode";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { MAX_ROOMS, type Plan } from "@/lib/projects";
import { usePrices } from "@/lib/projects/usePrices";
import { HOME_MAKER_SLUG } from "@/lib/site";
import { Known } from "./Drawing";
import { AddSheet, KINDS, startOf, type Pick } from "./AddSheet";
import { MAX_ITEMS, addItem, addOpening, addTaken } from "./logic/place";
import { samplePlan } from "./logic/start";
import { BodyEditor, BodyList, OpeningEditor, OpeningList, OwnForm, RoomSize, Verdict } from "./panels";
import { PrintSheet } from "./PrintSheet";
import { Stage } from "./Stage";
import { useRoom, type RoomState } from "./useRoom";
import { View3d } from "./View3d";

const text = t.xona;
type View = "plan" | "room";
const VIEWS: View[] = ["plan", "room"];

/** What tabs and buttons cover of the picture, px. */
const INSET = {
  plan: { wide: { top: 108, right: 28, bottom: 88, left: 16 }, phone: { top: 54, right: 0, bottom: 4, left: 0 } },
  model: { wide: { top: 48, right: 40, bottom: 84, left: 40 }, phone: { top: 44, right: 12, bottom: 16, left: 12 } },
} as const;

/** Lying phones and large text: there is no height to share, so the page scrolls as usual. */
const LOW = {
  page: "[@media(max-height:560px)_and_(max-width:1023.98px)]:h-auto [@media(max-height:560px)_and_(max-width:1023.98px)]:overflow-visible",
  stage: "[@media(max-height:560px)_and_(max-width:1023.98px)]:h-[78svh]",
};

export function Planner() {
  const room = useRoom();
  const { plan, problems, edit, undo, redo } = room;
  const wide = useWide();
  const weak = useWeakDevice();
  const [view, setView] = useState<View>("plan");
  const [picked, setSelected] = useState<string | null | undefined>(undefined);
  // Until something else is chosen, a piece brought from the account is.
  const selected = picked === undefined ? room.arrived : picked;
  const [sheet, setSheet] = useState<"furniture" | "own" | null>(null);
  const { priceOf, error, reload } = usePrices(HOME_MAKER_SLUG, room.restored ? plan.items : []);

  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || document.querySelector("dialog[open]")) return;
      // While something is being typed the browser undoes the typing.
      if (event.target instanceof HTMLInputElement && event.target.type === "text") return;
      const key = event.key.toLowerCase();
      if (key !== "z" && key !== "y") return;
      event.preventDefault();
      if (key === "y" || event.shiftKey) redo();
      else undo();
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [undo, redo]);

  const bodies = [...plan.items, ...plan.taken];
  const nameOf = (id: string) => bodies.find((one) => one.id === id)?.name ?? "";
  const index = bodies.findIndex(({ id }) => id === selected);
  const opening = plan.openings.find(({ id }) => id === selected) ?? null;
  // What was chosen may have gone with an undo.
  const chosen = index >= 0 || opening ? selected : null;
  const empty = bodies.length === 0;

  const total = plan.items.reduce<number | null>((sum, item) => {
    const price = priceOf(item);
    return sum === null || !price ? null : sum + price.total;
  }, 0);

  const put: Pick = (name, design) => {
    const next = addItem(plan, name, design);
    if (!next) return room.say({ text: text.add.full(MAX_ITEMS) });
    edit(() => next.plan);
    setSelected(next.id);
    setSheet(null);
  };
  const addWall = (kind: "door" | "window") => {
    const next = addOpening(plan, kind);
    if (!next) return;
    edit(() => next.plan);
    setSelected(next.id);
  };
  const adders = (
    <fieldset className="flex gap-1.5 lg:gap-2">
      <legend className="sr-only">{text.add.legend}</legend>
      {empty ? null : (
      <button type="button" onClick={() => setSheet("furniture")} className="min-h-11 whitespace-nowrap rounded-md bg-graphite px-2 font-semibold text-paper hover:bg-graphite-deep max-lg:grow max-lg:text-[15px] min-[380px]:px-3 lg:min-h-12 lg:px-5">
        + {text.add.furniture}
      </button>
      )}
      {(
        [
          [wide ? text.add.taken : text.add.takenShort, () => setSheet("own")],
          [text.add.door, () => addWall("door")],
          [text.add.window, () => addWall("window")],
        ] as const
      ).slice(empty ? 1 : 0).map(([label, onClick]) => (
        <button key={label} type="button" onClick={onClick} className="min-h-11 whitespace-nowrap rounded-md bg-paper-deep px-1.5 font-semibold hover:bg-line max-lg:grow max-lg:text-[15px] min-[380px]:px-2 lg:min-h-12 lg:bg-paper lg:px-4 lg:outline lg:outline-line lg:hover:bg-white">
          <span aria-hidden>+ </span>
          {label}
        </button>
      ))}
    </fieldset>
  );

  // Until something has been moved nobody knows that it can be.
  const hint = view === "plan" && (empty || room.canUndo || chosen) ? null : <p className={cx("text-sm max-lg:mt-2 lg:rounded-sm lg:bg-white lg:px-1.5", view === "room" && "lg:hidden")}>{view === "plan" ? text.stage.hint : text.stage.turnHint}</p>;
  const furnish = () => edit((old) => ({ ...samplePlan(text.sampleName), id: old.id }));

  return (
    <>
      <div className={cx("flex h-dvh flex-col overflow-hidden print:hidden", LOW.page)}>
        {dataMode === "demo" ? <DemoBanner /> : null}
        <Top room={room} />
        <main id="main" className="flex min-h-0 grow flex-col lg:flex-row">
          <div className={cx("relative h-[45svh] shrink-0 lg:h-auto lg:min-w-0 lg:shrink lg:grow", LOW.stage)}>
            {view === "plan" ? (
              <Stage room={room} selected={chosen} onSelect={setSelected} inset={wide ? INSET.plan.wide : INSET.plan.phone} wide={wide} className="h-full" />
            ) : (
              <View3d
                plan={plan}
                inset={wide ? INSET.model.wide : INSET.model.phone}
                lite={weak}
                label={text.stage.label(`${formatNumber(plan.width)} × ${formatNumber(plan.length)} mm`, bodies.length)}
                selected={chosen}
                onSelect={setSelected}
                className="h-full"
              />
            )}
            <Tabs view={view} onView={setView} />
            <div className="absolute right-1.5 top-0.5 flex lg:hidden">
              <Steps room={room} />
            </div>
            <div className="absolute bottom-6 left-8 flex items-center gap-5 max-lg:hidden">
              {adders}
              {hint}
            </div>
            {/* In the middle of the bare floor, where one looks first. */}
            {view === "plan" && empty && !opening ? (
              <div className="pointer-events-none absolute inset-x-0 top-1/2 grid -translate-y-1/2 justify-items-center">
                <div className="pointer-events-auto grid justify-items-center text-center">
                  <p className="display text-[1.75rem] lg:text-head">{text.empty.room}</p>
                  <p className="mt-1 max-lg:text-sm lg:mt-2">{text.empty.how}</p>
                  <Button tone="secondary" onClick={furnish} className="mt-2.5 whitespace-nowrap bg-white! max-lg:px-3 max-lg:text-sm lg:mt-4">{text.empty.sample}</Button>
                </div>
              </div>
            ) : null}
          </div>

          <div className="flex min-h-0 grow flex-col lg:w-[27.5rem] lg:shrink-0 lg:grow-0 lg:border-l lg:border-line">
            <div key={chosen ?? "room"} className={cx("grid min-h-0 grow grid-cols-[minmax(0,1fr)] content-start gap-4 overflow-y-auto overscroll-contain px-4 py-3.5 lg:px-7 lg:py-5", problems.length > 0 ? "lg:gap-3.5" : "lg:gap-5")}>
              <Notices room={room} />
              {opening ? (
                <OpeningEditor room={room} opening={opening} onSelect={setSelected} />
              ) : index >= 0 ? (
                <BodyEditor room={room} id={selected!} n={index + 1} nameOf={nameOf} price={plan.items[index] ? priceOf(plan.items[index]) : null} onSelect={setSelected} />
              ) : (
                <>
                  <RoomSize room={room} />
                  {empty ? (
                    <p className="-mt-2 text-sm lg:-mt-3">
                      {text.size.hint}{" "}
                      <Link href="/olchash" className="whitespace-nowrap font-semibold underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite">
                        {text.size.how}
                      </Link>
                    </p>
                  ) : null}
                  {empty ? null : <div className="lg:hidden">{adders}</div>}
                  {empty ? null : <Verdict room={room} nameOf={nameOf} onSelect={setSelected} />}
                  {empty ? (
                    <Empty onPick={put} onOwn={() => setSheet("own")} />
                  ) : (
                    <BodyList room={room} priceOf={priceOf} onSelect={setSelected} />
                  )}
                  <div className="lg:hidden">{empty ? adders : hint}</div>
                  {plan.openings.length > 0 ? <OpeningList room={room} onSelect={setSelected} /> : null}
                </>
              )}
              {/* What goes on below fades out instead of being cut. */}
              <div aria-hidden className="pointer-events-none sticky -bottom-3.5 -mx-1 -mb-3.5 h-5 bg-gradient-to-t from-paper lg:-bottom-5 lg:-mb-5 lg:h-5" />
            </div>

            {empty ? null : (
            <section aria-label={text.total.label} className="sticky bottom-0 flex shrink-0 items-center justify-between gap-3 border-t border-line bg-paper px-4 py-2 lg:grid lg:justify-stretch lg:px-7 lg:py-5">
              {error ? (
                <div className="flex flex-wrap items-center gap-x-3 text-sm">
                  <p role="alert">{error}</p>
                  <TextButton onClick={reload}>{t.common.retry}</TextButton>
                </div>
              ) : plan.items.length === 0 ? (
                <p className="text-graphite-soft">{text.total.none}</p>
              ) : (
                <div aria-live="polite" aria-busy={total === null} className="lg:flex lg:items-end lg:justify-between">
                  <p data-testid="room-total" className={cx("display text-[2rem] transition-opacity lg:text-6xl", total === null && "opacity-45")}>
                    {formatNumber(total ?? 0)} <span className="text-xl lg:text-2xl">{t.common.som}</span>
                  </p>
                  <p className="flex items-center gap-2 text-sm lg:mt-1 lg:block lg:text-right">
                    <SamplePriceTag />
                    <span className="lg:mt-1 lg:block">{text.total.of(plan.items.length)}</span>
                  </p>
                </div>
              )}
              {/* A plan with mistakes in it can be printed, but that is not the next thing to do. */}
              <Button tone={problems.some(({ level }) => level === "error") ? "secondary" : "primary"} onClick={() => window.print()} className="min-h-12 shrink-0 lg:min-h-13 lg:text-lg">
                {text.print.action}
              </Button>
            </section>
            )}
          </div>
        </main>
      </div>

      {room.restored ? <PrintSheet plan={plan} problems={problems} priceOf={priceOf} total={total} /> : null}
      <AddSheet open={sheet === "furniture"} onClose={() => setSheet(null)} onPick={put} />
      <Sheet open={sheet === "own"} onClose={() => setSheet(null)} title={text.taken.title}>
        <OwnForm
          onAdd={(name, size) => {
            const next = addTaken(plan, name, size);
            if (next) {
              edit(() => next.plan);
              setSelected(next.id);
            }
            setSheet(null);
          }}
        />
      </Sheet>
      <span className="sr-only" role="status">
        {problems.length === 0 ? null : text.problems.count(problems.filter(({ level }) => level === "error").length, problems.filter(({ level }) => level === "warning").length)}
      </span>
    </>
  );
}

function Top({ room }: { room: RoomState }) {
  const { plan, edit } = room;
  return (
    <header className="flex h-14 shrink-0 items-center border-b border-line px-4 lg:px-6">
      <Link href="/" className="display mr-2 text-3xl sm:mr-4">
        {t.common.brand}
      </Link>
      <h1 className="sr-only">{text.title}</h1>
      <input
        key={plan.name}
        aria-label={text.top.name}
        defaultValue={plan.name}
        maxLength={80}
        onBlur={(event) => {
          const name = event.target.value.trim();
          if (name === "") event.target.value = plan.name;
          else if (name !== plan.name) edit((old) => ({ ...old, name }));
        }}
        onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
        className="min-h-11 w-32 min-w-20 max-w-64 truncate rounded-md bg-transparent px-1.5 [field-sizing:content] hover:bg-paper-deep focus:bg-white supports-[field-sizing:content]:w-auto"
      />
      <span className="ml-1 whitespace-nowrap text-sm text-graphite-soft">
        {room.state === "saved" ? (
          <>
            <span className="max-sm:hidden">{text.top.saved}</span>
            <span className="sm:hidden">{text.top.savedShort}</span>
          </>
        ) : null}
      </span>
      <div className="-mr-2 ml-auto flex shrink-0 items-center lg:mr-0 lg:gap-1">
        <div className="flex max-lg:hidden">
          <Steps room={room} />
        </div>
        <Link href="/hisobim" className="min-h-11 content-center rounded-md px-2.5 font-semibold hover:bg-paper-deep lg:border lg:border-graphite lg:px-4">
          {text.top.account}
        </Link>
      </div>
    </header>
  );
}

const Steps = ({ room }: { room: RoomState }) => (
  <>
    <IconButton label={text.top.undo} disabled={!room.canUndo} onClick={room.undo}>
      <ArrowIcon />
    </IconButton>
    <IconButton label={text.top.redo} disabled={!room.canRedo} onClick={room.redo}>
      <ArrowIcon flip />
    </IconButton>
  </>
);

function IconButton({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className="grid size-11 place-items-center rounded-md hover:bg-paper-deep disabled:opacity-35">
      {children}
    </button>
  );
}

function Notices({ room }: { room: RoomState }) {
  const { note, state } = room;
  return (
    <>
      {note ? (
        <Message tone="info" className="flex flex-wrap items-center justify-between gap-x-4">
          <p role="status">{note.text}</p>
          {note.undo ? <TextButton onClick={room.undo}>{text.back.undo}</TextButton> : null}
        </Message>
      ) : null}
      {state === "blocked" ? <Message tone="warning">{text.top.notSaved}</Message> : null}
      {state === "full" ? <Message tone="warning">{text.top.full(MAX_ROOMS)}</Message> : null}
    </>
  );
}

function Empty({ onPick, onOwn }: { onPick: Pick; onOwn: () => void }) {
  return (
    <section className="grid gap-3">
      <div>
        <h2 className="text-head">{text.empty.title}</h2>
        <p className="mt-1 text-graphite-soft">{text.empty.text}</p>
      </div>
      <ul className="grid grid-cols-3 gap-x-3 gap-y-4 min-[420px]:max-lg:grid-cols-4 lg:mt-2 lg:gap-y-5">
        {KINDS.map((kind) => {
          const design = startOf(kind);
          return (
            <li key={kind}>
              <button type="button" onClick={() => onPick(t.konstruktor.kinds[kind], design)} className="group grid w-full gap-1.5 text-center text-sm font-semibold">
                <span className="grid h-20 place-items-end rounded-md bg-paper-deep p-2.5 group-hover:bg-line lg:h-28 lg:p-3">
                  <Mini spec={design.spec} selection={design.selection} className="h-full w-full" />
                </span>
                {t.konstruktor.kinds[kind]}
              </button>
            </li>
          );
        })}
        <li className="max-[419px]:col-span-2 lg:col-span-2">
          <button type="button" onClick={onOwn} className="group grid w-full gap-1.5 text-center text-sm font-semibold">
            <span className="grid h-20 place-items-center rounded-md bg-paper-deep group-hover:bg-line lg:h-28">
              <OwnThings />
            </span>
            {text.add.taken}
          </button>
        </li>
      </ul>
    </section>
  );
}

/** A bed, a sofa and something else, from above. */
function OwnThings() {
  const plan = { width: 6000, length: 2100 } as Plan;
  const kinds = text.taken.kinds;
  return (
    <svg aria-hidden viewBox="-20 -20 5640 2090" className="h-[68%]">
      <Known plan={plan} u={26} body={{ item: null, name: kinds.bed, high: 500, rect: { x: 0, y: 0, w: 1600, h: 2050 } }} />
      <Known plan={plan} u={26} body={{ item: null, name: kinds.sofa, high: 800, rect: { x: 2000, y: 0, w: 2200, h: 950 } }} />
      <rect x="4600" y="10" width="900" height="900" fill="#f3f1ea" stroke="var(--color-graphite)" strokeOpacity="0.5" strokeWidth="30" strokeDasharray="120 80" />
      <rect x="2300" y="1350" width="1600" height="690" fill="#f3f1ea" stroke="var(--color-graphite)" strokeOpacity="0.5" strokeWidth="30" strokeDasharray="120 80" />
    </svg>
  );
}

/** Large words on a plate that grows out of the corner of the picture, as in the constructor. */
function Tabs({ view, onView }: { view: View; onView: (view: View) => void }) {
  const list = useRef<HTMLDivElement>(null);
  const keys = (event: ReactKey) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const next = 1 - VIEWS.indexOf(view);
    onView(VIEWS[next]!);
    list.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  };
  return (
    <div ref={list} role="tablist" aria-label={text.views.label} onKeyDown={keys} className="absolute left-0 top-0 flex gap-5 rounded-br-lg bg-paper px-4 pt-0.5 lg:gap-7 lg:px-8 lg:pt-3">
      {VIEWS.map((name) => (
        <button
          key={name}
          type="button"
          role="tab"
          aria-selected={name === view}
          tabIndex={name === view ? 0 : -1}
          onClick={() => onView(name)}
          className={cx("display min-h-11 whitespace-nowrap border-b-4 pb-1.5 pt-2 text-[1.75rem] lg:pb-2 lg:text-5xl", name === view ? "border-graphite" : "border-transparent hover:border-line")}
        >
          {text.views[name]}
        </button>
      ))}
    </div>
  );
}
