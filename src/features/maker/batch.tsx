"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { Button, ButtonLink, Message } from "@/components/ui";
import { DataError, MATERIALS, type NestPlacement, type Order, type Remnant } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { formatDate, todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import { batchOf, batchSheets, blockedBy, groupByBody, groupByMaterials, isStale, letterOf, offcutKey, withShelf, type ShelfWork } from "./batch-work";
import { downloadCsv } from "./csv";
import { sizeText, variantName } from "./describe";
import { updateShelf } from "./logic/remnants";
import type { PlanSheet } from "./order-work";
import { pairText, partsCsv } from "./parts";
import { PartsLegend, PartsTable } from "./parts-table";
import { Furniture } from "./picture";
import { MaterialName, Page, PageHeading, Section } from "./pieces";
import { SheetMap, tintOf, type MapPiece } from "./sheet-map";
import { SheetViewer } from "./sheet-viewer";
import { Loading, useCabinet } from "./shell";
import { useAction, useData } from "./use-data";

const text = t.maker.batch;
/** So many offcuts are listed at once. */
const SHOWN_OFFCUTS = 5;
/** So many shelf pieces that do not help this time. */
const SHOWN_IDLE = 3;
const LINK = "min-h-11 font-semibold underline underline-offset-4";
const CHECK = "size-6 shrink-0 accent-graphite";

export function MakerBatchCutting() {
  const { repo, workshop } = useCabinet();
  const { data, error, reload } = useData(
    useCallback(async () => {
      const [orders, shelf] = await Promise.all([repo.listOrders(), workshop.listRemnants()]);
      return { orders, shelf };
    }, [repo, workshop]),
  );
  const [done, setDone] = useState<{ numbers: string; stored: number } | null>(null);

  if (error && !data) return <Page><Message tone="error">{error}</Message></Page>;
  if (!data) return <Page><Loading /></Page>;
  const accepted = data.orders.filter((order) => order.status === "accepted");
  const finished = done ? (
    <div role="status" className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-md bg-graphite px-5 py-3 text-paper print:hidden">
      <span>
        <b className="font-semibold">{text.finished(done.numbers)}.</b> {text.finishedStore(done.stored)}
      </span>
      <Link href="/usta/qoldiqlar" className={cx(LINK, "flex items-center focus-visible:outline-paper")}>
        {text.seeStore}
      </Link>
    </div>
  ) : null;
  if (!accepted.length)
    return (
      <Page className="grid justify-items-start gap-6">
        {finished}
        <PageHeading title={text.emptyTitle} intro={text.emptyText} />
        <ButtonLink href="/usta/buyurtmalar">{text.toOrders}</ButtonLink>
      </Page>
    );
  return <Batch orders={groupByMaterials(accepted).flat()} shelf={data.shelf} notice={finished} reload={reload} onDone={setDone} />;
}

interface BatchProps {
  /** Accepted ones, those of the same materials side by side. */
  orders: Order[];
  shelf: Remnant[];
  notice: React.ReactNode;
  reload: () => Promise<void>;
  onDone: (done: { numbers: string; stored: number }) => void;
}

function Batch({ orders, shelf, notice, reload, onDone }: BatchProps) {
  const { repo, workshop, maker } = useCabinet();
  const rules = maker.hardwareRules;
  const [picked, setPicked] = useState<ReadonlySet<string> | null>(null);
  const [banned, setBanned] = useState<ReadonlySet<string>>(new Set());
  const [thrown, setThrown] = useState<ReadonlySet<string>>(new Set());
  const [allShelf, setAllShelf] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const action = useAction();

  // By value: another window coming back to front brings the same orders in new objects.
  const stamp = JSON.stringify([orders.map(({ id, spec, selection, siteMeasured }) => [id, spec, selection, siteMeasured]), rules]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const blocked = useMemo(() => new Map(orders.map((order) => [order.id, blockedBy(order, rules)])), [stamp]);
  const usable = orders.filter(({ id }) => blocked.get(id) === null);
  // Until the maker chooses, the biggest group with the same body sheets is chosen for them.
  const selected = picked ?? new Set((groupByBody(usable)[0] ?? []).map(({ id }) => id));
  const chosen = usable.filter(({ id }) => selected.has(id));
  const chosenKey = chosen.map(({ id }) => id).join();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const batch = useMemo(() => (chosen.length ? batchOf(chosen, rules) : null), [stamp, chosenKey]);
  const materials = new Set(batch?.plans.map(({ material }) => material));
  const fitting = shelf.filter(({ material }) => materials.has(material));
  const shelfKey = JSON.stringify(fitting.filter(({ id }) => !banned.has(id)).map(({ id, a, b, qty }) => [id, a, b, qty]));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const work = useMemo(() => (batch ? withShelf(batch, fitting.filter(({ id }) => !banned.has(id))) : null), [batch, shelfKey]);
  const sheets = useMemo(() => (work ? batchSheets(work.plans) : []), [work]);

  const isUsed = ({ id }: Remnant) => Boolean(work?.used.some((remnant) => remnant.id === id));
  const idle = fitting.filter((remnant) => !isUsed(remnant)).sort((p, q) => q.a * q.b - p.a * p.b);
  const place = new Map(orders.map(({ id }, i) => [id, i]));
  const pieceOf = ({ id }: NestPlacement): MapPiece => {
    const found = batch?.pieces.get(id);
    const at = found ? place.get(found.order.id)! : 0;
    return { no: found ? `${letterOf(at)}${found.no}` : "", order: at };
  };
  const flip = (set: ReadonlySet<string>, key: string) => {
    const next = new Set(set);
    if (!next.delete(key)) next.add(key);
    return next;
  };

  const finish = () =>
    void action.run(async () => {
      if (!work) return;
      try {
        const stale = isStale(chosen, work.used, await repo.listOrders(), await workshop.listRemnants());
        if (stale) throw new DataError("conflict", stale === "orders" ? text.changed : text.changedShelf);
        for (const { id } of chosen) await repo.setOrderStatus(id, "cut");
        const numbers = chosen.map(({ number }) => number).join(", ");
        const kept = work.offcuts.filter((offcut) => !thrown.has(offcutKey(offcut)));
        await updateShelf(workshop, work.used, kept, numbers);
        onDone({ numbers, stored: kept.reduce((sum, { qty }) => sum + qty, 0) });
        window.scrollTo({ top: 0 });
      } finally {
        await reload();
        setPicked(null);
        setThrown(new Set());
      }
    });
  const finishing = work ? (
    <Finish
      work={work}
      thrown={thrown}
      onThrow={(key) => setThrown((now) => flip(now, key))}
      busy={action.busy}
      error={action.error}
      onFinish={finish}
      onCsv={() => downloadCsv(t.maker.parts.csvFile(`${text.file}-${todayIso()}`), partsCsv(batch!.lists.map(({ order, rows }) => ({ number: order.number, rows }))))}
    />
  ) : null;

  return (
    <>
      <div className="grid gap-5 px-4 pt-6 sm:px-8 lg:px-10 lg:pt-10 print:hidden">
        {notice}
        <PageHeading title={text.title} intro={text.intro} />
      </div>
      {batch && work ? <Figures alone={batch.alone} joined={batch.joined} work={work} several={chosen.length > 1} /> : null}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 px-4 pb-12 pt-7 sm:px-8 xl:grid-cols-[17.5rem_minmax(0,1fr)] lg:px-10 lg:pt-10 print:block print:p-0">
        <aside className="grid content-start gap-7 print:hidden">
          <section>
            <h2 className="text-[1.6rem]">{text.orders}</h2>
            <div className="mt-3 border-b border-line">
              {orders.map((order, i) => (
                <OrderRow key={order.id} order={order} index={i} blocked={blocked.get(order.id) ?? null} checked={selected.has(order.id)} onChange={() => setPicked(flip(selected, order.id))} />
              ))}
            </div>
          </section>
          {work ? (
            <section>
              <h2 className="text-[1.6rem]">{text.shelf}</h2>
              {fitting.length ? (
                <div className="mt-3 border-b border-line">
                  {[...fitting.filter(isUsed), ...idle.slice(0, allShelf ? undefined : SHOWN_IDLE)].map((remnant) => (
                    <ShelfRow key={remnant.id} remnant={remnant} work={work} checked={!banned.has(remnant.id)} onChange={() => setBanned((now) => flip(now, remnant.id))} />
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-graphite-soft">{text.shelfEmpty}</p>
              )}
              {!allShelf && idle.length > SHOWN_IDLE ? (
                <button type="button" className={LINK} onClick={() => setAllShelf(true)}>
                  {text.otherShelf(idle.length - SHOWN_IDLE)}
                </button>
              ) : null}
            </section>
          ) : null}
          <div className="hidden xl:block">{finishing}</div>
        </aside>
        {batch && work ? (
          <div className="grid min-w-0 content-start gap-12 print:block">
            {batch.joined > batch.alone ? <Message tone="warning" className="print:hidden">{text.worse}</Message> : null}
            <div className="hidden print:block">
              <p className="text-xl font-semibold">{text.title}, {formatDate(todayIso())}</p>
              <p className="mb-4">{chosen.map(({ id, number, customer }) => `${letterOf(place.get(id)!)}: ${number}, ${customer.name}`).join(". ")}. {text.labels}</p>
            </div>
            {work.plans.map((plan) => (
              <section key={plan.material} className="min-w-0 print:mb-6">
                <h2 className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-head print:block print:break-after-avoid print:text-[14pt]">
                  {t.engine.materials[plan.material]}
                  <span className="font-sans text-base font-normal tracking-normal text-graphite-soft">
                    {plan.fromShelf.length ? text.sheetsAndShelf(plan.nest.sheets.length) : t.maker.plan.sheets(plan.nest.sheets.length)}
                  </span>
                </h2>
                {plan.nest.unplaced.length ? <Message tone="error" className="mt-3">{t.maker.plan.unplaced}</Message> : null}
                <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-7 xl:grid-cols-2 print:block">
                  {sheets.map((sheet, i) => (sheet.material === plan.material ? <SheetFigure key={sheet.key} sheet={sheet} whole={plan.nest.sheet.length} pieceOf={pieceOf} onOpen={() => setOpen(i)} /> : null))}
                </div>
              </section>
            ))}
            <section className="border-t-4 border-graphite pt-5 xl:hidden print:hidden">{finishing}</section>
            <Section title={t.maker.parts.title} className="print:break-before-page">
              <div className="grid grid-cols-[minmax(0,1fr)] gap-10 print:block">
                {batch.lists.map(({ order, rows }) => (
                  <div key={order.id} className="print:mb-8">
                    <h3 className="mb-3 flex items-center gap-3 text-lg tabular-nums print:break-after-avoid">
                      <Letter index={place.get(order.id)!} />
                      {order.number}. {sizeText(order.spec)}
                    </h3>
                    <PartsTable rows={rows} />
                  </div>
                ))}
              </div>
              <div className="mt-5">
                <PartsLegend />
              </div>
            </Section>
          </div>
        ) : (
          <p className="text-lg">{text.pick}</p>
        )}
      </div>
      <SheetViewer sheets={sheets} open={open} onOpen={setOpen} pieceOf={pieceOf} />
    </>
  );
}

function Letter({ index }: { index: number }) {
  return (
    <span aria-hidden className="display grid h-12 min-w-7 shrink-0 place-items-center border border-graphite px-1 text-[1.35rem] print:h-8" style={{ background: tintOf(index) }}>
      {letterOf(index)}
    </span>
  );
}

function Figures({ alone, joined, work, several }: { alone: number; joined: number; work: ShelfWork; several: boolean }) {
  const fromShelf = work.used.length > 0;
  const saves = alone - joined;
  const cells = [
    [text.alone, alone, ""],
    [text.joined, joined, several ? (saves > 0 ? text.saves(saves) : text.noSaving) : ""],
    [fromShelf ? text.withShelf : text.needed, work.sheets, fromShelf ? text.savesMore(joined - work.sheets) : ""],
  ] as const;
  return (
    <dl aria-live="polite" className="mt-5 grid grid-cols-3 border-y border-graphite lg:mt-8 print:hidden">
      {cells.map(([label, count, note], i) => (
        <div key={i} className={cx("flex flex-col px-3 py-3 sm:px-8 lg:px-10 lg:py-5", i < 2 ? "border-r border-line" : "bg-graphite text-paper")}>
          <dt className={cx("grow text-[15px] leading-tight lg:text-base", i < 2 && "text-graphite-soft")}>{label}</dt>
          <dd>
            <span className={cx("display mt-2 block text-[3.5rem] lg:text-[5.5rem]", i === 0 && "text-graphite-soft")}>
              {count}
              <span className="ml-1.5 text-[1.25rem] lg:text-[1.75rem]">{text.list}</span>
            </span>
            <span className="mt-1 block text-[15px] font-semibold leading-tight lg:text-lg">{note || "\u00A0"}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

function OrderRow({ order, index, blocked, checked, onChange }: { order: Order; index: number; blocked: string | null; checked: boolean; onChange: () => void }) {
  return (
    <label className="grid min-h-22 cursor-pointer grid-cols-[1.75rem_auto_minmax(0,1fr)_auto] items-center gap-2.5 border-t border-line py-2.5 has-disabled:cursor-not-allowed">
      <input type="checkbox" className={CHECK} checked={!blocked && checked} disabled={blocked !== null} onChange={onChange} />
      <Letter index={index} />
      <span className="min-w-0">
        <span className="display text-[1.5rem]">{order.number}</span>
        <span className="mt-0.5 block break-words text-[15px] leading-tight text-graphite-soft">
          {order.customer.name}
          <span className="block">{variantName(order.selection)}</span>
        </span>
        {blocked ? <span className="mt-0.5 block text-[15px] font-medium leading-tight text-danger">{blocked}</span> : null}
      </span>
      <Furniture small spec={order.spec} selection={order.selection} scale="0.026" />
    </label>
  );
}

function ShelfRow({ remnant, work, checked, onChange }: { remnant: Remnant; work: ShelfWork; checked: boolean; onChange: () => void }) {
  const cuts = work.plans.flatMap(({ fromShelf }) => fromShelf).filter((cut) => cut.remnant.id === remnant.id);
  const pieces = cuts.reduce((sum, { placements }) => sum + placements.length, 0);
  return (
    <label className="grid cursor-pointer grid-cols-[1.75rem_minmax(0,1fr)] items-start gap-3 border-t border-line py-3">
      <input type="checkbox" className={cx(CHECK, "mt-1")} checked={checked} onChange={onChange} />
      <span>
        <span className="display text-[1.5rem]">{pairText(remnant.a, remnant.b)}</span>
        {remnant.qty > 1 ? <span className="ml-2">{t.maker.remnants.pieces(remnant.qty)}</span> : null}
        <span className="mt-0.5 block text-[15px] leading-tight text-graphite-soft">
          {t.engine.materials[remnant.material]}. {pieces ? text.shelfUsed(pieces) : checked ? text.shelfIdle : text.shelfOff}
        </span>
      </span>
    </label>
  );
}

interface FinishProps {
  work: ShelfWork;
  thrown: ReadonlySet<string>;
  onThrow: (key: string) => void;
  busy: boolean;
  error: string | null;
  onFinish: () => void;
  onCsv: () => void;
}

function Finish({ work: { offcuts }, thrown, onThrow, busy, error, onFinish, onCsv }: FinishProps) {
  const [all, setAll] = useState(false);
  const shown = all ? offcuts : offcuts.slice(0, SHOWN_OFFCUTS);
  return (
    <>
      <h2 className="text-[1.6rem]">{text.toStore}</h2>
      {offcuts.length ? (
        <div className="mt-3 border-b border-line">
          {shown.map((offcut) => (
            <label key={offcutKey(offcut)} className="flex min-h-14 cursor-pointer items-center gap-3 border-t border-line py-1.5">
              <input type="checkbox" className={CHECK} checked={!thrown.has(offcutKey(offcut))} onChange={() => onThrow(offcutKey(offcut))} />
              <span className="min-w-0">
                <span className="display whitespace-nowrap text-[1.35rem]">{pairText(offcut.a, offcut.b)}</span>
                {offcut.qty > 1 ? <span className="ml-2">{t.maker.remnants.pieces(offcut.qty)}</span> : null}
                <span className="block text-[15px] leading-tight text-graphite-soft">{t.engine.materials[offcut.material]}</span>
              </span>
            </label>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-graphite-soft">{text.toStoreNone}</p>
      )}
      {offcuts.length > shown.length ? (
        <button type="button" className={LINK} onClick={() => setAll(true)}>
          {text.moreOffcuts(offcuts.length - shown.length)}
        </button>
      ) : null}
      {error ? <Message tone="error" className="mt-3">{error}</Message> : null}
      <Button className="mt-3 min-h-14 w-full text-lg" disabled={busy} onClick={onFinish}>
        {text.finish}
      </Button>
      <div className="mt-2.5 grid gap-2.5">
        <Button tone="secondary" className="min-h-13" onClick={() => window.print()}>
          {text.printTitle}
        </Button>
        <Button tone="secondary" className="min-h-13" onClick={onCsv}>
          {t.maker.parts.csv}
        </Button>
      </div>
    </>
  );
}

interface SheetFigureProps {
  sheet: PlanSheet;
  /** Length of a new sheet: a shelf piece is drawn at the same scale. */
  whole: number;
  pieceOf: (piece: NestPlacement) => MapPiece;
  onOpen: () => void;
}

function SheetFigure({ sheet, whole, pieceOf, onOpen }: SheetFigureProps) {
  const { material, index, placements, shelf } = sheet;
  const caption = shelf ? text.fromShelf(placements.length) : text.sheetName(index, placements.length);
  return (
    <figure data-sheet={sheet.key} data-pieces={placements.length} className="min-w-0 self-start print:mb-4 print:break-inside-avoid">
      <div style={shelf ? { width: `${Math.min(100, (sheet.sheet.length / whole) * 100)}%` } : undefined}>
        <SheetMap
          sheet={sheet.sheet}
          placements={placements}
          offcuts={sheet.offcuts}
          grain={MATERIALS[material].grain}
          pieceOf={pieceOf}
          title={shelf ? `${t.engine.materials[material]}. ${caption}` : t.maker.plan.sheetLabel(t.engine.materials[material], index, placements.length)}
        />
      </div>
      <figcaption className="mt-1.5 flex items-center justify-between gap-3">
        <span className="font-semibold">
          <span className="hidden print:inline">
            <MaterialName material={material} />.{" "}
          </span>
          {caption}
        </span>
        <button type="button" className={cx(LINK, "print:hidden")} onClick={onOpen}>
          {text.enlarge}
        </button>
      </figcaption>
    </figure>
  );
}
