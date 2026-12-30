"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent as ReactKey, type ReactNode } from "react";
import { Button, DemoBanner, Message, SamplePriceTag } from "@/components/ui";
import { selectionKey, useQuotes, type Quotes } from "@/features/configurator/logic/quotes";
import { ArSheet } from "@/features/ar/ArSheet";
import { AR_HASH, AR_MISSING_HASH } from "@/features/ar/launch";
import { RoomStage, type StageHandle } from "@/features/viewer3d/room-stage";
import { topDepthOf } from "@/features/viewer3d/room-shape";
import { ROOM_LOOKS, ROOM_STYLES } from "@/features/viewer3d/room-styles";
import { isWardrobe, type FurnitureKind, type PublicMaker, type RoomStyle } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { getRepository } from "@/lib/data";
import { dataMode } from "@/lib/data/mode";
import { specForSelection } from "@/lib/engine";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { DEMO_MAKER_SLUG, HOME_MAKER_SLUG } from "@/lib/site";
import { AssistantBar, AssistantPanel } from "./AssistantBox";
import { ArrowIcon } from "./controls";
import type { Lit } from "./Explode";
import { KindSheet } from "./KindSheet";
import { baysOf } from "./logic/bays";
import { buildOf } from "./logic/edit";
import { OptionsPanel } from "./options";
import { PERSON_MM } from "./Person";
import { OrderSheet } from "./OrderSheet";
import { Overlay } from "./Overlay";
import { InsidePanel, LookPanel, Mini, SizeHeader, SizesPanel } from "./panels";
import { ShareSheet, VariantsSheet } from "./sheets";
import { useAssistant } from "./useAssistant";
import { useDesign } from "./useDesign";
import { useSettled, useWeakDevice, useWide } from "./useDevice";

const text = t.konstruktor;
type View = "ready" | "inside" | "sizes" | "explode";
const VIEWS: View[] = ["ready", "inside", "sizes", "explode"];

/** Loaded when somebody wants to see the parts. */
const ExplodePane = dynamic(() => import("./Explode").then((all) => all.ExplodePane), { ssr: false, loading: () => <div className="ember-stage absolute inset-0" /> });
const ExplodePanel = dynamic(() => import("./Explode").then((all) => all.ExplodePanel), { ssr: false, loading: () => <p role="status">{text.explode.loading}</p> });

/** Lying phones and large text: there is no height to share, so the page scrolls as usual. */
const LOW = {
  page: "[@media(max-height:560px)_and_(max-width:1023.98px)]:h-auto [@media(max-height:560px)_and_(max-width:1023.98px)]:overflow-visible",
  short: "[@media(max-height:700px)_and_(max-width:1023.98px)_and_(orientation:portrait)]:h-[37svh]",
  panel: "[@media(max-height:700px)_and_(max-width:1023.98px)_and_(orientation:portrait)]:gap-2 [@media(max-height:700px)_and_(max-width:1023.98px)_and_(orientation:portrait)]:pt-2",
  stage: "[@media(max-height:560px)_and_(max-width:1023.98px)]:h-[78svh]",
};

/** The room planner opens a piece here with ?xona=1 and waits for it to come back. */
const cameFromRoom = () => new URLSearchParams(window.location.search).has("xona");
const never = () => () => {};

/** `claude`: the server has a key. Without one the assistant answers by rules. */
export function Constructor({ kind, claude }: { kind: FurnitureKind; claude: boolean }) {
  const design = useDesign(kind);
  const { spec, selection, reason, room, undo, redo } = design;
  const wide = useWide();
  const [view, setView] = useState<View>("ready");
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<{ section: number; shelf: number | null }>({ section: 0, shelf: null });
  const [sheet, setSheet] = useState<"variants" | "share" | "order" | "kinds" | "ar" | null>(null);
  const [talking, setTalking] = useState(false);
  const [choosingRoom, setChoosingRoom] = useState(false);
  const [lit, setLit] = useState<Lit>({ list: "parts", key: null });
  const [flat, setFlat] = useState(false);
  const weak = useWeakDevice();
  const [liteChoice, setLite] = useState<boolean | null>(null);
  const lite = liteChoice ?? weak;
  const stage = useRef<StageHandle | null>(null);
  const assistant = useAssistant(design, claude);
  const slug = design.maker ?? HOME_MAKER_SLUG;
  const maker = useMaker(slug);
  const fromRoom = useSyncExternalStore(never, cameFromRoom, () => false);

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

  // The QR code on a computer leads here, and so does an Android phone without the app.
  useEffect(() => {
    const look = () => {
      if (design.restored && [AR_HASH, AR_MISSING_HASH].includes(window.location.hash)) setSheet("ar");
    };
    queueMicrotask(look);
    window.addEventListener("hashchange", look);
    return () => window.removeEventListener("hashchange", look);
  }, [design.restored]);
  const closeAr = () => {
    setSheet(null);
    if (window.location.hash) window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
  };

  const build = buildOf(spec);
  const covered = useMemo(() => buildOf(specForSelection(spec, selection)), [spec, selection]);
  const settled = useSettled(spec, 120);
  const { quotes: answer, error, reload } = useQuotes(slug, design.restored ? settled : null);
  const quotes = settled === spec ? answer : null;
  // The last price stays, dimmed, while the next one is on its way.
  const [before, setBefore] = useState<Quotes | null>(null);
  if (quotes && quotes !== before) setBefore(quotes);
  const quote = quotes?.[selectionKey(selection)] ?? null;
  const shown = (quotes ?? before)?.[selectionKey(selection)] ?? null;

  const section = Math.min(picked.section, baysOf(build).length - 1);
  const pick = (next: number, shelf: number | null) => setPicked({ section: next, shelf });
  const inside = view === "inside" || view === "sizes";
  const explode = view === "explode";
  // The list changes at once, the heavier picture right after it.
  const apart = useSettled(covered, 200);
  const hasDoors = build.parts.some((part) => part.name === "door") && covered.parts.some((part) => part.name === "door");
  const inset = useMemo(() => {
    if (wide) return { top: 92, right: 24, bottom: inside ? 40 : 84, left: 24 };
    // Under a wide piece the word in the corner must not lie on the line of its width.
    return { top: 58, right: 0, bottom: view === "inside" && spec.width > 2300 ? 60 : inside ? 38 : 34, left: 0 };
  }, [wide, inside, view, spec.width]);
  // The line of the height stands farther out where what hangs is shallower than what stands.
  const hung = topDepthOf(build) < spec.depth - 60;
  const pad = useMemo(() => {
    if (!inside) return undefined;
    const around = wide ? { x: Math.max(260, spec.width * 0.12), top: 20, bottom: 330 } : { x: Math.max(170, spec.width * (view === "sizes" ? 0.19 : 0.16)), top: 10, bottom: 380 };
    // Somebody stands to the left of the line of the height.
    const out = hung ? spec.width * (wide ? 0.05 : 0.1) : 0;
    if (view !== "sizes") return { ...around, left: around.x + out };
    return { ...around, left: PERSON_MM.width + out + Math.max(wide ? 520 : 640, spec.width * (wide ? 0.14 : 0.32)), tall: PERSON_MM.height + 60 };
  }, [wide, inside, view, hung, spec.width]);
  const size = `${[spec.width, spec.height, spec.depth].map(formatNumber).join(" × ")} mm`;
  const why = reason ? [reason.message, reason.fix].filter(Boolean).join(". ") : null;

  const show = (next: View) => {
    setView(next);
    setTalking(false);
    setChoosingRoom(false);
  };
  const rooms = (
    <fieldset className="flex items-center gap-1 rounded-md lg:gap-0 lg:bg-paper lg:pl-4 lg:pr-1.5">
      <legend className="sr-only">{text.stage.roomLegend}</legend>
      {/* These are the walls and the floor, not the furniture. */}
      <span aria-hidden className="mr-2 font-semibold max-lg:hidden">
        {text.stage.room}
      </span>
      {ROOM_STYLES.map((style) => (
        <RoomDot key={style} style={style} checked={style === room} onSelect={() => design.setRoom(style)} />
      ))}
    </fieldset>
  );
  const liteBox = (
    <label className="flex min-h-11 items-center gap-3 text-sm">
      <input type="checkbox" className="size-5 shrink-0 accent-graphite" checked={lite} onChange={(event) => setLite(event.target.checked)} />
      {text.stage.lite}
    </label>
  );

  return (
    <div className={cx("flex h-dvh flex-col overflow-hidden", LOW.page)}>
      {dataMode === "demo" ? <DemoBanner /> : null}
      <header className="flex h-14 shrink-0 items-center border-b border-line px-4 lg:px-6">
        <Link href="/" className={cx("display mr-2 text-3xl sm:mr-4", fromRoom && "max-sm:hidden")}>
          {t.common.brand}
        </Link>
        {fromRoom ? (
          <Link href="/xona" aria-label={t.xona.back.link} className="min-h-11 content-center whitespace-nowrap font-semibold underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite sm:mr-4">
            <span className="sm:hidden">{t.xona.back.short}</span>
            <span className="max-sm:hidden">{t.xona.back.link}</span>
          </Link>
        ) : null}
        <h1 className="font-sans text-base font-normal tracking-normal text-graphite-soft max-lg:sr-only">
          {text.metaTitle(text.kinds[kind])}. <span className="max-xl:hidden">{design.saved ? text.top.saved : null}</span>
        </h1>
        <button type="button" onClick={() => setSheet("kinds")} className="ml-4 min-h-11 whitespace-nowrap font-semibold underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite max-lg:hidden">
          {text.others.open}
        </button>
        <div className="-mr-1.5 ml-auto min-[380px]:-mr-2.5 flex items-center lg:mr-0 lg:gap-1">
          <IconButton label={text.top.undo} disabled={!design.canUndo} onClick={undo}>
            <ArrowIcon />
          </IconButton>
          <IconButton label={text.top.redo} disabled={!design.canRedo} onClick={redo}>
            <ArrowIcon flip />
          </IconButton>
          <button type="button" onClick={() => setSheet("variants")} className="min-h-11 rounded-md px-1.5 font-semibold min-[380px]:px-2.5 hover:bg-paper-deep lg:px-4">
            {text.top.variants}
          </button>
          <button type="button" onClick={() => setSheet("share")} className="min-h-11 rounded-md px-1.5 font-semibold min-[380px]:px-2.5 hover:bg-paper-deep lg:border lg:border-graphite lg:px-4">
            {text.top.share}
          </button>
        </div>
      </header>

      <main id="main" className="flex min-h-0 grow flex-col lg:flex-row">
        <div className={cx("relative h-[43svh] shrink-0 lg:h-auto lg:min-w-0 lg:shrink lg:grow", view === "ready" && LOW.short, LOW.stage)}>
          <RoomStage
            covered={explode}
            className="h-full"
            handleRef={stage}
            label={text.stage.label(text.kinds[kind], size)}
            build={covered}
            selection={selection}
            style={room}
            doors={inside ? "off" : open ? "open" : "closed"}
            view={view === "inside" ? "front" : "room"}
            turnable={view !== "inside"}
            inset={inset}
            pad={pad}
            lite={lite}
            onMode={(mode) => setFlat(mode === "flat")}
          />
          {inside ? (
            <Overlay stageRef={stage} build={build} design={design} editable={view === "inside"} wide={wide} section={section} shelf={picked.shelf} onPick={pick} />
          ) : null}

          {explode ? <ExplodePane build={apart} selection={selection} lit={lit} onLit={setLit} wide={wide} /> : null}

          <Tabs view={view} onView={show} />
          {/* Over the sizes it would cover the lines: there it stands beside the sizes. */}
          {why && wide && view !== "sizes" ? (
            <p role="status" className="absolute left-8 top-26 max-w-sm rounded-md bg-clay-pale px-4 py-3 font-medium">
              {why}
            </p>
          ) : null}
          {view === "ready" ? (
            <div className="absolute right-8 top-5 flex gap-2 font-semibold max-lg:right-2.5 max-lg:top-15 max-lg:text-sm">
              {hasDoors ? (
                <button type="button" onClick={() => setOpen(!open)} className="min-h-11 rounded-md bg-paper px-4 hover:bg-white max-lg:hidden">
                  {open ? text.stage.close : text.stage.open}
                </button>
              ) : null}
              <button type="button" aria-haspopup="dialog" aria-label={t.ar.open} onClick={() => setSheet("ar")} className="min-h-11 rounded-md bg-paper px-3 hover:bg-white lg:px-4">
                {/* A phone shows the short name: the long one covered the corner of the furniture. */}
                <span className="lg:hidden">{t.ar.short}</span>
                <span className="max-lg:hidden">{t.ar.open}</span>
              </button>
            </div>
          ) : null}

          {explode ? null : <span className="absolute bottom-3 left-3 rounded-sm bg-paper px-1.5 py-0.5 text-[13px] lg:bottom-6 lg:left-8">{flat ? text.stage.flat : text.stage.render}</span>}
          {view === "ready" ? (
            <>
              <button
                type="button"
                aria-label={text.others.now(text.kinds[kind])}
                aria-haspopup="dialog"
                onClick={() => setSheet("kinds")}
                className="absolute left-2.5 top-15 flex min-h-11 items-center gap-2 rounded-md bg-paper px-3 text-sm font-semibold lg:hidden"
              >
                {text.kinds[kind]}
                <svg viewBox="0 0 12 8" className="w-2.5" aria-hidden>
                  <path d="M0 0h12L6 8z" fill="currentColor" />
                </svg>
              </button>
              <div className="absolute bottom-2.5 right-2.5 flex gap-1.5 text-sm font-semibold lg:hidden">
                {hasDoors ? (
                  <button type="button" aria-label={open ? text.stage.close : text.stage.open} onClick={() => setOpen(!open)} className="min-h-11 rounded-md bg-paper px-3">
                    {open ? text.stage.closeShort : text.stage.openShort}
                  </button>
                ) : null}
                <button type="button" aria-expanded={choosingRoom} onClick={() => setChoosingRoom(!choosingRoom)} className="min-h-11 rounded-md bg-paper px-3">
                  {text.stage.room}
                </button>
                <button
                  type="button"
                  aria-expanded={talking}
                  onClick={() => {
                    setTalking(!talking);
                    setChoosingRoom(false);
                  }}
                  className="min-h-11 rounded-md border border-graphite bg-white px-3"
                >
                  {text.assistant.open}
                </button>
              </div>
              {choosingRoom && !wide ? <div className="absolute bottom-16 right-2.5 rounded-md bg-paper p-1.5">{rooms}</div> : null}
              {wide ? (
                <div className="pointer-events-none absolute inset-x-8 bottom-6 flex items-end justify-between gap-6 pl-24 *:pointer-events-auto">
                  {rooms}
                  <AssistantBar assistant={assistant} onUndo={undo} className="w-[27rem] min-w-0 shrink" />
                </div>
              ) : null}
            </>
          ) : null}
        </div>

        <div className="flex min-h-0 grow flex-col lg:w-[27.5rem] lg:shrink-0 lg:grow-0 lg:border-l lg:border-line">
          {talking && !wide && view === "ready" ? (
            <AssistantPanel assistant={assistant} onUndo={undo} onClose={() => setTalking(false)} />
          ) : (
            <div
              // Every view starts from its top.
              key={view}
              role="tabpanel"
              aria-label={text.views[view]}
              className={cx("grid min-h-0 grow grid-cols-[minmax(0,1fr)] content-start gap-4 overflow-y-auto overscroll-contain px-4 py-3.5 lg:gap-6 lg:px-7 lg:py-6", view === "ready" && LOW.panel)}
            >
              <Notices design={design} flat={flat} makerMissing={maker.state === "missing"} />
              {why && !wide ? (
                <p role="status" className="sticky top-0 z-10 rounded-md bg-clay-pale px-3 py-2 text-sm font-medium">
                  {why}
                </p>
              ) : null}
              {view === "sizes" ? null : (
                // A short phone has room for the first parts or for the sizes, which have a view of their own.
                <div className={cx(explode && "max-lg:[@media(max-height:720px)]:hidden")}>
                  <SizeHeader design={design} />
                </div>
              )}
              {view === "ready" ? (
                <>
                  <LookPanel design={design} quotes={quotes ?? before} leadDays={shown?.leadDays ?? null} onInside={() => show("inside")} />
                  {liteBox}
                </>
              ) : null}
              {view !== "inside" ? null : isWardrobe(spec) ? (
                <InsidePanel design={design} section={section} shelf={picked.shelf} onPick={pick} />
              ) : (
                <OptionsPanel design={design} bay={section} onPick={(next) => pick(next, null)} />
              )}
              {explode ? <ExplodePanel build={covered} selection={selection} lit={lit} onLit={setLit} /> : null}
              {view === "sizes" ? <SizesPanel design={design} build={covered} why={wide ? why : null} /> : null}
            </div>
          )}

          <section
            aria-label={text.price.label}
            className="sticky bottom-0 flex shrink-0 items-center justify-between gap-3 border-t border-line bg-paper px-4 py-3 lg:grid lg:justify-stretch lg:px-7 lg:py-5"
          >
            {error ? (
              <div className="flex flex-wrap items-center gap-x-3 text-sm">
                <p role="alert">{error}</p>
                <button type="button" onClick={reload} className="min-h-11 font-semibold underline underline-offset-4">
                  {t.common.retry}
                </button>
              </div>
            ) : (
              <div aria-live="polite" aria-busy={quote === null} className="lg:flex lg:items-end lg:justify-between">
                <p data-testid="total" className={cx("display text-4xl transition-opacity lg:text-6xl", quote === null && "opacity-45")}>
                  {shown ? formatNumber(shown.total) : "0"}{" "}
                  <span className="text-xl lg:text-2xl">{t.common.som}</span>
                </p>
                <p className="mt-1 flex items-center gap-2 text-sm lg:block lg:text-right">
                  <SamplePriceTag />
                  <span className="lg:mt-1 lg:block">{shown ? text.price.days(shown.leadDays) : text.price.loading}</span>
                </p>
              </div>
            )}
            <Button onClick={() => setSheet("order")} disabled={maker.state === "missing"} aria-label={text.price.order} className="min-h-13 shrink-0 lg:text-lg">
              <span className="lg:hidden">{text.price.orderShort}</span>
              <span className="max-lg:hidden">{text.price.order}</span>
            </Button>
          </section>
        </div>
      </main>

      <KindSheet open={sheet === "kinds"} onClose={() => setSheet(null)} kind={kind} maker={design.maker} />
      <VariantsSheet open={sheet === "variants"} onClose={() => setSheet(null)} design={design} slug={slug} />
      <ShareSheet open={sheet === "share"} onClose={() => setSheet(null)} work={{ spec, selection }} maker={design.maker} />
      <ArSheet open={sheet === "ar"} onClose={closeAr} work={{ spec, selection }} build={covered} name={text.kinds[kind]} maker={design.maker} picture={<Mini spec={spec} selection={selection} className="h-full max-h-50 w-full" />} />
      <OrderSheet
        open={sheet === "order"}
        onClose={() => setSheet(null)}
        design={design}
        slug={slug}
        maker={maker.maker}
        sampleOnly={dataMode !== "demo" && slug === DEMO_MAKER_SLUG}
        quote={quote}
        onStale={reload}
      />
    </div>
  );
}

/** Who gets the order. */
function useMaker(slug: string) {
  const [found, setFound] = useState<{ slug: string; maker: PublicMaker | null } | null>(null);
  useEffect(() => {
    let live = true;
    // A failure is told by the prices, which come from the same place.
    void Promise.resolve()
      .then(() => getRepository().getPublicMaker(slug))
      .then(
        (maker) => live && setFound({ slug, maker }),
        () => {},
      );
    return () => {
      live = false;
    };
  }, [slug]);
  const now = found?.slug === slug ? found : null;
  return { maker: now?.maker ?? null, state: now === null ? "loading" : now.maker ? "ready" : "missing" } as const;
}

function Notices({ design, flat, makerMissing }: { design: ReturnType<typeof useDesign>; flat: boolean; makerMissing: boolean }) {
  const { arrival } = design;
  return (
    <>
      {arrival ? (
        <Message tone={arrival === "bad-link" ? "error" : "info"} className={arrival === "mine" ? "flex flex-wrap items-center gap-x-6" : "grid justify-items-start gap-1"}>
          {arrival === "bad-link" ? <p className="font-semibold">{text.badLink.title}</p> : null}
          <p>{arrival === "bad-link" ? text.badLink.text : arrival === "sample" ? text.shared.sample : arrival === "mine" ? text.shared.mine : text.shared.text}</p>
          <span className="flex flex-wrap gap-x-6">
            {arrival === "mine" ? (
              <button type="button" onClick={design.openPictured} className="min-h-11 font-semibold underline underline-offset-4">
                {text.shared.pictured}
              </button>
            ) : null}
            <button type="button" onClick={design.dismiss} className="min-h-11 font-semibold underline underline-offset-4">
              {text.badLink.action}
            </button>
          </span>
        </Message>
      ) : null}
      {makerMissing ? (
        <Message tone="error">
          <p className="font-semibold">{t.configurator.makerNotFound.title}</p>
          <p>{t.configurator.makerNotFound.text}</p>
        </Message>
      ) : null}
      {!design.saved ? <Message tone="warning">{text.top.notSaved}</Message> : null}
      {flat ? <p className="text-sm text-graphite-soft">{text.stage.flatNote}</p> : null}
    </>
  );
}

function IconButton({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className="grid size-11 place-items-center rounded-md hover:bg-paper-deep disabled:opacity-35">
      {children}
    </button>
  );
}

/** Large words on a plate that grows out of the corner of the picture. */
function Tabs({ view, onView }: { view: View; onView: (view: View) => void }) {
  const list = useRef<HTMLDivElement>(null);
  const keys = (event: ReactKey) => {
    const by = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (by === 0) return;
    event.preventDefault();
    const next = (VIEWS.indexOf(view) + by + VIEWS.length) % VIEWS.length;
    onView(VIEWS[next]!);
    list.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  };
  return (
    <div ref={list} role="tablist" aria-label={text.views.label} onKeyDown={keys} className="absolute left-0 top-0 flex gap-3.5 rounded-br-lg bg-paper px-4 pt-0.5 sm:gap-5 lg:gap-7 lg:px-8 lg:pt-3">
      {VIEWS.map((name) => (
        <button
          key={name}
          type="button"
          role="tab"
          aria-selected={name === view}
          tabIndex={name === view ? 0 : -1}
          onClick={() => onView(name)}
          className={cx("display min-h-11 border-b-4 whitespace-nowrap pb-1.5 pt-2 text-[clamp(1.5rem,7.4vw,1.875rem)] lg:pb-2 lg:text-5xl", name === view ? "border-graphite" : "border-transparent hover:border-line")}
        >
          {text.views[name]}
        </button>
      ))}
    </div>
  );
}

function RoomDot({ style, checked, onSelect }: { style: RoomStyle; checked: boolean; onSelect: () => void }) {
  const look = ROOM_LOOKS[style];
  return (
    <label title={text.rooms[style]} className="grid size-12 cursor-pointer place-items-center rounded-full has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-measure">
      <input type="radio" name="room" aria-label={text.rooms[style]} className="sr-only" checked={checked} onChange={onSelect} />
      <span
        className={cx("size-10 rounded-full border-[3px]", checked ? "border-graphite" : "border-paper")}
        style={{ background: `linear-gradient(90deg, ${look.back} 50%, ${look.floor.color} 50%)` }}
      />
    </label>
  );
}
