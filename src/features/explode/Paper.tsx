import type { ReactNode } from "react";
import type { Drawing, DrawingInput, ExplodePlan, MaterialCutPlan } from "@/lib/contracts";
import { drawings, partSheets, stepDrawing } from "@/lib/drawing";
import { t } from "@/lib/i18n";
import { HardwareIcon } from "./HardwareIcon";
import { Letter, Num } from "./PartCard";
import { Needed } from "./ExplodeView";
import type { Table } from "./table";
import "./paper.css";

const text = t.explode;

interface PaperProps {
  input: DrawingInput;
  plan: ExplodePlan;
  cutting: MaterialCutPlan[];
  table: Table;
  title: string;
  size: string;
  orderRef?: string;
}

const FOOT = "font:8pt sans-serif;color:#3d4247";

/** The workshop's copy: A4 pages in the order in which they are used. Seen only by the printer. */
export function Paper({ input, plan, cutting, table, title, size, orderRef }: PaperProps) {
  const doors = input.build.parts.some((p) => p.name === "door");
  const sections = [...new Set(input.build.parts.flatMap((p) => p.section ?? []))];
  // A cut through drawers says more than one through shelves.
  const section = input.build.parts.find((p) => p.drawer !== undefined)?.section ?? sections[0] ?? 0;
  const head = { title, size, ...(orderRef !== undefined && { orderRef }) };
  return (
    <div data-paper="" className="paper">
      {/* Loose pages must still tell whose they are. Browsers without margin boxes leave this out. */}
      <style>{`@page{@bottom-left{content:${JSON.stringify([orderRef, title, size].filter(Boolean).join(" · "))};${FOOT}}@bottom-right{content:counter(page) " / " counter(pages);${FOOT}}}`}</style>
      <Page {...head} name={text.paper.exploded}>
        <Figure drawing={drawings.exploded({ ...input, plan })} />
        <p className="paper-note">{`${text.paper.legend} ${t.maker.parts.preliminary}`}</p>
        <PartsTable table={table} />
      </Page>
      <Page {...head} name={text.paper.views}>
        <div className="paper-views">
          <Figure drawing={drawings.front(input, { doors: false })} />
          <Figure drawing={drawings.side(input, { section })} />
          {doors ? <Figure drawing={drawings.front(input, { doors: true })} /> : null}
        </div>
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
        {table.rows.flatMap((row) =>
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

function Page({ title, size, orderRef, name, children }: { title: string; size: string; orderRef?: string; name: string; children: ReactNode }) {
  return (
    <article className="paper-page">
      <header>
        <h2>{name}</h2>
        <p>{[orderRef, title, text.paper.size(size)].filter(Boolean).join(" · ")}</p>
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
            <td className="r">{row.item.role === "metal" ? `Ø${row.item.thickness}` : row.item.thickness}</td>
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
