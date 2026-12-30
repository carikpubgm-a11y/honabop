import { SiteFooter, SiteHeader } from "@/components/site";
import { RenderImage } from "@/components/ui";
import { buildFurniture } from "@/lib/engine";
import type { FurnitureSpec, MaterialId } from "@/lib/contracts";
import { Elevation } from "@/features/ustalar/Elevation";
import { cx } from "@/lib/cx";
import { dataMode } from "@/lib/data/mode";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";
import { Dim } from "../olchash/Dim";
import { Routes } from "./Routes";

const text = t.pages.aloqa;
const SPEC: FurnitureSpec = { width: 1600, height: 2300, depth: 600, sections: ["rail", "drawers"], doors: true, mount: "freestanding" };
/** Under each chip of the picture, in percent of it: see `table` in scripts/render/pages/objects.py. */
const CHIPS: { id: MaterialId; x: number; y: number }[] = [
  { id: "ldsp-white", x: 6.4, y: 9.3 },
  { id: "ldsp-oak", x: 10.4, y: 18.2 },
  { id: "mdf-film-matte", x: 3.9, y: 26.9 },
  { id: "mdf-painted", x: 10.4, y: 36.1 },
];

/** A sheet of paper on a workshop table: the three people who write to us, each with their own shortest way. */
export function ContactPage() {
  return (
    <>
      <SiteHeader />
      {/* The table does not grow with the form: the picture is long enough and keeps its scale. */}
      <main id="main" className="relative overflow-clip bg-[#c08a55] md:min-h-[calc(100svh-4.5rem)]">
        <div className="absolute left-1/2 top-0 w-full -translate-x-1/2 md:min-w-[90rem]">
          <div className="relative">
          <RenderImage id="aloqa-stol" phoneId="aloqa-stol-telefon" alt={text.alt} sizes="(max-width: 767px) 100vw, max(100vw, 1440px)" priority className="[&_figcaption]:hidden" />
          <ul aria-hidden className="max-[1399px]:hidden">
            {CHIPS.map(({ id, x, y }) => (
              <li key={id} style={{ left: `${x}%`, top: `${y}%` }} className="absolute max-w-28 text-sm leading-tight font-semibold text-graphite-deep">
                {t.engine.materials[id]}
              </li>
            ))}
          </ul>
          </div>
          {/* The same wood upside down goes on where the picture ends, for the longest form on a phone. */}
          <div aria-hidden className="-mt-px -scale-y-100">
            <RenderImage id="aloqa-stol" phoneId="aloqa-stol-telefon" alt="" sizes="(max-width: 767px) 100vw, max(100vw, 1440px)" className="[&_figcaption]:hidden" />
          </div>
        </div>
        <p className="absolute left-3 top-[12.5rem] rounded-sm bg-graphite-deep/70 px-2 py-0.5 text-sm text-paper md:bottom-3 md:left-auto md:right-3 md:top-auto">{t.common.render}</p>
        <div className="relative px-3 pb-12 pt-72 md:px-6 md:pb-28 md:pt-16">
          <div className="relative mx-auto max-w-2xl">
            <Plan side="top" />
            <Plan side="right" />
            <div className="relative rounded-sm bg-paper px-5 pb-8 pt-9 shadow-[0_1px_2px_rgb(35_38_42/0.3),0_18px_40px_-12px_rgb(35_38_42/0.45)] md:px-12 md:pb-10 md:pt-14">
              <h1 className="text-title">{text.title}</h1>
              <Routes />
              <p className="mt-8 text-graphite-soft">{dataMode === "demo" ? `${text.demo} ${text.missing}` : text.missing}</p>
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

/** A drawing from the engine that sticks out from under the paper: its top edge on a phone, its right side on a desk. */
function Plan({ side }: { side: "top" | "right" }) {
  const build = buildFurniture(SPEC);
  const { width, height } = build.spec;
  const top = side === "top";
  return (
    <div
      aria-hidden
      className={cx(
        "absolute rotate-6 rounded-sm bg-white shadow-[0_1px_2px_rgb(35_38_42/0.3),0_12px_28px_-10px_rgb(35_38_42/0.4)]",
        top ? "-top-[4.75rem] right-1 w-56 p-4 md:hidden" : "-right-52 top-20 w-96 p-7 pl-20 max-xl:hidden",
      )}
    >
      <svg viewBox={top ? `-40 -260 ${width + 80} ${height + 280}` : `-20 -20 ${width + 780} ${height + 60}`} className="block w-full">
        <svg x={-8} y={-8} width={width + 16} height={height + 16} viewBox={`-8 -8 ${width + 16} ${height + 16}`}>
          <Elevation build={build} />
        </svg>
        {top ? (
          <Dim unit={8} strong={false} from={{ x: 0, y: -150 }} to={{ x: width, y: -150 }} label={formatMm(width)} />
        ) : (
          <Dim unit={9} strong={false} from={{ x: width + 380, y: 0 }} to={{ x: width + 380, y: height }} label={formatMm(height)} />
        )}
      </svg>
    </div>
  );
}
