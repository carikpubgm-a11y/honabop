"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { Button, ButtonLink, Message } from "@/components/ui";
import { kindOf, type Maker, type Order } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { formatDate } from "@/lib/format";
import { t } from "@/lib/i18n";
import { formatPhone, insideText, selectionName, sizeText } from "./describe";
import { GROUPS, chosenPieces, documentInfo, documentPieces, generalDrawing, packPages, pageLine, pagesOf, rowsOf, rulesConfirmed, spreadOf, tallerOf, type DocumentGroup, type PartBlock, type Piece } from "./documents-list";
import { orderPath } from "./next-step";
import { OrderMissing } from "./order";
import { isCut, workOf, type OrderWork } from "./order-work";
import { grainText, shortEdgeText } from "./parts";
import { apartText, hardwareRows, sizeOf } from "./parts-table";
import { Furniture } from "./picture";
import { MaterialName, Page } from "./pieces";
import { Loading, useCabinet } from "./shell";
import { useData } from "./use-data";
import "./documents.css";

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
  return <Documents key={stamp} order={order} work={work} maker={maker} />;
}

const COVER = "cover";
const GENERAL = "general";

function Documents({ order, work, maker }: { order: Order; work: OrderWork; maker: Maker }) {
  const [chosen, setChosen] = useState<ReadonlySet<DocumentGroup>>(new Set(GROUPS));
  const makers = useMemo(() => documentPieces(work, order), [work, order]);
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [done, setDone] = useState(0);

  // A few drawings between two frames: the page answers while forty of them are made.
  useEffect(() => {
    const made: Piece[] = [];
    let next = 0;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      const until = performance.now() + 30;
      while (next < makers.length && performance.now() < until) made.push(...makers[next++]!.make());
      setPieces([...made]);
      setDone(next);
      if (next < makers.length) timer = setTimeout(step, 0);
    };
    timer = setTimeout(step, 0);
    return () => clearTimeout(timer);
  }, [makers]);

  const ready = done === makers.length;
  // Someone came from a preview of one page.
  useEffect(() => {
    if (ready && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [ready]);

  // Where a drawing fits is known only when all of them are there: until then nothing jumps around.
  const packed = useMemo(() => (ready ? packPages(chosenPieces(pieces, chosen)) : []), [ready, pieces, chosen]);
  const general = ready && chosen.has("overview");
  const before = general ? 2 : 1;
  const total = before + packed.length;
  const info = useMemo(() => documentInfo(order, maker), [order, maker]);
  const drawing = useMemo(() => (general ? generalDrawing(work, order, { ...info, sheet: { no: 2, of: total } }) : null), [general, work, order, info, total]);
  const pageOf = useMemo(() => pagesOf(packed, before), [packed, before]);
  const firstPage = (group: DocumentGroup) => {
    if (group === "overview") return general ? { no: 2, key: GENERAL } : null;
    // Drawings are looked for, not the table of what has none.
    const own = packed.flatMap((page, i) => page.filter((piece) => piece.group === group).map((piece) => ({ no: before + i + 1, key: piece.key, drawn: piece.patterns !== undefined })));
    return own.find(({ drawn }) => drawn) ?? own[0] ?? null;
  };
  const confirmed = rulesConfirmed(order, maker);
  const line = pageLine(info, order.spec);
  // Cut before orders kept their rules: whoever drills by any of these pages must know it.
  const unknown = isCut(order) && !order.cutRules;

  return (
    <div className="lg:grid lg:grid-cols-[20rem_minmax(0,1fr)] print:block">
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
                <label className="flex min-h-13 min-w-0 grow cursor-pointer items-center gap-3 py-2.5 leading-snug">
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
                <PageLink page={firstPage(group)} group={group} />
              </div>
            ))}
          </div>
        </fieldset>
        <p role="status" className="mt-4 font-semibold tabular-nums">
          {ready ? text.pages(total) : text.building(done, makers.length)}
        </p>
        <Button className="mt-3 min-h-14 w-full text-lg" disabled={!ready} onClick={() => window.print()}>
          {text.print}
        </Button>
        <p className="mt-2 text-[15px] text-graphite-soft">{text.printScale}</p>
        <p className="mt-4 border-t border-line pt-4 text-[15px] text-graphite-soft">{order.revision === undefined ? text.revisionUnknown : text.revision(order.revision)}</p>
        {isCut(order) ? <p className="mt-3 text-[15px] text-graphite-soft">{order.cutRules ? text.rulesKept : text.rulesUnknownNote}</p> : null}
      </aside>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 bg-paper-deep px-3 py-6 sm:px-8 lg:min-h-dvh lg:py-10 print:block print:bg-white print:p-0">
        <Paper id={COVER} no={1} of={ready ? total : undefined} line={line}>
          <Cover order={order} work={work} />
        </Paper>
        {drawing ? (
          <Paper id={GENERAL} no={2} lying>
            <div className="relative">
              {unknown ? <b className="a4-corner">{text.rulesUnknownShort}</b> : null}
              <div data-drawing={GENERAL} className="a4-figure" dangerouslySetInnerHTML={{ __html: drawing.svg }} />
            </div>
          </Paper>
        ) : null}
        {packed.map((page, i) => (
          <Paper key={page[0]!.key} id={`page-${page[0]!.key}`} no={before + i + 1} warning={unknown ? text.rulesUnknownShort : undefined} of={total} line={line}>
            <div className="grid grid-cols-[minmax(0,1fr)]" style={{ rowGap: `calc(var(--mm) * ${spreadOf(page)})`, "--taller": tallerOf(page) } as CSSProperties}>
              {page.map((piece) =>
                piece.patterns ? (
                  <Patterns key={piece.key} piece={piece} />
                ) : (
                  <section key={piece.key} id={piece.key} data-piece={piece.group} className="a4-piece" style={{ height: `calc(var(--mm) * (${piece.height} + ${rowsOf(piece)} * var(--taller)))` }}>
                    <h3>
                      {piece.title}
                      {piece.note ? <small>{piece.note}</small> : null}
                      {piece.hardware && !confirmed ? <small className="font-bold!">{t.engine.rulesUnconfirmed}</small> : null}
                    </h3>
                    {piece.drawing ? (
                      // Real size on paper, the same share of the page on a screen.
                      <div data-drawing={piece.key} className="a4-figure" style={{ width: `calc(var(--mm) * ${piece.drawing.width})` }} dangerouslySetInnerHTML={{ __html: piece.drawing.svg }} />
                    ) : null}
                    {piece.list ? <PartsList blocks={piece.list} letters={piece.letters} foot={piece.foot} pageOf={chosen.has("parts") ? pageOf : null} /> : null}
                    {piece.plain ? <PlainList rows={piece.plain} /> : null}
                    {piece.hardware ? <Hardware work={work} order={order} /> : null}
                  </section>
                ),
              )}
            </div>
          </Paper>
        ))}
      </div>
    </div>
  );
}

function Paper({ id, no, of, line, warning, lying = false, children }: { id: string; no: number; of?: number | undefined; line?: string; warning?: string | undefined; lying?: boolean; children: ReactNode }) {
  const [large, setLarge] = useState(false);
  return (
    <div className="a4-place">
      {/* A page fits a phone as a whole; to be read there it is made larger and moved by hand. */}
      <div className="flex items-center justify-between sm:hidden print:hidden">
        <span className="font-semibold tabular-nums">{text.pageNo(no)}</span>
        <button type="button" aria-expanded={large} onClick={() => setLarge(!large)} className="min-h-11 px-1 font-semibold underline decoration-line decoration-2 underline-offset-4">
          {large ? text.shrink : text.enlarge}
        </button>
      </div>
      <div className={cx(large && "max-sm:-mx-3 max-sm:overflow-x-auto max-sm:px-3")} {...(large && { role: "group", "aria-label": text.pageNo(no), tabIndex: 0 })}>
        <article id={id} data-document-page={id} className={cx("a4 mx-auto", lying && "a4-lying", large && "a4-large")}>
          {line ? (
            <header className="a4-line">
              <span>{line}</span>
              {warning ? <b>{warning}</b> : null}
              {/* The parts list sends to a page by its number: it is found by leafing through. */}
              {/* The space keeps two numbers apart for whoever copies or hears the line. */}
              {" "}
              <span className="a4-no">
                <b className="display">{of === undefined ? no : `${no} / ${of}`}</b>
                {text.pageSuffix}
              </span>
            </header>
          ) : null}
          {children}
        </article>
      </div>
    </div>
  );
}

/** Drawings of holes, one or two on a line. Real size on paper, the same share of the page on a screen. */
function Patterns({ piece: { key, group, height, patterns = [] } }: { piece: Piece }) {
  return (
    <div id={key} data-piece={group} className="a4-piece a4-patterns" style={{ height: `calc(var(--mm) * ${height})` }}>
      {patterns.map(({ key, names, name, qty, note, drawing }) => (
        <section key={key} id={key} style={{ width: `calc(var(--mm) * ${drawing.width})` }}>
          <h3>
            <b className="display">{names}</b>
            {name}, {text.pieces(qty)}
          </h3>
          <p>{note}</p>
          <div data-drawing={key} className="a4-figure" dangerouslySetInnerHTML={{ __html: drawing.svg }} />
        </section>
      ))}
    </div>
  );
}

/** Goes to the first page of a group. */
function PageLink({ page, group }: { page: { no: number; key: string } | null; group: DocumentGroup }) {
  return page ? (
    <a href={`#${page.key}`} aria-label={`${text.groups[group]}, ${text.fromPage(page.no)}`} className="flex min-h-12 items-center whitespace-nowrap px-1 text-[15px] tabular-nums underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite">
      {text.fromPage(page.no)}
    </a>
  ) : null;
}

function Cover({ order, work }: { order: Order; work: OrderWork }) {
  const { customer, spec, selection, number } = order;
  const facts: [string, string][] = [
    [t.maker.order.customerTitle, customer.name],
    [t.maker.share.phone, formatPhone(customer.phone)],
    [t.maker.order.address, `${customer.address}, ${t.maker.order.floorValue(customer.floor, customer.hasLift)}`],
    [t.maker.order.preferredDate, formatDate(customer.preferredDate)],
    [t.maker.order.material, selectionName(selection)],
    [t.maker.order.inside, insideText(spec)],
    ...(isCut(order) && !order.cutRules ? [[text.rules, text.rulesUnknown] as [string, string]] : []),
    ...(customer.note ? [[t.maker.order.note, customer.note] as [string, string]] : []),
  ];
  const numbers: [number, string][] = [
    [work.pieces, t.maker.order.facts.parts],
    [work.fasteners, t.maker.order.facts.hardware],
    [work.sheets, t.maker.order.facts.sheets],
  ];
  return (
    <div className="flex h-[calc(var(--mm)*262)] flex-col text-[calc(var(--mm)*3.5)] leading-[1.35]">
      <p className="display text-[4.6em]">{number}</p>
      <p className="display mt-[0.35em] text-[2em]">
        {t.engine.kinds[kindOf(spec)]}, {sizeText(spec)}
      </p>
      <div className="my-[2.6em] min-h-0 grow">
        {/* As large as the page allows, whatever its shape. */}
        <Furniture spec={spec} selection={selection} scale={0} className="h-full! w-full!" label={sizeText(order.spec)} />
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
    </div>
  );
}

const Head = ({ columns }: { columns: [name: string, width: number][] }) => (
  <>
    <colgroup>
      {columns.map(([name, width]) => (
        <col key={name} style={{ width: `calc(var(--mm) * ${width})` }} />
      ))}
    </colgroup>
    <thead>
      <tr>
        {columns.map(([name]) => (
          <th key={name} scope="col" className={name === t.maker.parts.qty ? "qty" : undefined}>
            {name}
          </th>
        ))}
      </tr>
    </thead>
  </>
);

/** `pageOf`: the pages on which a part is drawn, null when drawings are left out. */
function PartsList({ blocks, letters, foot = [], pageOf }: { blocks: PartBlock[] } & Pick<Piece, "letters" | "foot"> & { pageOf: ReadonlyMap<number, string> | null }) {
  const words = t.maker.parts;
  const columns: [string, number][] = [[words.no, 14], [words.name, 35], [words.saw, 28], [words.qty, 11], [words.finished, 27], [words.edges, 38.5 + (pageOf ? 0 : 13.5)], [words.grain, 19], ...(pageOf ? [[text.onPage, 13.5] as [string, number]] : [])];
  return (
    <table className="a4-table">
      <Head columns={columns} />
      {blocks.map(({ material, rows }) => (
        <tbody key={material ?? "metal"}>
          <tr>
            <th scope="colgroup" colSpan={columns.length}>
              <MaterialName material={material} />
              {apartText(material) ? <small>{apartText(material)}</small> : null}
            </th>
          </tr>
          {rows.map(({ no, name, item }) => (
            <tr key={no} data-part-row={item.qty}>
              <td className="big">
                {no}
                {letters?.get(no)}
              </td>
              <td>{name}</td>
              <td className="big">{sizeOf(item.cutA, item.cutB)}</td>
              <td className="big qty">{item.qty}</td>
              <td>{sizeOf(item.a, item.b)}</td>
              <td>{shortEdgeText(item.edges)}</td>
              <td>{grainText(material)}</td>
              {pageOf ? <td data-drawn-on={no} className="tabular-nums">{pageOf.get(no) ?? "–"}</td> : null}
            </tr>
          ))}
        </tbody>
      ))}
      {foot.length > 0 ? (
        <tfoot>
          {foot.map((line) => (
            <tr key={line}>
              <td colSpan={columns.length}>{line}</td>
            </tr>
          ))}
        </tfoot>
      ) : null}
    </table>
  );
}

function PlainList({ rows }: { rows: NonNullable<Piece["plain"]> }) {
  const words = t.maker.parts;
  return (
    <table className="a4-table">
      <Head columns={[[words.no, 8], [words.name, 44], [words.finished, 29], [words.qty, 11], [words.edges, 40], [words.grain, 18], [words.material, 36]]} />
      <tbody>
        {rows.map(({ row, edge }) => (
          <tr key={row.no} data-plain-row={row.no}>
            <td className="big">{row.no}</td>
            <td>{[row.name, row.place].filter(Boolean).join(", ")}</td>
            <td className="big">{row.finished}</td>
            <td className="big qty">{row.item.qty}</td>
            <td>{edge}</td>
            <td>{grainText(row.item.material)}</td>
            <td>{row.material}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Hardware({ work: { build }, order: { selection } }: { work: OrderWork; order: Order }) {
  const rows = hardwareRows(build, selection);
  return (
    <ul className="a4-hardware" style={{ gridTemplateRows: `repeat(${Math.ceil(rows.length / 2)}, auto)`, gridTemplateColumns: "1fr 1fr" }}>
      {rows.map(({ key, qty, name, size }) => (
        <li key={key}>
          <b className="tabular-nums">{qty}</b>
          <span>{name}</span>
          <span className="tabular-nums">{size}</span>
        </li>
      ))}
    </ul>
  );
}
