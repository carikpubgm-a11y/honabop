"use client";

import Link from "next/link";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { Button, Message } from "@/components/ui";
import { cx } from "@/lib/cx";
import { formatNumber, formatSom, todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import { downloadCsv, toCsv } from "./csv";
import { formatDecimal } from "./describe";
import { monthlyReport, monthsForChart, sumOf, type MonthRow } from "./logic/report";
import { Page, PageHeading, Price, Section } from "./pieces";
import { isSampleOrder } from "./samples";
import { Loading, useCabinet } from "./shell";
import { useData } from "./use-data";

const text = t.maker.report;

/** "2027-01" -> "yanvar 2027" */
const monthName = (month: string) => `${t.maker.months[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`;
const million = (value: number) => (value ? text.million(formatDecimal(value / 1e6)) : "0");

export const reportCsv = (rows: MonthRow[]): string => {
  const { month, orders, installed, total, labor } = text.csvHeader;
  const line = (name: string, r: Omit<MonthRow, "month">) => [name, r.orders, r.installed, r.total, r.labor];
  return toCsv([[month, orders, installed, total, labor], ...rows.map((row) => line(monthName(row.month), row)), line(text.sum, sumOf(rows))]);
};

/** Sums of the orders in this cabinet, and nothing else. */
export function MakerReport() {
  const { repo } = useCabinet();
  const { data: orders, error } = useData(useCallback(() => repo.listOrders(), [repo]));
  const rows = useMemo(() => monthlyReport(orders ?? []), [orders]);

  if (error && !orders) return <Page><Message tone="error">{error}</Message></Page>;
  if (!orders) return <Page><PageHeading title={text.title} intro={text.intro} /><Loading /></Page>;
  if (!orders.length)
    return (
      <Page>
        <PageHeading title={text.emptyTitle} intro={text.emptyText} />
      </Page>
    );
  const today = todayIso();
  const sum = sumOf(rows);
  const sample = orders.some(({ quote }) => quote.isSample);
  const pretend = orders.filter(isSampleOrder).length;
  // What the maker has said yes to. A new request is not work yet.
  const agreed = sumOf(monthlyReport(orders.filter(({ status }) => status !== "new")));
  return (
    <>
      <div className="px-4 pt-6 sm:px-8 lg:px-10 lg:pt-10">
        <PageHeading title={text.title} intro={text.intro} />
        {pretend || sample ? (
          <Message tone="warning" className="mt-6 max-w-4xl">
            {pretend === orders.length ? <b className="font-semibold">{text.allSamples}</b> : pretend ? text.someSamples(pretend) : text.samplePrices}{" "}
            <Link href={pretend ? "/usta" : "/usta/narxlar"} className="whitespace-nowrap font-semibold underline underline-offset-4">
              {pretend ? text.toSamples : text.toPrices}
            </Link>
          </Message>
        ) : null}
      </div>
      <dl className="mt-6 grid border-y border-graphite lg:mt-10 lg:grid-cols-[1.3fr_1.3fr_0.6fr_0.6fr]">
        <Figure name={text.total} strong>
          <Price amount={sum.total} sample={sample} className={BIG} />
          <span className="mt-2 block text-paper/80">
            {text.agreed(agreed.orders)}: {formatSom(agreed.total)}
          </span>
        </Figure>
        <Figure name={text.labor}>
          <Price amount={sum.labor} sample={sample} className={BIG} />
        </Figure>
        <div className="grid grid-cols-2 lg:contents">
          <Figure name={text.ordersCount}><span className={BIG}>{formatNumber(sum.orders)}</span></Figure>
          <Figure name={text.installed}><span className={BIG}>{formatNumber(sum.installed)}</span></Figure>
        </div>
      </dl>
      <Page className="grid grid-cols-[minmax(0,1fr)] gap-14">
        <Section title={text.chart}>
          <Chart rows={monthsForChart(rows, today)} />
        </Section>
        <Section
          title={text.table}
          aside={
            <Button tone="secondary" className="min-h-12 print:hidden" onClick={() => downloadCsv(text.csvFile(today), reportCsv(rows))}>
              {text.csv}
            </Button>
          }
        >
          <table className="hidden w-full max-w-5xl text-right tabular-nums md:table">
            <thead>
              <tr className="border-b-3 border-graphite text-[15px]">
                <th scope="col" className="py-2 text-left">{text.month}</th>
                <th scope="col">{text.ordersCount}</th>
                <th scope="col">{text.installed}</th>
                <th scope="col">{text.labor}</th>
                <th scope="col">{text.total}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.month} className="border-b border-line">
                  <th scope="row" className="py-3 text-left font-normal">{monthName(row.month)}</th>
                  <td>{row.orders}</td>
                  <td>{row.installed}</td>
                  <td className="whitespace-nowrap">{formatSom(row.labor)}</td>
                  <td className="whitespace-nowrap font-semibold">{formatSom(row.total)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="text-lg font-semibold">
                <th scope="row" className="py-3 text-left">{text.sum}</th>
                <td>{sum.orders}</td>
                <td>{sum.installed}</td>
                <td className="whitespace-nowrap">{formatSom(sum.labor)}</td>
                <td className="whitespace-nowrap">{formatSom(sum.total)}</td>
              </tr>
            </tfoot>
          </table>
          <ul className="border-b border-line md:hidden">
            {rows.map((row) => (
              <li key={row.month} className="border-t border-line py-3">
                <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="display text-[1.4rem]">{monthName(row.month)}</span>
                  <span className="font-semibold tabular-nums">{formatSom(row.total)}</span>
                </p>
                <p className="mt-1 text-graphite-soft">
                  {t.maker.customers.orders(row.orders)}, {row.installed} {text.installed.toLowerCase()}. {text.labor}: {formatSom(row.labor)}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-5 max-w-3xl text-graphite-soft">{text.note}</p>
        </Section>
      </Page>
    </>
  );
}

const BIG = "display text-[clamp(2rem,9vw,2.5rem)] lg:text-[clamp(1.75rem,2.6vw,2.75rem)] [&_[data-testid=sample-price]]:font-sans [&_[data-testid=sample-price]]:text-[15px] [&_[data-testid=sample-price]]:tracking-normal";

function Figure({ name, strong, children }: { name: string; strong?: boolean; children: ReactNode }) {
  return (
    <div className={cx("border-b border-line px-4 py-4 last:border-b-0 sm:px-8 lg:border-b-0 lg:border-r lg:py-6 lg:first:pl-10 lg:last:border-r-0", strong && "bg-graphite text-paper")}>
      <dt className={strong ? undefined : "text-graphite-soft"}>{name}</dt>
      <dd className="mt-1.5">{children}</dd>
    </div>
  );
}

/** Six months, one measure, one colour. The month under the finger is dark, its exact sum stands above. */
function Chart({ rows }: { rows: MonthRow[] }) {
  const [active, setActive] = useState(rows.length - 1);
  const top = Math.max(...rows.map(({ total }) => total), 1);
  const now = rows[active]!;
  return (
    <div className="max-w-5xl">
      <p aria-live="polite" className="min-h-14 text-lg">
        {text.chartLabel(monthName(now.month), formatSom(now.total), now.orders)}
      </p>
      <div className="grid h-72 grid-cols-6 border-b border-graphite lg:h-80" onPointerLeave={() => setActive(rows.length - 1)}>
        {rows.map((row, i) => (
          <button
            key={row.month}
            type="button"
            aria-label={text.chartLabel(monthName(row.month), formatSom(row.total), row.orders)}
            onPointerEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onClick={() => setActive(i)}
            className="flex h-full min-w-0 flex-col items-center justify-end focus-visible:-outline-offset-3"
          >
            <span className={cx("mb-1.5 whitespace-nowrap text-[15px] tabular-nums lg:text-base", i === active ? "font-semibold" : "text-graphite-soft")}>{million(row.total)}</span>
            {/* The number above the bar takes its own room, the bar the rest. */}
            <span className="flex max-h-[calc(100%-2rem)] w-full grow-0 justify-center" style={{ height: `${(row.total / top) * 100}%` }}>
              <span className={cx("h-full w-3/5 max-w-16 rounded-t-[4px]", i === active ? "bg-graphite" : "bg-[#a9aaa6]")} />
            </span>
          </button>
        ))}
      </div>
      <div aria-hidden className="grid grid-cols-6 pt-2 text-center">
        {rows.map((row, i) => (
          <span key={row.month} className={cx("text-[15px] lg:text-base", i === active ? "font-semibold" : "text-graphite-soft")}>
            {t.maker.monthsShort[Number(row.month.slice(5)) - 1]}
          </span>
        ))}
      </div>
    </div>
  );
}
