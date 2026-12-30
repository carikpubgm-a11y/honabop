import { DRAWER_HANDLE_SPACE_MM, MATERIALS, type FurnitureBuild, type MaterialId, type TierSelection } from "@/lib/contracts";
import { materialCutList } from "@/lib/engine";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";
import { formatDecimal } from "./describe";
import { edgeText, grainText, materialsOf, pairText, type PartRow } from "./parts";
import { MaterialName } from "./pieces";

const text = t.maker.parts;

/** Leaves a little air between the handle and the closed door. */
const MAX_HANDLE_DEPTH_MM = DRAWER_HANDLE_SPACE_MM - 5;

/** A rail has only a length. */
const sizeOf = (a: number, b: number) => (b > 0 ? pairText(a, b) : formatMm(a));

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

      <div className="grid gap-6 md:hidden print:hidden">
        {materials.map((material) => (
          <div key={material}>
            <h3 className="mb-2">
              <MaterialName material={material} />
              <NotOnPlan material={material} />
            </h3>
            <ul className="border-b border-line">
              {rows
                .filter((row) => row.material === material)
                .map((row) => (
                  <li key={row.no} className="grid grid-cols-[2rem_1fr_auto] gap-x-2 border-t border-line py-3 tabular-nums">
                    <span className="text-xl font-semibold">{row.no}</span>
                    <span className="min-w-0">
                      <span className="block">{row.name}</span>
                      <span className="block text-xl font-semibold">{sizeOf(row.item.cutA, row.item.cutB)}</span>
                      <span className="block text-graphite-soft">
                        {text.finishedShort}: {sizeOf(row.item.a, row.item.b)}
                      </span>
                      <span className="block text-graphite-soft">
                        {text.edges}: {edgeText(row.item.edges)}
                      </span>
                      {material !== null && MATERIALS[material].grain ? (
                        <span className="block text-graphite-soft">
                          {text.grain}: {grainText(material)}
                        </span>
                      ) : null}
                    </span>
                    <span className="text-xl font-semibold">{text.pieces(row.item.qty)}</span>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </>
  );
}

function NotOnPlan({ material }: { material: MaterialId | null }) {
  if (material === null || MATERIALS[material].unit === "sheet") return null;
  return (
    <span className="block text-base font-normal text-graphite-soft print:text-[10pt] print:text-black">
      {material === "hdf" ? text.cutApart : text.orderedToSize}
    </span>
  );
}

export function HardwareList({ build, selection }: { build: FurnitureBuild; selection: TierSelection }) {
  const { cutList, edgeMm } = materialCutList(build, selection);
  const drawersBehindDoors = cutList.some((item) => item.name === "drawer-liner");
  const items = [
    ...(["hinges", "slides", "handles", "rails"] as const)
      .filter((key) => build.hardware[key] > 0)
      .map((key) => [text.hardware[key], text.pieces(build.hardware[key])]),
    ...(
      [
        [text.edgeBody, edgeMm.body],
        [text.edgeFront, edgeMm.front],
      ] as const
    )
      .filter(([, mm]) => mm > 0)
      .map(([name, mm]) => [name, text.metres(formatDecimal(mm / 1000))]),
  ];
  return (
    <div className="mt-8 max-w-md print:mt-3 print:max-w-none print:break-inside-avoid">
      <h3 className="mb-2 text-lg print:mb-1">{text.hardwareTitle}</h3>
      <dl className="border-b border-line tabular-nums print:grid print:grid-cols-2 print:gap-x-8 print:border-0">
        {items.map(([name, value]) => (
          <div key={name} className="flex justify-between gap-4 border-t border-line py-2 print:border-graphite-soft print:py-0.5">
            <dt>{name}</dt>
            <dd className="font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      {drawersBehindDoors ? <p className="mt-3 print:mt-1">{text.handleDepth(formatMm(MAX_HANDLE_DEPTH_MM))}</p> : null}
    </div>
  );
}
