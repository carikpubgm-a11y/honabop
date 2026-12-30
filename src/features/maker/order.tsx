"use client";

import Image from "next/image";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { Button, ButtonLink, Message, SamplePriceTag } from "@/components/ui";
import { ORDER_STATUSES, type Order, type QuoteLine } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { issueText, nextStatus, previousStatus } from "@/lib/data/rules";
import { buildWardrobe, materialCutList, planCutting } from "@/lib/engine";
import { formatDate, formatSom, todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import { downloadCsv } from "./csv";
import { CuttingPlan } from "./cutting-plan";
import { formatDecimal, formatPhone, selectionName, sizeText, variantName } from "./describe";
import { Measurement } from "./measurement";
import { builtDifferently, numbersByPart, partRows, partsCsv } from "./parts";
import { HardwareList, PartsLegend, PartsTable } from "./parts-table";
import { Price, Section } from "./pieces";
import { Loading, useCabinet } from "./shell";
import { useAction, useData } from "./use-data";

const text = t.maker.order;

const WardrobeViewer = dynamic(() => import("@/features/configurator/viewer/WardrobeViewer"), {
  ssr: false,
  loading: () => <p className="p-4 text-graphite-soft">{text.viewerLoading}</p>,
});

export function MakerOrder({ id }: { id: string }) {
  const { repo } = useCabinet();
  const { data, error, setData } = useData(useCallback(async () => ({ order: await repo.getOrder(id) }), [repo, id]));
  const setOrder = useCallback((order: Order) => setData({ order }), [setData]);

  if (data?.order) return <OrderPage order={data.order} onChange={setOrder} />;
  if (error) return <Message tone="error">{error}</Message>;
  if (!data) return <Loading />;
  return (
    <div className="grid justify-items-start gap-4 py-4">
      <h1 className="text-3xl">{t.maker.data.orderNotFound}</h1>
      <p>{text.missingText}</p>
      <ButtonLink href="/usta">{text.toList}</ButtonLink>
    </div>
  );
}

function OrderPage({ order, onChange }: { order: Order; onChange: (order: Order) => void }) {
  const { spec, selection, siteMeasured, number } = order;
  const { build, rows, plans } = useMemo(() => {
    const build = buildWardrobe(spec);
    return {
      build,
      rows: partRows(build, selection),
      plans: siteMeasured ? planCutting([{ cutList: materialCutList(build, selection).cutList, selection }]) : [],
    };
  }, [spec, selection, siteMeasured]);
  const numbers = useMemo(() => numbersByPart(rows), [rows]);
  const isCut = ORDER_STATUSES.indexOf(order.status) >= ORDER_STATUSES.indexOf("cut");
  const pieces = rows.reduce((sum, row) => sum + row.item.qty, 0);

  return (
    <div className="grid gap-10 print:block">
      <div className="hidden print:mb-4 print:block">
        <p className="text-xl font-semibold">
          {text.heading(number)}. {order.customer.name}
        </p>
        <p>
          {sizeText(spec)}. {selectionName(selection)}. {formatDate(order.customer.preferredDate)}
        </p>
      </div>

      <div className="print:hidden">
        <Link href="/usta" className="inline-flex min-h-11 items-center text-graphite-soft underline underline-offset-4">
          {text.toList}
        </Link>
        <h1 className="mt-1 text-3xl tabular-nums sm:text-4xl">{text.heading(number)}</h1>
        <StatusSteps order={order} onChange={onChange} />
      </div>

      <div className="grid gap-10 lg:grid-cols-[1.35fr_1fr] print:hidden">
        <Wardrobe order={order} build={build} />
        <CustomerDetails order={order} />
      </div>

      {spec.mount === "wall-to-wall" ? <Measurement order={order} onSaved={onChange} /> : null}

      {build.ok ? (
        <>
          <Section
            title={t.maker.parts.title}
            aside={<span className="text-graphite-soft tabular-nums print:text-black">{t.maker.parts.count(pieces)}</span>}
          >
            {siteMeasured ? (
              <div className="mb-5 flex flex-wrap gap-3 print:hidden">
                <Button tone="secondary" onClick={() => window.print()}>
                  {t.maker.parts.print}
                </Button>
                <Button
                  tone="secondary"
                  onClick={() => downloadCsv(t.maker.parts.csvFile(number), partsCsv([{ number, rows }]))}
                >
                  {t.maker.parts.csv}
                </Button>
              </div>
            ) : (
              <Message tone="warning" className="mb-5">
                {t.maker.parts.preliminary}
              </Message>
            )}
            {builtDifferently(order, build) ? (
              <Message tone="warning" className="mb-5">
                {isCut ? text.rulesChangedCut : text.rulesChanged}
              </Message>
            ) : null}
            <PartsLegend />
            <PartsTable rows={rows} />
            <HardwareList build={build} selection={selection} />
          </Section>
          <Section title={t.maker.plan.title} className="print:break-before-page">
            {siteMeasured ? (
              <CuttingPlan plans={plans} name={number} labelOf={(piece) => String(numbers.get(piece.id) ?? "")} />
            ) : (
              <Message tone="warning">{t.maker.plan.locked}</Message>
            )}
          </Section>
        </>
      ) : (
        <Message tone="error">{text.cannotBuild}</Message>
      )}

      <PriceLines order={order} />
    </div>
  );
}

function StatusSteps({ order, onChange }: { order: Order; onChange: (order: Order) => void }) {
  const { repo } = useCabinet();
  const { busy, error, run } = useAction();
  const current = ORDER_STATUSES.indexOf(order.status);
  const next = nextStatus(order.status);
  const previous = previousStatus(order.status);
  const move = (status: Order["status"]) => void run(async () => onChange(await repo.setOrderStatus(order.id, status)));
  const mustMeasure = next === "cut" && !order.siteMeasured;

  return (
    <section aria-label={text.statusTitle} className="mt-5">
      <ol className="grid grid-cols-3 gap-x-2 gap-y-4 sm:grid-cols-6">
        {ORDER_STATUSES.map((status, i) => {
          const at = order.history.findLast((entry) => entry.status === status)?.at;
          const done = i <= current;
          return (
            <li
              key={status}
              aria-current={i === current ? "step" : undefined}
              className={cx("border-t-4 pt-2", done ? "border-graphite" : "border-line text-graphite-soft", i === current && "font-semibold")}
            >
              <span className="block">{t.maker.statuses[status]}</span>
              {done && at ? <span className="block text-sm font-normal text-graphite-soft">{formatDate(todayIso(new Date(at)))}</span> : null}
            </li>
          );
        })}
      </ol>
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
        {next && order.status !== "installed" ? (
          <Button disabled={busy || mustMeasure} onClick={() => move(next)}>
            {text.move[order.status]}
          </Button>
        ) : null}
        {previous ? (
          <Button tone="quiet" className="-ml-5" disabled={busy} onClick={() => move(previous)}>
            {text.undo(t.maker.statuses[previous])}
          </Button>
        ) : null}
      </div>
      {mustMeasure ? <p className="mt-3">{t.maker.data.measureFirst}</p> : null}
      {error ? (
        <Message tone="error" className="mt-3">
          {error}
        </Message>
      ) : null}
    </section>
  );
}

function Wardrobe({ order, build }: { order: Order; build: ReturnType<typeof buildWardrobe> }) {
  const [doorsOpen, setDoorsOpen] = useState(false);
  const { spec, selection } = order;
  return (
    <section aria-labelledby="wardrobe" className="min-w-0">
      <h2 id="wardrobe" className="mb-4 text-2xl">
        {text.wardrobeTitle}
      </h2>
      {build.ok ? (
        <WardrobeViewer
          build={build}
          selection={selection}
          doorsOpen={doorsOpen}
          showDimensions
          label={text.viewerLabel(sizeText(spec))}
          className="h-[22rem] w-full overflow-hidden rounded-md bg-paper-deep sm:h-[28rem]"
        />
      ) : null}
      {spec.doors ? (
        <Button tone="secondary" className="mt-3" onClick={() => setDoorsOpen(!doorsOpen)}>
          {doorsOpen ? text.closeDoors : text.openDoors}
        </Button>
      ) : null}
      <dl className="mt-5 grid gap-3">
        <Detail name={text.size}>
          <span className="block whitespace-nowrap text-lg font-semibold tabular-nums sm:text-xl">{sizeText(spec)}</span>
          <span className="text-sm text-graphite-soft">{text.sizeNote}</span>
        </Detail>
        <Detail name={text.sectionsLabel}>{spec.sections.map((kind) => t.maker.sections[kind]).join(", ")}</Detail>
        <Detail name={text.material}>
          {t.maker.tiers[selection.tier]}, {variantName(selection)}
        </Detail>
      </dl>
      {[...build.errors, ...build.warnings].map((issue) => (
        <Message key={`${issue.code}-${issue.section}`} tone="warning" className="mt-4">
          {issueText(issue)}
        </Message>
      ))}
    </section>
  );
}

function Detail({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[5.5rem_1fr] gap-x-4">
      <dt className="text-graphite-soft">{name}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

function CustomerDetails({ order: { customer, images, token } }: { order: Order }) {
  return (
    <section aria-labelledby="customer" className="min-w-0">
      <h2 id="customer" className="mb-4 text-2xl">
        {text.customerTitle}
      </h2>
      <p className="break-words text-xl font-semibold">{customer.name}</p>
      <a
        href={`tel:${customer.phone}`}
        aria-label={text.call(formatPhone(customer.phone))}
        className="mt-3 flex min-h-12 items-center justify-center rounded-md border border-graphite px-4 text-xl font-semibold tabular-nums hover:bg-graphite hover:text-paper"
      >
        {formatPhone(customer.phone)}
      </a>
      <dl className="mt-5 grid gap-3">
        <Detail name={text.address}>{customer.address}</Detail>
        <Detail name={text.floor}>{text.floorValue(customer.floor, customer.hasLift)}</Detail>
        <Detail name={text.preferredDate}>{formatDate(customer.preferredDate)}</Detail>
        {customer.note ? (
          <Detail name={text.note}>
            <span className="whitespace-pre-line">{customer.note}</span>
          </Detail>
        ) : null}
      </dl>
      {images.length ? (
        <>
          <h3 className="mb-2 mt-6 text-lg">{text.photos}</h3>
          <ul className="grid grid-cols-3 gap-2">
            {images.map((image, i) => (
              <li key={image.id} className="relative aspect-square overflow-hidden rounded-md bg-paper-deep">
                <Image src={image.url} alt={text.photoAlt(i + 1)} fill unoptimized className="object-contain" />
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <Link href={`/b/${token}`} className="mt-4 inline-flex min-h-11 items-center underline underline-offset-4">
        {text.customerLink}
      </Link>
    </section>
  );
}

const lineName = (line: QuoteLine) =>
  line.key === "sheets" && line.material
    ? text.lineSheets(t.engine.materials[line.material])
    : line.key === "area" && line.material
      ? t.engine.materials[line.material]
      : t.engine.quoteLines[line.key];

function PriceLines({ order: { quote } }: { order: Order }) {
  return (
    <Section title={text.priceTitle} aside={
        <span className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          {quote.isSample ? <SamplePriceTag /> : null}
          {text.leadDays(quote.leadDays)}
        </span>
      } className="print:hidden">
      <table className="w-full max-w-2xl tabular-nums">
        <tbody>
          {quote.lines.map((line) => (
            <tr key={`${line.key}-${line.material}`} className="border-b border-line align-baseline">
              <th scope="row" className="py-2 pr-3 text-left font-normal">
                {lineName(line)}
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
          <tr className="align-baseline text-xl font-semibold">
            <th scope="row" className="py-3 pr-3 text-left">
              {text.total}
            </th>
            <td className="py-3 text-right">
              <Price amount={quote.total} sample={quote.isSample} className="justify-end" />
            </td>
          </tr>
        </tfoot>
      </table>
    </Section>
  );
}
