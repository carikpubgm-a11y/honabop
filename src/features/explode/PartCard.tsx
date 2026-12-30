import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { Row } from "./table";

const text = t.explode;

interface PartCardProps {
  row: Row;
  drawing: string;
  /** Which sides are banded, in words. */
  edge: string;
  onHardware: (key: string) => void;
  /** The number and the name stand above already: inside the list on a phone. */
  bare?: boolean;
  className?: string;
}

/** Everything a maker needs to saw one board, the size first. */
export function PartCard({ row, drawing, edge, onHardware, bare, className }: PartCardProps) {
  const { no, item, name, place } = row;
  const metal = item.role === "metal";
  // The material stands right beside it.
  const sheet = row.sheets?.replace(`${row.material}, `, "") ?? text.card.toSize;
  return (
    <div data-card={no} className={className}>
      {bare ? null : (
        <h2 className="flex items-baseline gap-3 text-[2rem]">
          <span className="text-[3.5rem] leading-none text-measure">{no}</span>
          <span>
            {name}
            {place ? <span className="text-graphite-soft">{`, ${place}`}</span> : null}
          </span>
        </h2>
      )}
      <div className={cx("flex items-end justify-between gap-4", bare ? "" : "mt-2")}>
        <p>
          <span className="block text-sm text-graphite-soft">{metal ? text.card.bought : text.card.cut}</span>
          <span className="display mt-1 block whitespace-nowrap text-[3.25rem]">{row.cut}</span>
        </p>
        <p className="text-right">
          <span className="block text-sm text-graphite-soft">{text.card.qty}</span>
          <span className="display mt-1 block whitespace-nowrap text-[2rem]">{text.pieces(item.qty)}</span>
        </p>
      </div>
      <div className="mt-3 [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: drawing }} />
      {!metal && row.cut !== row.finished ? <p className="mt-1 text-sm text-graphite-soft">{text.card.drawn}</p> : null}
      <dl className="mt-2 grid grid-cols-2 gap-x-6 text-[0.9375rem]">
        {metal ? null : <Fact name={text.card.finished}>{`${row.finished} mm`}</Fact>}
        <Fact name={metal ? text.card.diameter : text.card.thickness}>{formatMm(item.thickness)}</Fact>
        <Fact name={text.card.material}>{row.material}</Fact>
        <Fact name={text.card.sheet}>{sheet}</Fact>
        {metal ? null : (
          <Fact wide name={text.card.edge}>
            {edge}
          </Fact>
        )}
        <div className="col-span-2 flex items-start justify-between gap-6 border-t border-line py-1.5">
          <dt className="pt-1 text-graphite-soft">{text.card.fasteners}</dt>
          <dd className="flex flex-wrap justify-end gap-1.5">
            {row.fasteners.length === 0 ? text.card.none : null}
            {row.fasteners.map(({ line, count }) => (
              <button
                key={line.item.key}
                type="button"
                onClick={() => onHardware(line.item.key)}
                aria-label={`${line.name}, ${line.size}: ${text.pieces(count)}`}
                title={`${line.name}, ${line.size}`}
                className="flex min-h-8 items-center gap-1.5 rounded-md bg-paper-deep pl-1 pr-2 font-medium tabular-nums hover:bg-line max-lg:min-h-11 max-lg:pl-2 max-lg:pr-3"
              >
                <Letter>{line.letter}</Letter>
                {text.pieces(count)}
              </button>
            ))}
            {row.fasteners.length > 0 ? <span className="w-full text-right text-sm text-graphite-soft">{t.engine.rulesUnconfirmed}</span> : null}
          </dd>
        </div>
      </dl>
    </div>
  );
}

/** Two to a line, name above value. `wide` ones have the line to themselves. */
function Fact({ name, wide, children }: { name: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={cx("border-t border-line py-1.5", wide && "col-span-2 flex items-baseline justify-between gap-6")}>
      <dt className={cx("text-graphite-soft", !wide && "text-sm")}>{name}</dt>
      <dd className="font-semibold tabular-nums">{children}</dd>
    </div>
  );
}

export function Letter({ children }: { children: ReactNode }) {
  return <span className="display flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-measure bg-white text-[0.9375rem] text-measure">{children}</span>;
}

export function Num({ children }: { children: ReactNode }) {
  return <span className="display flex size-7 shrink-0 items-center justify-center rounded-full bg-measure text-[1.0625rem] text-white">{children}</span>;
}
