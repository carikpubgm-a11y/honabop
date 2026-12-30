"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, ButtonLink, Message } from "@/components/ui";
import type { Order } from "@/lib/contracts";
import { t } from "@/lib/i18n";
import { siteUrl } from "@/lib/site";
import { partLabels, type PartLabel } from "./labels-list";
import { orderPath } from "./next-step";
import { OrderMissing } from "./order";
import { workOf, type OrderWork } from "./order-work";
import { edgeText, materialName } from "./parts";
import { sizeOf } from "./parts-table";
import { Page } from "./pieces";
import { Loading, useCabinet } from "./shell";
import { useData } from "./use-data";
import "./labels.css";

const text = t.maker.labels;
const ON_PAGE = 24;

/** Stickers for the boards: which part it is and where to read how it goes together. */
export function MakerLabels({ id }: { id: string }) {
  const { repo, maker } = useCabinet();
  const { data, error } = useData(useCallback(async () => ({ order: await repo.getOrder(id) }), [repo, id]));
  const order = data?.order;
  // By value: coming back to the tab reads the same order in a new object.
  const stamp = JSON.stringify([order?.spec, order?.selection, order?.siteMeasured, maker.hardwareRules]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const work = useMemo(() => (order ? workOf(order, maker.hardwareRules) : null), [stamp]);

  if (error && !data) return <Page><Message tone="error">{error}</Message></Page>;
  if (!data) return <Page><Loading /></Page>;
  if (!order || !work) return <OrderMissing />;
  if (!order.siteMeasured || !work.build.ok)
    return (
      <Page className="grid justify-items-start gap-5">
        <h1 className="text-title">{text.title}</h1>
        <p>{order.siteMeasured ? t.maker.order.cannotBuild : text.locked}</p>
        <ButtonLink href={orderPath(order.id)}>{t.maker.documents.back(order.number)}</ButtonLink>
      </Page>
    );
  return <Labels order={order} work={work} />;
}

function Labels({ order, work }: { order: Order; work: OrderWork }) {
  const labels = useMemo(() => partLabels(work), [work]);
  const link = `${siteUrl()}${orderPath(order.id)}/detallar`;
  // undefined: being drawn, null: could not be drawn.
  const [qr, setQr] = useState<string | null>();
  useEffect(() => {
    let current = true;
    import("qrcode")
      .then(({ toDataURL }) => toDataURL(link, { width: 400, margin: 2, errorCorrectionLevel: "L" }))
      .then((url) => current && setQr(url), () => current && setQr(null));
    return () => {
      current = false;
    };
  }, [link]);
  const pages = Array.from({ length: Math.ceil(labels.length / ON_PAGE) }, (_, i) => labels.slice(i * ON_PAGE, (i + 1) * ON_PAGE));

  return (
    <div className="lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] print:block">
      <aside className="px-4 pb-6 pt-6 sm:px-8 lg:sticky lg:top-0 lg:self-start lg:py-10 lg:pr-6 print:hidden">
        <Link href={orderPath(order.id)} className="inline-flex min-h-11 items-center text-graphite-soft underline underline-offset-4">
          {t.maker.documents.back(order.number)}
        </Link>
        <h1 className="mt-1 text-title">{text.title}</h1>
        <p className="mt-3 text-graphite-soft">{text.intro}</p>
        <p role="status" className="mt-4 font-semibold tabular-nums">{text.count(labels.length, pages.length)}</p>
        {qr === null ? <Message tone="warning" className="mt-3">{text.noQr}</Message> : null}
        <Button className="mt-3 min-h-14 w-full text-lg" disabled={qr === undefined} onClick={() => window.print()}>
          {text.print}
        </Button>
        <p className="mt-2 text-[15px] text-graphite-soft">{text.printHint}</p>
      </aside>
      <div className="grid grid-cols-[minmax(0,1fr)] justify-items-center gap-6 bg-paper-deep px-3 py-6 sm:px-8 lg:min-h-dvh lg:py-10 print:block print:bg-white print:p-0">
        {pages.map((page, i) => (
          <ol
            key={i}
            aria-label={t.maker.documents.page(i + 1, pages.length)}
            className="label-sheet @container grid aspect-[210/296] w-full max-w-[52rem] grid-cols-3 grid-rows-8 bg-white text-graphite shadow-[0_8px_28px_rgb(35_38_42/0.14)] print:aspect-auto print:h-[296mm] print:w-[210mm] print:max-w-none print:shadow-none print:[&:not(:last-child)]:break-after-page"
          >
            {page.map((label) => (
              <Label key={label.key} label={label} number={order.number} qr={qr ?? null} />
            ))}
          </ol>
        ))}
      </div>
    </div>
  );
}

/** Sizes are in shares of the page, so a sticker looks the same on a phone and on paper. */
function Label({ label: { row, copy, sheet }, number, qr }: { label: PartLabel; number: string; qr: string | null }) {
  const { item, name, no, material } = row;
  return (
    <li data-label={no} className="grid min-h-0 min-w-0 grid-cols-[minmax(0,1fr)_8.4cqw] gap-[0.8cqw] overflow-hidden px-[2.2cqw] py-[1.5cqw] text-[1.42cqw] leading-[1.22] outline outline-1 outline-line print:outline-none">
      <div className="min-w-0">
        <p className="flex items-baseline gap-[1cqw]">
          <b className="display text-[4.6cqw] leading-[0.9]">{no}</b>
          <span className="whitespace-nowrap font-semibold">{number}</span>
        </p>
        <p className="mt-[0.4cqw] truncate text-[1.7cqw] font-semibold">
          {name}
          {item.qty > 1 ? `, ${copy} / ${item.qty}` : null}
        </p>
        <p className="display whitespace-nowrap text-[2.7cqw] leading-[1.15]">{sizeOf(item.a, item.b)}</p>
        {/* What the tape shows before the edge banding is on. */}
        {item.cutA !== item.a || item.cutB !== item.b ? <p className="whitespace-nowrap">{text.sawn(sizeOf(item.cutA, item.cutB))}</p> : null}
        <p className="truncate">{materialName(material)}</p>
        <p className="line-clamp-2">
          {text.edges}: {edgeText(item.edges)}
        </p>
      </div>
      <div className="flex min-w-0 flex-col justify-between text-right">
        {/* eslint-disable-next-line @next/next/no-img-element -- a data address made on this page */}
        {qr ? <img src={qr} alt="" className="block aspect-square w-full" /> : <span />}
        {sheet ? <span className="whitespace-nowrap">{text.sheet(sheet.index)}</span> : null}
      </div>
    </li>
  );
}
