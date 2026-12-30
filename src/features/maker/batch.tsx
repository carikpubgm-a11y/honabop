"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { Button, ButtonLink, Message } from "@/components/ui";
import { samples } from "@/content/samples";
import { DataError, MATERIALS, VARIANTS, type NestPlacement, type Order, type Remnant, type Repository, type WorkshopRepository } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { specForSelection } from "@/lib/engine";
import { formatDate, todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import { batchOf, batchSheets, blockedBy, groupByBody, groupByMaterials, isStale, letterOf, offcutKey, withShelf, type ShelfWork } from "./batch-work";
import { downloadCsv, downloadText } from "./csv";
import { hasDoors, sizeText, variantName } from "./describe";
import { sheetsDxf } from "./dxf";
import { restoreShelf, updateShelf } from "./logic/remnants";
import { MEASURE_ANCHOR, orderPath } from "./next-step";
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
const SHOWN_OFFCUTS = 3;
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
  const [done, setDone] = useState<Done | null>(null);
  const undoing = useAction();

  if (error && !data) return <Page><Message tone="error">{error}</Message></Page>;
  if (!data) return <Page><Loading /></Page>;
  const accepted = data.orders.filter((order) => order.status === "accepted");
  const undo = (work: Done) =>
    void undoing.run(async () => {
      try {
        await undoCut(repo, workshop, work);
        setDone(null);
      } finally {
        await reload();
      }
    });
  const finished = done ? (
    <div className="grid gap-2 print:hidden">
      <div role="status" className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-md bg-graphite px-5 py-3 text-paper print:hidden">
        <span>
          <b className="font-semibold">{text.finished(done.orders.map(({ number }) => number).join(", "))}.</b> {text.finishedStore(done.stored.reduce((sum, { qty }) => sum + qty, 0))}
        </span>
        <span className="flex flex-wrap gap-x-6">
          <button type="button" disabled={undoing.busy} onClick={() => undo(done)} className={cx(LINK, "focus-visible:outline-paper")}>
            {t.maker.undo}
          </button>
          <Link href="/usta/qoldiqlar" className={cx(LINK, "flex items-center focus-visible:outline-paper")}>
            {text.seeStore}
          </Link>
        </span>
      </div>
      {undoing.error ? <Message tone="error">{undoing.error}</Message> : null}
    </div>
  ) : null;
  if (!accepted.length)
    return (
      <Page className="grid grid-cols-[minmax(0,1fr)] gap-6">
        {finished}
        <EmptyBatch />
      </Page>
    );
  return <Batch orders={groupByMaterials(accepted).flat()} shelf={data.shelf} notice={finished} reload={reload} onDone={setDone} />;
}

interface Done {
  orders: { id: string; number: string }[];
  used: Remnant[];
  stored: Remnant[];
}

/** Everything one press did, taken back: the orders and the shelf together, or nothing at all. */
async function undoCut(repo: Repository, workshop: WorkshopRepository, { orders, used, stored }: Done) {
  const now = await repo.listOrders();
  if (!orders.every(({ id }) => now.find((order) => order.id === id)?.status === "cut")) throw new DataError("conflict", text.toolate);
  if (!(await restoreShelf(workshop, used, stored))) throw new DataError("conflict", text.toolate);
  for (const { id } of orders) await repo.setOrderStatus(id, "accepted");
}

interface BatchProps {
  /** Accepted ones, those of the same materials side by side. */
  orders: Order[];
  shelf: Remnant[];
  notice: React.ReactNode;
  reload: () => Promise<void>;
  onDone: (done: Done) => void;
}

function Batch({ orders, shelf, notice, reload, onDone }: BatchProps) {
  const { repo, workshop, maker } = useCabinet();
  const rules = maker.hardwareRules;
  const [picked, setPicked] = useState<ReadonlySet<string> | null>(null);
  const [banned, setBanned] = useState<ReadonlySet<string>>(new Set());
  const [thrown, setThrown] = useState<ReadonlySet<string>>(new Set());
  const [allShelf, setAllShelf] = useState(false);
  const [listed, setListed] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const action = useAction();

  // By value: another window coming back to front brings the same orders in new objects.
  const stamp = JSON.stringify([orders.map(({ id, spec, selection, siteMeasured, cutRules }) => [id, spec, selection, siteMeasured, cutRules]), rules]);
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
  // Those that change something can be ticked off, the rest only stand on the shelf.
  const choices = fitting.filter((remnant) => isUsed(remnant) || banned.has(remnant.id));
  const idle = fitting.filter((remnant) => !choices.includes(remnant)).sort((p, q) => q.a * q.b - p.a * p.b);
  // Letters go to what can be cut: they are what stands on the pieces.
  const place = new Map(usable.map(({ id }, i) => [id, i]));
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
        const kept = work.offcuts.filter((offcut) => !thrown.has(offcutKey(offcut)));
        const stored = await updateShelf(workshop, work.used, kept, chosen.map(({ number }) => number).join(", "));
        onDone({ orders: chosen.map(({ id, number }) => ({ id, number })), used: work.used, stored });
        window.scrollTo({ top: 0 });
      } finally {
        await reload();
        setPicked(null);
        setThrown(new Set());
      }
    });
  const saveDxf = () => downloadText(t.maker.dxf.file(`${text.file}-${todayIso()}`), sheetsDxf(sheets, (piece) => pieceOf(piece).no), "application/dxf");
  const finishing = work ? (
    <Finish
      work={work}
      thrown={thrown}
      onThrow={(key) => setThrown((now) => flip(now, key))}
      busy={action.busy}
      error={action.error}
      onFinish={finish}
      onDxf={saveDxf}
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
      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 px-4 pb-28 pt-7 sm:px-8 lg:pb-12 xl:grid-cols-[17.5rem_minmax(0,1fr)] lg:px-10 lg:pt-10 print:block print:p-0">
        <aside className="flex flex-col gap-7 print:hidden">
          <section>
            <h2 className="text-[1.6rem]">{text.orders}</h2>
            <div className="mt-3 border-b border-line">
              {orders.map((order) => (
                <OrderRow key={order.id} order={order} index={place.get(order.id) ?? null} blocked={blocked.get(order.id) ?? null} checked={selected.has(order.id)} onChange={() => setPicked(flip(selected, order.id))} />
              ))}
            </div>
          </section>
          {work ? (
            <section>
              <h2 className="text-[1.6rem]">{text.shelf}</h2>
              {choices.length ? (
                <div className="mt-3 border-b border-line">
                  {choices.map((remnant) => (
                    <ShelfRow key={remnant.id} remnant={remnant} work={work} checked={!banned.has(remnant.id)} onChange={() => setBanned((now) => flip(now, remnant.id))} />
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-graphite-soft">{idle.length ? text.shelfNone : text.shelfEmpty}</p>
              )}
              {idle.length ? (
                <button type="button" aria-expanded={allShelf} className={LINK} onClick={() => setAllShelf(!allShelf)}>
                  {text.otherShelf(idle.length)}
                </button>
              ) : null}
              {allShelf ? (
                <ul className="border-b border-line">
                  {idle.map(({ id, a, b, qty, material }) => (
                    <li key={id} className="border-t border-line py-2 text-[15px] leading-tight text-graphite-soft">
                      <span className="display mr-2 text-[1.35rem] text-graphite">{pairText(a, b)}</span>
                      {qty > 1 ? `${t.maker.remnants.pieces(qty)}, ` : null}
                      {t.engine.materials[material]}. {text.shelfIdle}
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}
          <div className="sticky top-8 hidden xl:block">{finishing}</div>
        </aside>
        {batch && work ? (
          <div className="grid min-w-0 content-start gap-12 print:block">
            {batch.joined > batch.alone ? <Message tone="warning" className="print:hidden">{text.worse}</Message> : null}
            <div className="hidden print:block">
              <p className="text-xl font-semibold">{text.title}, {formatDate(todayIso())}</p>
              <p className="mb-4">{chosen.map(({ id, number, customer }) => `${letterOf(place.get(id)!)}: ${number}, ${customer.name}`).join(". ")}. {text.labels}</p>
            </div>
            {/* On a phone the other buttons come after ten drawings; the saw needs its file first. */}
            <div className="-mb-4 items-center gap-4 sm:flex xl:hidden print:hidden">
              <Button tone="secondary" className="min-h-13 shrink-0 max-sm:w-full" onClick={saveDxf}>
                {t.maker.dxf.download}
              </Button>
              <p className="text-[15px] text-graphite-soft max-sm:mt-2">{t.maker.dxf.hint}</p>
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
            <Section title={text.partsOf(chosen.map(({ number }) => number).join(", "))} className="print:break-before-page">
              <button type="button" aria-expanded={listed} onClick={() => setListed(!listed)} className={cx(LINK, "print:hidden")}>
                {listed ? t.maker.calendar.less : t.maker.open}
              </button>
              <div className={cx("mt-4 grid-cols-[minmax(0,1fr)] gap-10 print:block", listed ? "grid" : "hidden")}>
                {batch.lists.map(({ order, rows }) => (
                  <div key={order.id} className="print:mb-8">
                    <h3 className="mb-3 flex items-center gap-3 text-lg tabular-nums print:break-after-avoid">
                      <Letter index={place.get(order.id)!} />
                      {order.number}. {sizeText(order.spec)}
                    </h3>
                    <PartsTable rows={rows} />
                  </div>
                ))}
                <PartsLegend />
              </div>
            </Section>
          </div>
        ) : (
          <Nothing blocked={usable.length ? [] : orders.filter(({ siteMeasured }) => !siteMeasured)} />
        )}
      </div>
      {work ? (
        <div className="fixed inset-x-0 bottom-16 z-20 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 border-t border-line bg-paper px-4 py-2.5 sm:px-8 lg:hidden print:hidden">
          <span className="display text-[1.6rem]">{text.bar(work.sheets)}</span>
          <Button className="min-h-13 text-lg" disabled={action.busy} onClick={finish}>
            {text.finish}
          </Button>
        </div>
      ) : null}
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

function OrderRow({ order, index, blocked, checked, onChange }: { order: Order; index: number | null; blocked: string | null; checked: boolean; onChange: () => void }) {
  return (
    <label className="grid min-h-22 cursor-pointer grid-cols-[1.75rem_auto_minmax(0,1fr)_auto] items-center gap-2.5 border-t border-line py-2.5 has-disabled:cursor-not-allowed">
      <input type="checkbox" className={CHECK} checked={!blocked && checked} disabled={blocked !== null} onChange={onChange} />
      {index === null ? <span /> : <Letter index={index} />}
      <span className="min-w-0">
        <span className="display text-[1.5rem]">{order.number}</span>
        <span className="mt-0.5 block break-words text-[15px] leading-tight text-graphite-soft">
          {order.customer.name}
          <span className="block">
            {t.engine.materials[VARIANTS[order.selection.tier][order.selection.variant].body]}
            {hasDoors(order.spec) ? `, ${text.front(variantName(order.selection))}` : null}
          </span>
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
  onDxf: () => void;
}

function Finish({ work: { offcuts }, thrown, onThrow, busy, error, onFinish, onCsv, onDxf }: FinishProps) {
  const [all, setAll] = useState(false);
  const shown = all ? offcuts : offcuts.slice(0, SHOWN_OFFCUTS);
  return (
    <>
      {error ? <Message tone="error" className="mb-3">{error}</Message> : null}
      <div className="hidden lg:block">
        <Button className="min-h-14 w-full text-lg" disabled={busy} onClick={onFinish}>
          {text.finish}
        </Button>
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-2.5">
        <Button tone="secondary" className="min-h-13 px-2" onClick={() => window.print()}>
          {text.printTitle}
        </Button>
        <Button tone="secondary" className="min-h-13 px-2" onClick={onCsv}>
          {text.csv}
        </Button>
        <Button tone="secondary" className="col-span-2 min-h-13 px-2 max-xl:hidden" onClick={onDxf}>
          {t.maker.dxf.download}
        </Button>
      </div>
      <p className="mt-2 text-[15px] text-graphite-soft max-xl:hidden">{t.maker.dxf.hint}</p>
      <h2 className="mt-7 text-[1.6rem]">{text.toStore}</h2>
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
    </>
  );
}

/** Nothing to draw: either nothing is ticked, or everything waits for a tape measure. */
function Nothing({ blocked }: { blocked: Order[] }) {
  if (!blocked.length) return <p className="text-lg">{text.pick}</p>;
  return (
    <div className="grid content-start justify-items-start gap-4">
      <h2 className="text-head">{text.waitTitle(blocked.map(({ number }) => number).join(", "))}</h2>
      <p className="max-w-md text-lg text-graphite-soft">{text.waitText}</p>
      <div className="mt-2 grid gap-2.5 sm:flex sm:flex-wrap">
        {blocked.map(({ id, number }) => (
          <ButtonLink key={id} href={`${orderPath(id)}#${MEASURE_ANCHOR}`} className="min-h-13">
            {text.waitAction(number)}
          </ButtonLink>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-6">
        {blocked.map((order) => (
          <Furniture key={order.id} spec={order.spec} selection={order.selection} scale="0.09" shadow="light" />
        ))}
      </div>
    </div>
  );
}

const EXAMPLE = ["bolalar-shkafi", "eman-yotoqxona-shkafi"] as const;

/** No accepted order: the page shows on two sample wardrobes what it is for. */
function EmptyBatch() {
  const example = useMemo(() => {
    const pair = EXAMPLE.map((slug) => samples.find((sample) => sample.slug === slug)!).map(({ spec, selection }, i) => ({ id: String(i), number: letterOf(i), spec: specForSelection(spec, selection), selection }));
    const batch = batchOf(pair);
    // The sheet that explains it best: pieces of both.
    const orderOf = ({ id }: NestPlacement) => batch.pieces.get(id)!;
    const sheets = batchSheets(withShelf(batch, []).plans);
    const sheet = sheets.find(({ placements }) => new Set(placements.map((piece) => orderOf(piece).order.id)).size > 1) ?? sheets[0]!;
    const pieceOf = (piece: NestPlacement): MapPiece => ({ no: `${orderOf(piece).order.number}${orderOf(piece).no}`, order: Number(orderOf(piece).order.id) });
    return { pair, batch, sheet, pieceOf };
  }, []);
  const { pair, batch, sheet, pieceOf } = example;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] lg:gap-14">
      <div className="grid content-start justify-items-start gap-6">
        <PageHeading title={text.emptyTitle} intro={text.emptyText} />
        <ButtonLink href="/usta/buyurtmalar" className="min-h-13">{text.toOrders}</ButtonLink>
      </div>
      <figure className="min-w-0 rounded-md bg-paper-deep p-4 sm:p-7">
        <span className="rounded-sm bg-paper px-2 py-0.5 text-sm">{text.sampleTag}</span>
        <figcaption className="mt-3 text-lg">{text.sampleText(batch.alone, batch.joined)}</figcaption>
        <div aria-hidden className="mb-6 mt-5 flex items-end justify-center gap-8 sm:gap-14">
          {pair.map(({ id, spec, selection }, i) => (
            <span key={id} className="flex items-end gap-3">
              <Letter index={i} />
              <Furniture spec={spec} selection={selection} scale="0.052" shadow="light" />
            </span>
          ))}
        </div>
        <SheetMap
          sheet={sheet.sheet}
          placements={sheet.placements}
          offcuts={sheet.offcuts}
          grain={MATERIALS[sheet.material].grain}
          pieceOf={pieceOf}
          title={`${text.sampleTag}. ${t.engine.materials[sheet.material]}`}
        />
      </figure>
    </div>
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
