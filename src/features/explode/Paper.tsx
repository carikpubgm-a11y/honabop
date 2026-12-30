import type { ReactNode } from "react";
import type { Drawing, DrawingInput, ExplodePlan, MaterialCutPlan } from "@/lib/contracts";
import { drawings, drillingPlans, explodedSheet, generalSheet, partSheets, stepDrawing, titleLine, type DocumentInfo } from "@/lib/drawing";
import { todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import { HardwareIcon } from "./HardwareIcon";
import { Letter, Num } from "./PartCard";
import { Needed } from "./ExplodeView";
import { grainText } from "@/features/maker/parts";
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

const FOOT = "font:8pt sans-serif;color:#3d4247";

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
  return (
    <div data-paper="" className="paper">
      {/* Loose pages must still tell whose they are. Browsers without margin boxes leave this out. */}
      <style>{`@page{@bottom-left{content:${JSON.stringify(head.line).replace(/</g, "\\3c ")};${FOOT}}@bottom-right{content:counter(page) " / " counter(pages);${FOOT}}}`}</style>
      <article className="paper-page paper-general">
        <Figure drawing={generalSheet(input, { ...info, sheet: { no: 1, ...about.sheet } })} />
      </article>
      <Page {...head} name={text.paper.exploded}>
        <Figure drawing={explodedSheet({ ...input, plan })} />
        <p className="paper-note">{`${text.paper.legend} ${t.maker.parts.preliminary}`}</p>
        <PartsTable table={table} />
      </Page>
      <Page {...head} name={text.paper.hardware}>
        <p className="paper-note">{text.hardwareList.unconfirmed}</p>
        <HardwareTable table={table} />
      </Page>
      <Page {...head} name={text.paper.steps}>
        <ol className="paper-steps">
          {plan.steps.map((step) => (
            <li key={step.no}>
              <p className="paper-step">
                <b className="display">{step.no}</b>
                <span>
                  {step.unit ? <b>{`${step.unit}. `}</b> : null}
                  {step.title}
                </span>
              </p>
              <Figure drawing={stepDrawing({ ...input, plan }, step.no, { width: 90, height: 82 })} />
              <Needed step={step} table={table} />
            </li>
          ))}
        </ol>
      </Page>
      <Page {...head} name={text.paper.details}>
        {plain.length > 0 ? <PlainTable rows={plain} /> : null}
        {drilled.flatMap((row) =>
          partSheets(input, row.no).map((drawing, i) => (
            <section key={`${row.no}/${i}`} className="paper-part">
              <h3>
                <Num>{row.no}</Num>
                {[row.name, row.place].filter(Boolean).join(", ")}
                <small>{`${text.pieces(row.item.qty)}, ${row.material}`}</small>
              </h3>
              <Figure drawing={drawing} />
            </section>
          )),
        )}
      </Page>
      {cutting.some((own) => own.nest.sheets.length > 0) ? (
        <Page {...head} name={text.paper.sheets}>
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
        <h2>{name}</h2>
        <p>{line}</p>
      </header>
      {children}
    </article>
  );
}

/** One unit of a drawing is one millimetre of paper, so it is printed at its own width and its scale is true. */
function Figure({ drawing }: { drawing: Drawing }) {
  return <div className="paper-figure" style={{ width: `${drawing.width}mm` }} dangerouslySetInnerHTML={{ __html: drawing.svg }} />;
}

function PartsTable({ table }: { table: Table }) {
  const h = t.maker.parts;
  return (
    <table>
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
            <td>{row.material}</td>
            <td className="edge">{row.edge}</td>
            <td>{sheetsShort(row.item.sheets.map((place) => place.sheet)) || "–"}</td>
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
