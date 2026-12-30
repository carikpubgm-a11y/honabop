"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { Button, ButtonLink, Message, SamplePriceTag } from "@/components/ui";
import { MATERIALS, VARIANTS, kindOf, type CalendarEvent, type FurnitureBuild, type NestPlacement, type Order, type QuoteLine } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { issueText } from "@/lib/data/rules";
import { formatDate, formatNumber, formatSom, todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import { RoomStage, type DoorState } from "@/features/viewer3d/room-stage";
import { downloadCsv, downloadText } from "./csv";
import { formatDecimal, formatPhone, hasDoors, insideText, selectionName, sizeText } from "./describe";
import { DocumentPreviews } from "./document-previews";
import { rulesConfirmed } from "./documents-list";
import { sheetsDxf } from "./dxf";
import { addDays } from "./logic/agenda";
import { Measurement } from "./measurement";
import { batchOf, blockedBy } from "./batch-work";
import { MEASURE_ANCHOR, orderPath } from "./next-step";
import { StageButton, StageStrip } from "./order-status";
import { partLabels } from "./labels-list";
import { isCut, sheetsOf, workOf, type OrderWork } from "./order-work";
import { builtDifferently, partsCsv } from "./parts";
import { HardwareList, PartsLegend, PartsTable } from "./parts-table";
import { Page, Price } from "./pieces";
import { SheetMap } from "./sheet-map";
import { SheetViewer } from "./sheet-viewer";
import { Loading, useCabinet } from "./shell";
import { useData } from "./use-data";

const text = t.maker.order;
/** A phone shows so many sheets before the button. */
const PHONE_SHEETS = 1;

export function MakerOrder({ id }: { id: string }) {
  const { repo, workshop } = useCabinet();
  const { data, error, setData } = useData(
    useCallback(async () => {
      const today = todayIso();
      const [order, orders, events] = await Promise.all([repo.getOrder(id), repo.listOrders(), workshop.listEvents(today, addDays(today, 400))]);
      return { order, orders, events: events.filter((event) => event.orderId === id && !event.done) };
    }, [repo, workshop, id]),
  );

  if (data?.order) return <OrderPage order={data.order} orders={data.orders} events={data.events} onChange={(order) => setData({ ...data, order })} />;
  if (error) return <Page><Message tone="error">{error}</Message></Page>;
  if (!data) return <Page><Loading /></Page>;
  return <OrderMissing />;
}

export function OrderMissing() {
  return (
    <Page className="grid justify-items-start gap-5">
      <h1 className="text-title">{t.maker.data.orderNotFound}</h1>
      <p>{text.missingText}</p>
      <ButtonLink href="/usta/buyurtmalar">{text.toList}</ButtonLink>
    </Page>
  );
}

const bodyOf = ({ selection }: Order) => VARIANTS[selection.tier][selection.variant].body;

/** The neighbour on the saw that spares the most sheets. Counted by the plan the cutting page draws. */
function CutTogether({ order, others }: { order: Order; others: Order[] }) {
  const { maker } = useCabinet();
  const rules = maker.hardwareRules;
  const stamp = JSON.stringify([[order, ...others].map(({ id, spec, selection, cutRules }) => [id, spec, selection, cutRules]), rules]);
  const best = useMemo(
    () =>
      others
        .filter((other) => blockedBy(other, rules) === null)
        .slice(0, 4)
        .map((other) => ({ number: other.number, batch: batchOf([order, other], rules) }))
        .map(({ number, batch }) => ({ number, saves: batch.alone - batch.joined }))
        .sort((a, b) => b.saves - a.saves)[0],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stamp],
  );
  if (!best || best.saves <= 0) return null;
  return (
    <>
      {text.together(best.number, best.saves)} <TextLink href="/usta/kesish">{text.toBatch}</TextLink>
    </>
  );
}

interface OrderPageProps {
  order: Order;
  orders: Order[];
  events: CalendarEvent[];
  onChange: (order: Order) => void;
}

function OrderPage({ order, orders, events, onChange }: OrderPageProps) {
  const { maker } = useCabinet();
  const { spec, selection, siteMeasured, cutRules, number } = order;
  const work = useMemo(() => workOf({ spec, selection, siteMeasured, cutRules }, maker.hardwareRules), [spec, selection, siteMeasured, cutRules, maker.hardwareRules]);
  const { build, rows, pieces } = work;
  const confirmed = rulesConfirmed(order, maker);
  const issues = [...build.errors, ...build.warnings];
  const partners = orders.filter((other) => other.id !== order.id && other.status === "accepted" && other.siteMeasured && bodyOf(other) === bodyOf(order));

  return (
    <>
      <div className="hidden print:mb-4 print:block">
        <p className="text-xl font-semibold">
          {text.heading(number)}. {order.customer.name}
        </p>
        <p>
          {sizeText(spec)}. {selectionName(selection)}. {formatDate(order.customer.preferredDate)}
        </p>
      </div>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] print:hidden">
        <Stage order={order} work={work} />
        <Summary order={order} work={work} events={events} onChange={onChange} />
      </div>
      <StageStrip order={order} />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-14 px-4 pb-28 pt-10 sm:px-8 lg:px-10 lg:py-14 print:block print:p-0">
        {issues.length ? (
          <div className="grid gap-3 print:hidden">
            {issues.map((issue) => (
              <Message key={`${issue.code}-${issue.section}-${issue.message}`} tone="warning">
                {issueText(issue)}
              </Message>
            ))}
          </div>
        ) : null}
        <Customer order={order} />
        {spec.mount === "wall-to-wall" ? (
          <div id={MEASURE_ANCHOR} className="scroll-mt-6">
            <Measurement order={order} onSaved={onChange} />
          </div>
        ) : null}

        {build.ok ? (
          <>
            <Part id="detallar" title={t.maker.parts.title} intro={t.maker.parts.count(pieces, rows.length)}>
              {siteMeasured ? (
                <div className="mt-5 flex flex-wrap gap-3 print:hidden">
                  <Button tone="secondary" onClick={() => window.print()}>
                    {t.maker.parts.print}
                  </Button>
                  <Button tone="secondary" onClick={() => downloadCsv(t.maker.parts.csvFile(number), partsCsv([{ number, rows }]))}>
                    {t.maker.parts.csv}
                  </Button>
                </div>
              ) : (
                <Message tone="warning" className="mt-5">
                  {t.maker.parts.preliminary}
                </Message>
              )}
              {builtDifferently(order, build) ? (
                <Message tone="warning" className="mt-5">
                  {isCut(order) && !cutRules ? text.rulesChangedCut : text.rulesChanged}
                </Message>
              ) : null}
              <div className="mt-5">
                <PartsTable rows={rows} />
              </div>
              <p className="mt-3 text-graphite-soft md:hidden print:hidden">{t.maker.parts.tapRow}</p>
              <div className="mt-5">
                <PartsLegend />
              </div>
            </Part>

            <Part
              id="mahkamlagich"
              title={t.maker.hardware.title}
              tag={confirmed ? null : t.maker.hardware.unconfirmed}
              intro={
                <>
                  {t.maker.hardware.total(work.fasteners)}{" "}
                  <TextLink href="/usta/qoidalar">{confirmed || cutRules ? t.maker.hardware.see : t.maker.hardware.check}</TextLink>
                </>
              }
              className="print:mt-6"
            >
              <div className="mt-5">
                <HardwareList build={build} selection={selection} />
              </div>
            </Part>

            <Part
              id="kesish"
              title={t.maker.plan.title}
              className="print:break-before-page"
              intro={
siteMeasured && partners.length && order.status === "accepted" ? <CutTogether order={order} others={partners} /> : undefined
              }
            >
              {siteMeasured ? <Sheets work={work} number={number} /> : <Message tone="warning" className="mt-5">{t.maker.plan.locked}</Message>}
            </Part>
          </>
        ) : (
          <Message tone="error">{text.cannotBuild}</Message>
        )}

        <PriceLines order={order} counts={build.ok ? build.hardware : null} />

        {build.ok ? (
          <Part
            id="hujjatlar"
            title={t.maker.documents.title}
            intro={siteMeasured ? `${t.maker.documents.text} ${t.maker.labels.about}` : t.maker.documents.locked}
            className="print:hidden"
            aside={
              siteMeasured ? (
                <span className="flex flex-wrap gap-3">
                  <ButtonLink tone="secondary" href={`${orderPath(order.id)}/yorliqlar`}>
                    {t.maker.labels.open(partLabels(work).length)}
                  </ButtonLink>
                  <ButtonLink tone="secondary" href={`${orderPath(order.id)}/hujjatlar`}>
                    {t.maker.documents.open}
                  </ButtonLink>
                </span>
              ) : null
            }
          >
            {siteMeasured ? <DocumentPreviews work={work} order={order} /> : null}
          </Part>
        ) : null}
      </div>
    </>
  );
}

function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="font-semibold text-graphite underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite print:hidden">
      {children}
    </Link>
  );
}

interface PartProps {
  id: string;
  title: string;
  tag?: string | null;
  intro?: ReactNode;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}

function Part({ id, title, tag, intro, aside, className, children }: PartProps) {
  return (
    <section id={id} className={cx("min-w-0 scroll-mt-6", className)}>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
            <h2 className="text-title print:text-[14pt]">{title}</h2>
            {tag ? <span className="rounded-sm bg-clay-pale px-2 py-1 font-medium">{tag}</span> : null}
          </div>
          {intro ? <p className="mt-3 max-w-3xl text-graphite-soft print:mt-1 print:text-black">{intro}</p> : null}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Stage({ order: { id, spec, selection, siteMeasured }, work: { build } }: { order: Order; work: OrderWork }) {
  const [doors, setDoors] = useState<DoorState>("closed");
  const kind = t.engine.kinds[kindOf(spec)];
  if (!build.ok) return <div className="hidden bg-paper-deep lg:block" />;
  // A variant may take the doors away, so the parts are asked, not the wish.
  const withDoors = hasDoors(spec) && build.parts.some((part) => part.name === "door");
  const tab = (state: DoorState, label: string) => (
    <button
      type="button"
      aria-pressed={doors === state}
      onClick={() => setDoors(state)}
      className={cx("min-h-14 border-r border-line px-2", doors === state ? "bg-paper-deep font-semibold" : "font-medium hover:bg-paper-deep/60")}
    >
      {label}
    </button>
  );
  return (
    <div className="min-w-0 lg:sticky lg:top-0 lg:self-start">
      <RoomStage
        build={build}
        selection={selection}
        doors={doors}
        label={text.viewerLabel(kind, sizeText(spec))}
        className="h-[21rem] lg:h-[calc(100dvh-8rem)] lg:min-h-[34rem]"
        pad={{ x: 200, top: 260, bottom: 220 }}
      >
        <span className="absolute left-4 top-4 rounded-sm bg-paper px-2 py-1 text-sm">{text.render}</span>
      </RoomStage>
      <div className={cx("grid border-b border-line", withDoors && "grid-cols-2 lg:grid-cols-[1fr_1fr_2fr]")}>
        {withDoors ? (
          <>
            {tab("closed", text.doorsClosed)}
            {tab("open", text.doorsOpen)}
          </>
        ) : null}
        <Link
          href={`${orderPath(id)}/detallar`}
          className={cx("flex min-h-14 items-center justify-center bg-graphite text-lg font-semibold text-paper hover:bg-graphite-deep", withDoors && "col-span-2 lg:col-span-1")}
        >
          {text.explode}
        </Link>
      </div>
      {siteMeasured ? null : <p className="bg-oak-pale px-4 py-2 text-center text-[15px]">{t.maker.parts.preliminary}</p>}
    </div>
  );
}

function Summary({ order, work, events, onChange }: { order: Order; work: OrderWork; events: CalendarEvent[]; onChange: (order: Order) => void }) {
  const { spec, selection, customer, quote, number, siteMeasured } = order;
  const facts = text.facts;
  const size = [spec.width, spec.height, spec.depth].map(formatNumber).join(" × ");
  return (
    <div className="flex min-w-0 flex-col px-4 py-6 sm:px-8 lg:px-8 lg:py-7">
      <Link href="/usta/buyurtmalar" className="inline-flex min-h-11 items-center self-start text-graphite-soft underline underline-offset-4">
        {text.toList}
      </Link>
      <h1 className="mt-1 text-graphite">
        <span className="block font-sans text-lg font-medium leading-snug tracking-normal">{text.word}</span>{" "}
        <span className="display block text-[clamp(3.5rem,19vw,5rem)] leading-[0.85]">{number}</span>
      </h1>
      <p className="display mt-3 whitespace-nowrap text-[clamp(1.6rem,8vw,1.9rem)]">
        {size} <span className="text-lg">{t.common.mm}</span>
      </p>
      <p className="mt-1 text-graphite-soft">
        {t.engine.kinds[kindOf(spec)]}. {selectionName(selection)}
      </p>
      <p className="mt-5 break-words text-xl font-semibold">{customer.name}</p>
      <p className="mt-0.5 text-graphite-soft">{t.maker.board.needed(formatDate(customer.preferredDate))}</p>
      {events.length ? (
        <p className="mt-1">
          <Link href="/usta/kalendar" className="font-medium underline decoration-line decoration-2 underline-offset-4">
            {events.map((event) => t.maker.board.planned(formatDate(event.date), event.time, t.maker.eventKinds[event.kind])).join(", ")}
          </Link>
        </p>
      ) : null}
      <a
        href={`tel:${customer.phone}`}
        aria-label={text.call(formatPhone(customer.phone))}
        className="mt-3 flex min-h-13 items-center justify-center rounded-md border border-graphite px-3 text-xl font-semibold tabular-nums hover:bg-graphite hover:text-paper"
      >
        {formatPhone(customer.phone)}
      </a>
      {work.build.ok ? (
        <div className="mt-6 border-b border-line">
          <Fact href="#detallar" value={work.pieces} name={facts.parts} action={facts.toParts} />
          <Fact href="#mahkamlagich" value={work.fasteners} name={facts.hardware} action={facts.toHardware} />
          <Fact href="#kesish" value={siteMeasured ? work.sheets : "–"} name={facts.sheets} action={siteMeasured ? facts.toSheets : facts.locked} />
          <Fact href={siteMeasured ? `${orderPath(order.id)}/hujjatlar` : "#hujjatlar"} value="A4" name={facts.documents} action={siteMeasured ? facts.toDocuments : facts.locked} />
        </div>
      ) : null}
      <div className="mt-auto pt-6">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="display whitespace-nowrap text-[2.25rem]">
            {formatNumber(quote.total)} <span className="text-lg">{t.common.som}</span>
          </span>
          {quote.isSample ? <SamplePriceTag /> : null}
          <a href="#narx" className="ml-auto inline-flex min-h-11 items-center text-[15px] text-graphite-soft underline decoration-line decoration-2 underline-offset-4">
            {text.priceLink}
          </a>
        </p>
        <div className="mt-3">
          <StageButton order={order} onChange={onChange} />
        </div>
      </div>
    </div>
  );
}

function Fact({ href, value, name, action }: { href: string; value: ReactNode; name: string; action: string }) {
  return (
    <Link href={href} className="grid min-h-13 grid-cols-[4rem_minmax(0,1fr)_auto] items-baseline gap-2 border-t border-line pb-2 pt-2.5 hover:bg-paper-deep">
      <b className="display text-[1.9rem]">{value}</b>
      <span className="text-lg">{name}</span>
      <span className="text-[15px] text-graphite-soft underline decoration-line decoration-2 underline-offset-4">{action}</span>
    </Link>
  );
}

function Customer({ order: { customer, images, token, spec } }: { order: Order }) {
  const details = [
    [text.address, customer.address],
    [text.floor, text.floorValue(customer.floor, customer.hasLift)],
    [text.inside, insideText(spec)],
    ...(customer.note ? [[text.note, customer.note] as const] : []),
  ] as const;
  return (
    <section aria-label={text.customerTitle} className="grid gap-x-14 gap-y-6 lg:grid-cols-2 print:hidden">
      <div className={cx("border-b border-line", !images.length && "lg:col-span-2 lg:grid lg:grid-cols-2 lg:gap-x-14")}>
        <dl className="contents">
        {details.map(([name, value]) => (
          <div key={name} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-4 border-t border-line py-2.5">
            <dt className="text-graphite-soft">{name}</dt>
            <dd className="whitespace-pre-line break-words">{value}</dd>
          </div>
        ))}
        </dl>
        <div className="border-t border-line">
          <Link href={`/b/${token}`} className="inline-flex min-h-11 items-center font-semibold underline decoration-line decoration-2 underline-offset-4">
            {text.customerLink}
          </Link>
        </div>
      </div>
      {images.length ? (
        <div>
          <p className="mb-2 text-graphite-soft">{text.photos}</p>
          <ul className="grid grid-cols-3 gap-2">
            {images.map((image, i) => (
              <li key={image.id} className="relative aspect-square overflow-hidden rounded-md bg-paper-deep">
                <Image src={image.url} alt={text.photoAlt(i + 1)} fill unoptimized className="object-contain" />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function Sheets({ work: { plans, numbers }, number }: { work: OrderWork; number: string }) {
  const sheets = useMemo(() => sheetsOf(plans), [plans]);
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const pieceOf = (piece: NestPlacement) => ({ no: String(numbers.get(piece.id) ?? ""), order: 0 });
  const board = plans[0]?.nest.sheet;
  const hidden = sheets.length - PHONE_SHEETS;
  return (
    <>
      {board ? (
        <p className="mt-3 max-w-3xl text-graphite-soft print:text-black">
          {t.maker.plan.sheets(sheets.length)}, {formatNumber(board.length)} × {formatNumber(board.width)} mm. <span className="max-md:hidden print:inline">{t.maker.plan.note(board.trim, board.kerf)}</span>
        </p>
      ) : null}
      {plans.some(({ nest }) => nest.unplaced.length) ? <Message tone="error" className="mt-4">{t.maker.plan.unplaced}</Message> : null}
      {sheets.length ? (
        <div className="mt-5 items-center gap-4 md:flex print:hidden">
          <Button tone="secondary" className="shrink-0" onClick={() => downloadText(t.maker.dxf.file(number), sheetsDxf(sheets, (piece) => pieceOf(piece).no), "application/dxf")}>
            {t.maker.dxf.download}
          </Button>
          <p className="text-graphite-soft max-md:mt-2">{t.maker.dxf.hint}</p>
        </div>
      ) : null}
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-8 xl:grid-cols-2 print:block">
        {sheets.map((item, i) => {
          const name = t.engine.materials[item.material];
          return (
            <figure key={item.key} className={cx("min-w-0 print:mb-4 print:break-inside-avoid", !all && i >= PHONE_SHEETS && "max-md:hidden print:block")}>
              <figcaption className="mb-1.5 flex items-center justify-between gap-3">
                <span className="font-semibold">
                  <span className="hidden print:inline">{number}. </span>
                  {name}, {t.maker.batch.sheetName(item.index, item.placements.length)}
                </span>
                <button type="button" onClick={() => setOpen(i)} className="min-h-11 shrink-0 font-semibold underline decoration-line decoration-2 underline-offset-4 print:hidden">
                  {t.maker.batch.enlarge}
                </button>
              </figcaption>
              <SheetMap
                sheet={item.sheet}
                placements={item.placements}
                offcuts={item.offcuts}
                grain={MATERIALS[item.material].grain}
                pieceOf={pieceOf}
                title={t.maker.plan.sheetLabel(name, item.index, item.placements.length)}
              />
            </figure>
          );
        })}
      </div>
      {/* On a phone the button and the drawings come first. */}
      {board ? <p className="mt-5 text-graphite-soft md:hidden print:hidden">{t.maker.plan.note(board.trim, board.kerf)}</p> : null}
      {!all && hidden > 0 ? (
        <Button tone="secondary" className="mt-5 min-h-13 w-full md:hidden" onClick={() => setAll(true)}>
          {text.moreSheets(hidden)}
        </Button>
      ) : null}
      <SheetViewer sheets={sheets} open={open} onOpen={setOpen} pieceOf={pieceOf} />
    </>
  );
}

const PRICED = ["hinges", "slides", "handles", "rails"] as const;

const lineName = (line: QuoteLine, counts: FurnitureBuild["hardware"] | null) =>
  line.key === "sheets" && line.material
    ? text.lineSheets(t.engine.materials[line.material])
    : line.key === "area" && line.material
      ? t.engine.materials[line.material]
      : line.key === "hardware" && counts
        ? text.lineHardware(PRICED.filter((key) => counts[key] > 0).map((key) => text.pricedHardware[key]))
        : t.engine.quoteLines[line.key];

function PriceLines({ order: { quote }, counts }: { order: Order; counts: FurnitureBuild["hardware"] | null }) {
  return (
    <Part id="narx" title={text.priceTitle} className="print:hidden">
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-x-16 gap-y-6 xl:grid-cols-[minmax(0,42rem)_minmax(0,1fr)]">
        <div className="max-w-2xl text-graphite-soft xl:order-last">
          <p className="text-lg text-graphite">{text.leadDays(quote.leadDays)}</p>
          <p className="mt-2">{text.pricesNote}</p>
          {quote.isSample ? <p className="mt-2">{text.sampleNote}</p> : null}
          <Link href="/usta/narxlar" className="mt-2 inline-flex min-h-11 items-center font-semibold text-graphite underline underline-offset-4">
            {text.toPrices}
          </Link>
        </div>
        <table className="w-full max-w-2xl tabular-nums">
          <tbody>
            {quote.lines.map((line) => (
              <tr key={`${line.key}-${line.material}`} className="border-b border-line align-baseline">
                <th scope="row" className="py-2 pr-3 text-left font-normal">
                  {lineName(line, counts)}
                  {line.unit === "job" ? null : (
                    <span className="block text-sm text-graphite-soft">
                      {formatDecimal(line.qty)} {text.units[line.unit]}
                    </span>
                  )}
                </th>
                <td className="whitespace-nowrap py-2 text-right">{formatSom(line.amount)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="display border-t-3 border-graphite align-baseline text-[1.75rem]">
              <th scope="row" className="py-3 pr-3 text-left">
                {text.total}
              </th>
              <td className="py-3 text-right">
                <Price amount={quote.total} sample={quote.isSample} className="justify-end [&_[data-testid=sample-price]]:font-sans [&_[data-testid=sample-price]]:leading-normal" />
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </Part>
  );
}
