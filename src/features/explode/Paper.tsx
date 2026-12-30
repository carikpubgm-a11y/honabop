import type { ReactNode } from "react";
import type { Drawing, DrawingInput, ExplodePlan, MaterialCutPlan, NumberedPart } from "@/lib/contracts";
import { drawings, drillingPlans, explodedSheet, generalSheet, partPatterns, stepDrawing, titleLine, variantsOf, type DocumentInfo } from "@/lib/drawing";
import { todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import { HardwareIcon } from "./HardwareIcon";
import { Letter, Num } from "./PartCard";
import { Needed } from "./ExplodeView";
import { grainText } from "@/features/maker/parts";
import { rowsOf } from "./rows";
import type { Row, Table } from "./table";
import "./paper.css";

const text = t.explode;

interface PaperProps {
  input: DrawingInput;
  plan: ExplodePlan;
  cutting: MaterialCutPlan[];
  table: Table;
  title: string;
  size: string;
  /** What is known about the order, for the title block. */
  about: DocumentInfo;
}

const FOOT = "font-size:8pt;color:#3d4247";

/** The workshop's copy: A4 pages in the order in which they are used. Seen only by the printer. */
export function Paper({ input, plan, cutting, table, title, size, about }: PaperProps) {
  const info: DocumentInfo = {
    title: `${title}, ${size}`,
    date: todayIso().split("-").reverse().join("."),
    drawnBy: text.block.program,
    status: text.block.preliminary,
    ...about,
  };
  const head = { line: titleLine({ ...info, sheet: undefined }) };
  const [drilled, plain] = [table.rows.filter((row) => hasHoles(input, row)), table.rows.filter((row) => !hasHoles(input, row))];
  // Forty numbers around one picture are hard to follow: a kitchen comes in its two rows.
  const rows = rowsOf(input.build);
  const { twinsOf, skipped } = twins(plan, input);
  return (
    <div data-paper="" className="paper">
      {/* Loose pages must still tell whose they are. Browsers without margin boxes leave this out. */}
      <style>{`@page{@bottom-left{content:${JSON.stringify(head.line).replace(/</g, "\\3c ")};${FOOT}}@bottom-right{content:counter(page) " / " counter(pages);${FOOT}}}`}</style>
      <article className="paper-page paper-general">
        <Figure drawing={generalSheet(input, { ...info, sheet: { no: 1, ...about.sheet } })} />
      </article>
      <Page {...head} name={text.paper.exploded}>
        {rows ? (
          (["upper", "lower"] as const).map((own) => (
            <section key={own} className="paper-row">
              <h3>{own === "upper" ? text.paper.upperRow : text.paper.lowerRow}</h3>
              <Figure drawing={explodedSheet({ ...input, plan }, { only: (id) => rows.get(id) === own, height: 115 })} />
            </section>
          ))
        ) : (
          <Figure drawing={explodedSheet({ ...input, plan })} />
        )}
        <p className="paper-note">{`${text.paper.legend} ${t.maker.parts.preliminary}`}</p>
        <PartsTable table={table} own={rows !== null} />
      </Page>
      <Page {...head} name={text.paper.hardware}>
        <p className="paper-note">{text.hardwareList.unconfirmed}</p>
        <HardwareTable table={table} />
        {plain.length > 0 ? <PlainTable rows={plain} /> : null}
      </Page>
      {stepPages({ ...input, plan }, plan.steps.filter((step) => !skipped.has(step.no)), table, twinsOf).map((own) => (
        <Page key={own[0]!.step.no} {...head} name={text.paper.steps}>
          <ol className="paper-steps">
            {own.map(({ step, drawing }) => (
              <li key={step.no}>
                <p className="paper-step">
                  <b className="display">{step.no}</b>
                  <span>
                    {step.unit ? <b>{`${step.unit}. `}</b> : null}
                    {step.title}
                  </span>
                </p>
                <Figure drawing={drawing} />
                <Needed step={step} table={table} input={input} />
                {twinsOf.has(step.no) ? <p className="paper-note">{text.paper.twins(twinsOf.get(step.no)!.map(({ unit, no }) => text.paper.twin(unit!, no)).join(", "))}</p> : null}
              </li>
            ))}
          </ol>
        </Page>
      ))}
      <Page {...head} name={text.paper.details}>
        <p className="paper-note">{[drilled.some((row) => variantsOf(input, row.item).length > 1) ? text.paper.variants : "", text.paper.thickLine, plain.length > 0 ? text.paper.undrilled(plain.map((row) => row.no).join(", ")) : ""].filter(Boolean).join(" ")}</p>
        <div className="paper-patterns">
          {inPairs(drilled.flatMap((row) => partPatterns(input, row.no).map((pattern) => ({ row, ...pattern })))).map(({ row, variants, half, drawing }) => (
            <section key={variants[0]!.name} data-half={half ? "" : undefined}>
              <h3>
                <b className="display">{variants.map((own) => own.name).join(", ")}</b>
                {row.name}
                <small>
                  {variants
                    .map((own) => [text.pieces(own.partIds.length), own.where || row.place, own.mirrored ? text.paper.mirrored : ""].filter(Boolean).join(", ").replaceAll("-", "-\u2060"))
                    .concat(row.material)
                    .join(" · ")}
                </small>
              </h3>
              <Figure drawing={drawing} />
            </section>
          ))}
        </div>
      </Page>
      {cutting.some((own) => own.nest.sheets.length > 0) ? (
        <Page {...head} name={text.paper.sheets}>
          <p className="paper-note">{text.paper.notNested(apartSaw(input))}</p>
          {cutting.flatMap((own) =>
            own.nest.sheets.map((_, i) => (
              <section key={`${own.material}/${i}`} className="paper-part">
                <h3>{text.drawing.sheet(t.engine.materials[own.material], i + 1)}</h3>
                <Figure drawing={drawings.sheet({ ...input, plan: own }, i + 1)} />
              </section>
            )),
          )}
        </Page>
      ) : null}
    </div>
  );
}

type Step = ExplodePlan["steps"][number];
/** Height of a page below its head, what a step has over its picture, one line of its list and the air between rows, mm. */
const PAGE = { height: 258, over: 12, line: 7.3, gap: 3.5, note: 6 } as const;

/** Steps two by two on pages. What a page has left over goes to its pictures. */
function stepPages(input: DrawingInput & { plan: ExplodePlan }, steps: Step[], table: Table, twinsOf: ReadonlyMap<number, Step[]>): { step: Step; drawing: Drawing }[][] {
  const all = steps.map((step) => {
    const height = step.unit ? 53 : 70;
    return { step, height, drawing: stepDrawing(input, step.no, { width: 90, height }), below: lines(step, table) * PAGE.line + (twinsOf.has(step.no) ? PAGE.note : 0) };
  });
  const rows = all.flatMap((own, i) => (i % 2 === 0 ? [all.slice(i, i + 2)] : [])).map((own) => ({ own, tall: Math.max(...own.map(({ drawing, below }) => drawing.height + below)) }));
  const pages: (typeof rows)[] = [];
  let used = Infinity;
  for (const row of rows) {
    const need = PAGE.over + row.tall + PAGE.gap;
    if (used + need > PAGE.height) {
      pages.push([]);
      used = 0;
    }
    pages.at(-1)!.push(row);
    used += need;
  }
  return pages.map((page) => {
    const spare = Math.min(55, (PAGE.height - page.reduce((sum, row) => sum + PAGE.over + row.tall + PAGE.gap, 0)) / page.length);
    return page.flatMap(({ own, tall }) =>
      own.map(({ step, height, drawing, below }) => {
        // Beside a long list the picture may be taller too.
        const more = Math.min(60, spare + tall - drawing.height - below);
        return { step, drawing: more > 3 ? stepDrawing(input, step.no, { width: 90, height: height + more }) : drawing };
      }),
    );
  });
}

/** Lines that the list under a picture takes, near enough. */
function lines(step: Step, table: Table): number {
  const ids = new Set(step.partIds);
  const words = [
    ...table.rows.filter((row) => row.item.partIds.some((id) => ids.has(id))).map((row) => 9 + 1.5 * (row.name.length + (row.item.qty > 1 ? 24 : 8))),
    ...step.hardware.map(({ key }) => table.lines.find((own) => own.item.key === key)).map((line) => (line ? 16 + 1.5 * (line.name.length + line.size.length + 8) : 0)),
  ];
  let [count, x] = [1, 0];
  for (const width of words) {
    if (x > 0 && x + width > 90) [count, x] = [count + 1, 0];
    x += width + 2.5;
  }
  return count;
}

/** Two halves share a line, so a half that would stay alone goes to the next one of its kind. */
function inPairs<T extends { half: boolean }>(patterns: T[]): T[] {
  const [out, rest] = [[] as T[], [...patterns]];
  while (rest.length > 0) {
    const own = rest.shift()!;
    out.push(own);
    if (!own.half) continue;
    const next = rest.findIndex((other) => other.half);
    if (next >= 0) out.push(...rest.splice(next, 1));
  }
  return out;
}

/** Carcasses built in the same steps from the same boards and fasteners are explained once. */
function twins(plan: ExplodePlan, input: DrawingInput) {
  // By their full names: a board with other holes is another board.
  const noOf = new Map(input.parts.flatMap((row) => (row.role === "metal" ? [{ name: String(row.no), partIds: row.partIds }] : variantsOf(input, row)).flatMap((own) => own.partIds.map((id) => [id, own.name] as const))));
  const units = new Map<string, ExplodePlan["steps"]>();
  for (const step of plan.steps) if (step.unit !== undefined) units.set(step.unit, [...(units.get(step.unit) ?? []), step]);
  const first = new Map<string, ExplodePlan["steps"]>();
  const twinsOf = new Map<number, ExplodePlan["steps"]>();
  const skipped = new Set<number>();
  for (const steps of units.values()) {
    const key = JSON.stringify(steps.map((step) => [step.title, step.partIds.map((id) => noOf.get(id)).sort(), step.hardware.map((line) => [line.key, line.qty])]));
    const same = first.get(key);
    if (!same) {
      first.set(key, steps);
      continue;
    }
    steps.forEach((step, i) => {
      skipped.add(step.no);
      twinsOf.set(same[i]!.no, [...(twinsOf.get(same[i]!.no) ?? []), step]);
    });
  }
  return { twinsOf, skipped };
}

/** What is not on the cutting plan, by its everyday name. */
function apartSaw({ parts }: DrawingInput): string[] {
  const has = (test: (row: NumberedPart) => boolean) => parts.some(test);
  return [has((row) => row.material === "hdf") && "HDF", has((row) => row.name === "worktop") && t.engine.parts.worktop, has((row) => row.role === "metal") && t.engine.parts.rail].flatMap((name) => (name ? [name.toLowerCase().replace("hdf", "HDF")] : []));
}

/** Boards that are only sawn and banded say everything in one line, a drawing of each would only cost paper. */
const hasHoles = (input: DrawingInput, row: Row) => row.item.role !== "metal" && drillingPlans(input, row.item).some((plan) => plan.marks.length > 0);

function PlainTable({ rows }: { rows: Row[] }) {
  const h = t.maker.parts;
  return (
    <section className="paper-part">
      <h3>
        {text.paper.plain}
        <small>{text.paper.plainNote}</small>
      </h3>
      <table data-plain="">
        <thead>
          <tr>
            <th>{h.no}</th>
            <th>{h.name}</th>
            <th className="r">{h.finished}</th>
            <th className="r">{text.card.thickness}</th>
            <th className="r">{h.qty}</th>
            <th>{h.edges}</th>
            <th>{h.grain}</th>
            <th>{h.material}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.no}>
              <td className="no">{row.no}</td>
              <td>{[row.name, row.place].filter(Boolean).join(", ")}</td>
              <td className="r big">{row.finished}</td>
              <td className="r">{thick(row)}</td>
              <td className="r big">{row.item.qty}</td>
              <td className="edge">{row.edge}</td>
              <td>{grainText(row.item.material)}</td>
              <td>{row.material}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
const thick = ({ item }: Row) => (item.role === "metal" ? `Ø${item.thickness}` : item.thickness);

function Page({ line, name, children }: { line: string; name: string; children: ReactNode }) {
  return (
    <article className="paper-page">
      <header>
        <div>
          <h2>{name}</h2>
          <p>{line}</p>
        </div>
      </header>
      {children}
    </article>
  );
}

/** One unit of a drawing is one millimetre of paper, so it is printed at its own width and its scale is true. */
function Figure({ drawing }: { drawing: Drawing }) {
  return <div className="paper-figure" style={{ width: `${drawing.width}mm` }} dangerouslySetInnerHTML={{ __html: drawing.svg }} />;
}

/** `own`: on a page of its own, where the pictures left room for a few lines only. */
function PartsTable({ table, own }: { table: Table; own: boolean }) {
  const h = t.maker.parts;
  return (
    <table className={own ? "paper-parts paper-own" : "paper-parts"}>
      <thead>
        <tr>
          <th>{h.no}</th>
          <th>{h.name}</th>
          <th className="r">{h.saw}</th>
          <th className="r">{h.finished}</th>
          <th className="r">{text.card.thickness}</th>
          <th className="r">{h.qty}</th>
          <th>{h.material}</th>
          <th>{h.edges}</th>
          <th>{text.card.sheet}</th>
        </tr>
      </thead>
      <tbody>
        {table.rows.map((row) => (
          <tr key={row.no}>
            <td className="no">{row.no}</td>
            <td>{[row.name, row.place].filter(Boolean).join(", ")}</td>
            <td className="r big">{row.cut}</td>
            <td className="r">{row.finished}</td>
            <td className="r">{thick(row)}</td>
            <td className="r big">{row.item.qty}</td>
            <td className="edge">{row.material}</td>
            <td className="edge">{row.edge}</td>
            <td>{sheetsShort(row.item.sheets.map((place) => place.sheet)) || text.paper.apartSaw}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
const sheetsShort = (sheets: number[]) => [...new Set(sheets)].sort((a, b) => a - b).join(", ");

function HardwareTable({ table }: { table: Table }) {
  return (
    <table className="paper-hardware">
      <thead>
        <tr>
          <th>{text.csv.letter}</th>
          <th />
          <th>{text.csv.fastener}</th>
          <th>{text.csv.size}</th>
          <th className="r">{text.card.qty}</th>
          <th>{text.csv.where}</th>
        </tr>
      </thead>
      <tbody>
        {table.lines.map(({ letter, item, name, size, pairs }) => (
          <tr key={item.key}>
            <td>
              <Letter>{letter}</Letter>
            </td>
            <td>
              <HardwareIcon item={item} />
            </td>
            <td>{name}</td>
            <td>{size}</td>
            <td className="r big">{item.qty}</td>
            <td>{pairs.map(({ a, b, qty }) => `${a} + ${b.toLowerCase()}: ${qty}`).join(", ")}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
