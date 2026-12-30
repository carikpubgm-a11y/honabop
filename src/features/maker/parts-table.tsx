import { DRAWER_HANDLE_SPACE_MM, MATERIALS, type FurnitureBuild, type MaterialId, type TierSelection } from "@/lib/contracts";
import { materialCutList } from "@/lib/engine";
import { formatMm, formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { formatDecimal } from "./describe";
import { edgeText, grainText, materialsOf, pairText, type PartRow } from "./parts";
import { MaterialName } from "./pieces";

const text = t.maker.parts;

/** Leaves a little air between the handle and the closed door. */
const MAX_HANDLE_DEPTH_MM = DRAWER_HANDLE_SPACE_MM - 5;

/** A rail has only a length. */
export const sizeOf = (a: number, b: number) => (b > 0 ? pairText(a, b) : formatMm(a));

export function PartsLegend() {
  return <p className="mb-4 max-w-3xl text-graphite-soft print:text-black">{text.legend}</p>;
}

export function PartsTable({ rows }: { rows: PartRow[] }) {
  const materials = materialsOf(rows);
  const columns = [text.no, text.name, text.saw, text.qty, text.finished, text.edges, text.grain];
  return (
    <>
      <table className="hidden w-full text-left tabular-nums md:table print:table">
        <thead>
          <tr className="border-b-2 border-graphite align-bottom text-sm">
            {columns.map((column) => (
              <th key={column} scope="col" className="py-2 pr-3 print:py-1 font-semibold">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        {materials.map((material) => (
          <tbody key={material}>
            <tr className="print:break-after-avoid">
              <th scope="colgroup" colSpan={columns.length} className="pb-2 pt-5 font-semibold print:pb-1 print:pt-3">
                <MaterialName material={material} />
                <NotOnPlan material={material} />
              </th>
            </tr>
            {rows
              .filter((row) => row.material === material)
              .map((row) => (
                <tr key={row.no} className="border-t border-line align-baseline print:break-inside-avoid print:border-graphite-soft">
                  <td className="py-2 pr-3 print:py-1 text-lg font-semibold print:text-[11pt]">{row.no}</td>
                  <td className="py-2 pr-3 print:py-1">{row.name}</td>
                  <td className="whitespace-nowrap py-2 pr-3 print:py-1 text-lg font-semibold print:text-[11pt]">
                    {sizeOf(row.item.cutA, row.item.cutB)}
                  </td>
                  <td className="py-2 pr-3 print:py-1 text-lg font-semibold print:text-[11pt]">{row.item.qty}</td>
                  <td className="whitespace-nowrap py-2 pr-3 print:py-1">{sizeOf(row.item.a, row.item.b)}</td>
                  <td className="py-2 pr-3 print:py-1">{edgeText(row.item.edges)}</td>
                  <td className="whitespace-nowrap py-2 print:py-1">{grainText(material)}</td>
                </tr>
              ))}
          </tbody>
        ))}
      </table>

      {/* A phone shows the size to saw; a tap on the row opens the rest. */}
      <div className="grid gap-6 md:hidden print:hidden">
        {materials.map((material) => (
          <div key={material}>
            <h3 className="font-sans text-base font-semibold leading-snug tracking-normal">
              <MaterialName material={material} />
              <NotOnPlan material={material} />
            </h3>
            <ul className="mt-2 border-b border-line">
              {rows
                .filter((row) => row.material === material)
                .map((row) => (
                  <li key={row.no} className="border-t border-line">
                    <details className="group">
                      <summary className="grid cursor-pointer list-none grid-cols-[2.25rem_minmax(0,1fr)_auto_1rem] items-baseline gap-x-2 py-2 tabular-nums [&::-webkit-details-marker]:hidden">
                        <b className="display text-[1.5rem]">{row.no}</b>
                        <span>
                          <span className="block text-xl font-semibold leading-tight">{sizeOf(row.item.cutA, row.item.cutB)}</span>
                          <span className="text-graphite-soft">{row.name}</span>
                        </span>
                        <b className="text-xl font-semibold">{text.pieces(row.item.qty)}</b>
                        <span aria-hidden className="text-graphite-soft transition-transform group-open:rotate-90">
                          ›
                        </span>
                      </summary>
                      <dl className="mb-3 ml-[2.75rem] grid grid-cols-[4.5rem_1fr] gap-x-3 gap-y-1 tabular-nums">
                        <dt className="text-graphite-soft">{text.finishedShort}</dt>
                        <dd>{sizeOf(row.item.a, row.item.b)}</dd>
                        <dt className="text-graphite-soft">{text.edges}</dt>
                        <dd>{edgeText(row.item.edges)}</dd>
                        <dt className="text-graphite-soft">{text.grain}</dt>
                        <dd>{grainText(material)}</dd>
                      </dl>
                    </details>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </>
  );
}

/** Why a material has no sheet in the cutting plan, null when it has. */
export const apartText = (material: MaterialId | null) =>
  material === null || MATERIALS[material].unit === "sheet" ? null : material === "hdf" ? text.cutApart : text.orderedToSize;

function NotOnPlan({ material }: { material: MaterialId | null }) {
  const why = apartText(material);
  if (!why) return null;
  return (
    <span className="block text-base font-normal text-graphite-soft print:text-[10pt] print:text-black">
      {why}
    </span>
  );
}

/** Every fastener the engine placed, and the metres of banding. The page, the documents and the tests read this. */
export function hardwareRows(build: FurnitureBuild, selection: TierSelection) {
  const { edgeMm } = materialCutList(build, selection);
  return [
    ...build.hardwareItems.map(({ key, qty, type, size }) => ({ key, qty: formatNumber(qty), name: t.engine.hardware[type], size: size.replace(".", ",") })),
    ...([["body", text.edgeBody], ["front", text.edgeFront]] as const)
      .filter(([key]) => edgeMm[key] > 0)
      .map(([key, name]) => ({ key, qty: formatDecimal(edgeMm[key] / 1000), name, size: text.metre })),
  ];
}

export function HardwareList({ build, selection }: { build: FurnitureBuild; selection: TierSelection }) {
  const drawersBehindDoors = materialCutList(build, selection).cutList.some((item) => item.name === "drawer-liner");
  const rows = hardwareRows(build, selection);
  // Edging is measured in metres and is not one of the counted fasteners.
  const isEdge = ({ key }: { key: string }) => key === "body" || key === "front";
  const items = rows.filter((row) => !isEdge(row));
  const edges = rows.filter(isEdge);
  return (
    <>
      <ul className="grid gap-x-10 sm:grid-cols-2 xl:grid-cols-3 print:grid-cols-2 print:gap-x-8">
        {items.map(({ key, qty, name, size }) => (
          <li key={key} className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-baseline gap-x-1 border-t border-line py-2.5 tabular-nums print:border-graphite-soft print:py-0.5">
            <b className="display text-[1.9rem] print:text-[12pt]">{qty}</b>
            <span>{name}</span>
            <span className="text-graphite-soft print:text-black">{size}</span>
          </li>
        ))}
      </ul>
      {edges.length ? <p className="mt-5 tabular-nums print:mt-1">{edges.map(({ name, qty, size }) => `${name}: ${qty} ${size}`).join(", ")}.</p> : null}
      {drawersBehindDoors ? <p className="mt-2 max-w-3xl print:mt-1">{text.handleDepth(formatMm(MAX_HANDLE_DEPTH_MM))}</p> : null}
    </>
  );
}
