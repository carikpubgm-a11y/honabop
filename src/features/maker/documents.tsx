"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Button, ButtonLink, Message } from "@/components/ui";
import { kindOf, type Order } from "@/lib/contracts";
import { formatDate, todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import { formatPhone, insideText, selectionName, sizeText } from "./describe";
import { documentDrawings, packPages, partPages, type DocumentGroup } from "./documents-list";
import { orderPath } from "./next-step";
import { OrderMissing } from "./order";
import { workOf, type OrderWork } from "./order-work";
import { edgeText, grainText, type PartRow } from "./parts";
import { hardwareRows, sizeOf } from "./parts-table";
import { Furniture } from "./picture";
import { MaterialName, Page } from "./pieces";
import { Loading, useCabinet } from "./shell";
import { useData } from "./use-data";

const text = t.maker.documents;

export function MakerDocuments({ id }: { id: string }) {
  const { repo, maker } = useCabinet();
  const { data, error } = useData(useCallback(async () => ({ order: await repo.getOrder(id) }), [repo, id]));
  const order = data?.order;
  // By value: coming back to the tab reads the order again, the drawings must not start over.
  const stamp = JSON.stringify([order, maker.hardwareRules]);
  const work = useMemo(() => (order ? workOf(order, maker.hardwareRules) : null), [stamp]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error && !data) return <Page><Message tone="error">{error}</Message></Page>;
  if (!data) return <Page><Loading /></Page>;
  if (!order || !work) return <OrderMissing />;
  if (!order.siteMeasured || !work.build.ok)
    return (
      <Page className="grid justify-items-start gap-5">
        <h1 className="text-title">{text.title}</h1>
        <p>{order.siteMeasured ? t.maker.order.cannotBuild : text.locked}</p>
        <ButtonLink href={orderPath(order.id)}>{text.back(order.number)}</ButtonLink>
      </Page>
    );
  return <Documents key={stamp} order={order} work={work} confirmed={maker.hardwareRules?.confirmed ?? false} shop={maker.name} />;
}

type Group = DocumentGroup | "lists";
const GROUPS: Group[] = ["overview", "lists", "parts", "sheets"];

interface Drawn {
  key: string;
  group: DocumentGroup;
  title: string;
  svg: string;
  /** Millimetres on paper. */
  width: number;
  height: number;
}
/** Width of an A4 page inside its margins, mm. */
const PAPER_MM = 186;

function Documents({ order, work, confirmed, shop }: { order: Order; work: OrderWork; confirmed: boolean; shop: string }) {
  const [chosen, setChosen] = useState<ReadonlySet<Group>>(new Set(GROUPS));
  const list = useMemo(() => documentDrawings(work, order), [work, order]);
  const [drawn, setDrawn] = useState<Drawn[]>([]);
  const [done, setDone] = useState(0);

  // A few drawings between two frames: the page answers while forty of them are made.
  useEffect(() => {
    const made: Drawn[] = [];
    let next = 0;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      const until = performance.now() + 30;
      while (next < list.length && performance.now() < until) {
        const { key, group, title, draw } = list[next]!;
        const pages = draw();
        made.push(...pages.map(({ svg, width, height }, i) => ({ key: i ? `${key}-${i + 1}` : key, group, title: i ? `${title}, ${i + 1}` : title, svg, width, height })));
        next += 1;
      }
      setDrawn([...made]);
      setDone(next);
      if (next < list.length) timer = setTimeout(step, 0);
    };
    timer = setTimeout(step, 0);
    return () => clearTimeout(timer);
  }, [list]);

  const ready = done === list.length;
  // Someone came from a preview of one page.
  useEffect(() => {
    if (ready && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [ready]);

  const tables = partPages(work.rows);
  const pagesOf = (group: DocumentGroup) =>
    packPages(drawn.filter((page) => page.group === group)).map((items) => ({
      key: `page-${items[0]!.key}`,
      title: items.length > 1 ? text.groups[group] : items[0]!.title,
      body: items.map(({ key, title, svg, width }) => (
        <figure key={key} id={key} data-drawing={key} className="scroll-mt-20 [&:not(:last-child)]:mb-[4%] print:[&:not(:last-child)]:mb-[5mm]">
          {items.length > 1 ? <figcaption className="mb-[0.4em] text-[clamp(0.6rem,2.7cqw,1rem)] font-semibold print:text-[10.5pt]">{title}</figcaption> : null}
          {/* Real size on paper, the same share of the page on a screen. */}
          <div
            style={{ "--paper": `${width}mm`, "--screen": `${(width / PAPER_MM) * 100}%` } as React.CSSProperties}
            className="[&_svg]:h-auto [&_svg]:w-[var(--screen)] print:[&_svg]:w-[var(--paper)]"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        </figure>
      )),
    }));
  const pages: { key: string; title: string; body: ReactNode; group?: Group }[] = [
    { key: "cover", title: text.names.cover, body: <Cover order={order} work={work} shop={shop} /> },
    ...(chosen.has("overview") ? pagesOf("overview").map((page) => ({ ...page, group: "overview" as const })) : []),
    ...(chosen.has("lists")
      ? [
          ...tables.map((blocks, i) => ({ group: "lists" as const, key: `list-${i}`, title: tables.length > 1 ? `${text.names.parts}, ${i + 1}` : text.names.parts, body: <PartsPage blocks={blocks} /> })),
          { key: "hardware", title: text.names.hardware, body: <HardwarePage work={work} order={order} confirmed={confirmed} /> },
        ]
      : []),
    ...(chosen.has("parts") ? pagesOf("parts").map((page) => ({ ...page, group: "parts" as const })) : []),
    ...(chosen.has("sheets") ? pagesOf("sheets").map((page) => ({ ...page, group: "sheets" as const })) : []),
  ];

  return (
    <div className="lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] print:block">
      <aside className="px-4 pb-6 pt-6 sm:px-8 lg:sticky lg:top-0 lg:self-start lg:py-10 lg:pr-6 print:hidden">
        <Link href={orderPath(order.id)} className="inline-flex min-h-11 items-center text-graphite-soft underline underline-offset-4">
          {text.back(order.number)}
        </Link>
        <h1 className="mt-1 text-title">{text.title}</h1>
        <p className="mt-3 text-graphite-soft">{text.printHint}</p>
        <fieldset className="mt-6">
          <legend className="font-semibold">{text.choose}</legend>
          <div className="mt-2 border-b border-line">
            {GROUPS.map((group) => (
              <div key={group} className="flex items-center justify-between gap-3 border-t border-line">
              <label className="flex min-h-12 grow cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  className="size-6 shrink-0 accent-graphite"
                  checked={chosen.has(group)}
                  onChange={() => {
                    const next = new Set(chosen);
                    if (!next.delete(group)) next.add(group);
                    setChosen(next);
                  }}
                />
                {text.groups[group]}
              </label>
              <PageLink pages={pages} group={group} />
              </div>
            ))}
          </div>
        </fieldset>
        <p role="status" className="mt-4 font-semibold tabular-nums">
          {ready ? text.pages(pages.length) : text.building(done, list.length)}
        </p>
        <Button className="mt-3 min-h-14 w-full text-lg" disabled={!ready} onClick={() => window.print()}>
          {text.print}
        </Button>
        <p className="mt-2 text-[15px] text-graphite-soft">{text.printScale}</p>
      </aside>
      <div className="grid grid-cols-[minmax(0,1fr)] justify-items-center gap-6 bg-paper-deep px-3 py-6 sm:px-8 lg:min-h-dvh lg:py-10 print:block print:bg-white print:p-0">
        {pages.map(({ key, title, body }, i) => (
          <article
            key={key}
            id={key}
            data-document-page={key}
            className="@container flex aspect-[210/297] w-full max-w-[52rem] scroll-mt-4 flex-col bg-white p-[5.7%] text-graphite shadow-[0_8px_28px_rgb(35_38_42/0.14)] print:block print:[container-type:normal] print:aspect-auto print:h-[272mm] print:max-w-none print:overflow-hidden print:p-0 print:shadow-none print:[&:not(:last-child)]:break-after-page"
          >
            <header className="mb-[3%] flex items-baseline justify-between gap-3 border-b-2 border-graphite pb-1 text-[clamp(0.62rem,2.9cqw,1.05rem)] print:mb-[5mm] print:text-[11pt]">
              <span className="min-w-0">
                <b className="display text-[1.35em]">{order.number}</b>
                <span className="ml-3 font-semibold">{title}</span>
              </span>
              <span className="shrink-0 tabular-nums">{text.page(i + 1, pages.length)}</span>
            </header>
            {body}
          </article>
        ))}
      </div>
    </div>
  );
}

/** Goes to the first page of a group. */
function PageLink({ pages, group }: { pages: { key: string; group?: Group }[]; group: Group }) {
  const at = pages.findIndex((page) => page.group === group);
  return at < 0 ? null : (
    <a href={`#${pages[at]!.key}`} aria-label={`${text.groups[group]}, ${text.fromPage(at + 1)}`} className="flex min-h-12 items-center px-1 text-[15px] tabular-nums underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite">
      {text.fromPage(at + 1)}
    </a>
  );
}

/** Text on these pages is in "em" of the paper: it shrinks with the picture of the page on a phone. */
const PAPER_TEXT = "text-[clamp(0.47rem,2.3cqw,0.9rem)] leading-[1.35] print:text-[10pt]";

function Cover({ order: { customer, spec, selection, number }, order, work, shop }: { order: Order; work: OrderWork; shop: string }) {
  const facts: [string, string][] = [
    [t.maker.order.customerTitle, customer.name],
    [t.maker.share.phone, formatPhone(customer.phone)],
    [t.maker.order.address, `${customer.address}, ${t.maker.order.floorValue(customer.floor, customer.hasLift)}`],
    [t.maker.order.preferredDate, formatDate(customer.preferredDate)],
    [t.maker.order.material, selectionName(selection)],
    [t.maker.order.inside, insideText(spec)],
    ...(customer.note ? [[t.maker.order.note, customer.note] as [string, string]] : []),
  ];
  const numbers: [number, string][] = [
    [work.pieces, t.maker.order.facts.parts],
    [work.fasteners, t.maker.order.facts.hardware],
    [work.sheets, t.maker.order.facts.sheets],
  ];
  return (
    <div className={`flex grow flex-col ${PAPER_TEXT} print:h-[255mm]`}>
      <p className="display text-[4.6em]">{number}</p>
      <p className="display mt-[0.35em] text-[2em]">
        {t.engine.kinds[kindOf(spec)]}, {sizeText(spec)}
      </p>
      <div className="my-[2.4em] flex grow items-end justify-center [--k:0.075] sm:[--k:0.15] lg:[--k:0.19] print:[--k:0.2]">
        <Furniture spec={spec} selection={selection} scale={`calc(var(--k) * ${Math.min(1, 2700 / spec.width)})`} label={sizeText(order.spec)} />
      </div>
      <div className="grid grid-cols-3 border-y-2 border-graphite py-[0.8em]">
        {numbers.map(([value, name]) => (
          <p key={name}>
            <b className="display text-[2.4em]">{value}</b> {name}
          </p>
        ))}
      </div>
      <dl className="mt-[1em]">
        {facts.map(([name, value]) => (
          <div key={name} className="grid grid-cols-[8em_minmax(0,1fr)] gap-x-[1em] border-b border-line py-[0.4em]">
            <dt className="text-graphite-soft print:text-black">{name}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-[1em] text-graphite-soft print:text-black">
        {shop}, {formatDate(todayIso())}
      </p>
    </div>
  );
}

function PartsPage({ blocks }: { blocks: { material: PartRow["material"]; rows: PartRow[] }[] }) {
  const words = t.maker.parts;
  return (
    <table className={`w-full text-left tabular-nums ${PAPER_TEXT} print:text-[9.5pt]`}>
      <thead>
        <tr className="border-b border-graphite align-bottom">
          {[words.no, words.name, words.saw, words.qty, words.finished, words.edges, words.grain].map((column) => (
            <th key={column} scope="col" className="pb-[0.3em] pr-[0.6em] font-semibold">
              {column}
            </th>
          ))}
        </tr>
      </thead>
      {blocks.map(({ material, rows }) => (
        <tbody key={material ?? "metal"}>
          <tr>
            <th scope="colgroup" colSpan={7} className="pb-[0.2em] pt-[0.7em] font-semibold">
              <MaterialName material={material} />
            </th>
          </tr>
          {rows.map(({ no, name, item }) => (
            <tr key={no} data-part-row={item.qty} className="border-t border-line align-baseline">
              <td className="py-[0.28em] pr-[0.6em] font-bold">{no}</td>
              <td className="py-[0.28em] pr-[0.6em]">{name}</td>
              <td className="whitespace-nowrap py-[0.28em] pr-[0.6em] font-bold">{sizeOf(item.cutA, item.cutB)}</td>
              <td className="py-[0.28em] pr-[0.6em] font-bold">{item.qty}</td>
              <td className="whitespace-nowrap py-[0.28em] pr-[0.6em]">{sizeOf(item.a, item.b)}</td>
              <td className="py-[0.28em] pr-[0.6em]">{edgeText(item.edges)}</td>
              <td className="whitespace-nowrap py-[0.28em]">{grainText(material)}</td>
            </tr>
          ))}
        </tbody>
      ))}
    </table>
  );
}

function HardwarePage({ work: { build, fasteners }, order: { selection }, confirmed }: { work: OrderWork; order: Order; confirmed: boolean }) {
  const { qty, name, size } = text.hardwareColumns;
  return (
    <div className={`${PAPER_TEXT} print:text-[11pt]`}>
      <p className="mb-[1em]">
        {t.maker.hardware.total(fasteners)} {confirmed ? null : <b>{t.engine.rulesUnconfirmed}</b>}
      </p>
      <table className="w-full text-left tabular-nums">
        <thead>
          <tr className="border-b border-graphite">
            {[qty, name, size].map((column) => (
              <th key={column} scope="col" className="pb-[0.3em] pr-[1em] font-semibold">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {hardwareRows(build, selection).map((row) => (
            <tr key={row.key} className="border-b border-line align-baseline">
              <td className="display w-[5em] py-[0.35em] pr-[1em]">
                <span className="text-[1.4em]">{row.qty}</span>
              </td>
              <td className="py-[0.35em] pr-[1em]">{row.name}</td>
              <td className="py-[0.35em]">{row.size}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
