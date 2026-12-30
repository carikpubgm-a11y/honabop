import { SheetMap } from "@/features/ustalar/SheetMap";
import { LEAD_DAYS, MATERIALS, TIERS, type FurnitureSpec, type TierSelection } from "@/lib/contracts";
import { RenderImage, SamplePriceTag } from "@/components/ui";
import { buildFurniture, materialCutList, planCutting, quote, samplePriceList } from "@/lib/engine";
import { formatMm, formatNumber, formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { VisualId } from "./data";

const text = t.pages.savollar.visuals;
const SPEC: FurnitureSpec = { width: 1800, height: 2300, depth: 600, sections: ["rail", "shelves", "drawers"], doors: true, mount: "freestanding" };
const SELECTION: TierSelection = { tier: "economy", variant: 1 };
const SHADES = ["#23262a", "#a8593a", "#c79a63", "#dcae45", "#86a3ad", "#a9b8a4", "#84566a", "#d3d2ca"];

/** What an answer shows besides words. All of it is counted by the engine. */
export function Visual({ id }: { id: VisualId }) {
  if (id === "price") return <PriceBar />;
  if (id === "days") return <Days />;
  if (id === "cut") return <Cut />;
  return <OneSheet />;
}

function Cut() {
  return (
    <div className="relative overflow-hidden rounded-md">
      <RenderImage id="savollar-kesim" alt={text.cut.alt} sizes="(min-width: 1024px) 62vw, 100vw" />
      <p aria-hidden className="display contents text-[clamp(1.5rem,3.6vw,3.25rem)]">
        <span className="absolute left-[4%] top-[5%]">{text.cut.ldsp}</span>
        <span className="absolute left-[58%] top-[5%]">{text.cut.mdf}</span>
        <span className="absolute left-[38%] top-[86%] text-[0.72em]">{text.cut.edge}</span>
      </p>
    </div>
  );
}

function PriceBar() {
  const { lines, total } = quote(buildFurniture(SPEC), samplePriceList(), SELECTION);
  const parts = [...new Set(lines.map(({ key }) => key))]
    .map((key) => ({ key, amount: lines.filter((line) => line.key === key).reduce((sum, { amount }) => sum + amount, 0) }))
    .filter(({ amount }) => amount > 0)
    .sort((a, b) => b.amount - a.amount);
  return (
    <figure>
      <p className="flex flex-wrap items-baseline gap-x-3">
        <span className="display text-title">{formatSom(total)}</span>
        <SamplePriceTag />
      </p>
      <figcaption className="mt-1 text-graphite-soft">{text.price(`${formatNumber(SPEC.width)} × ${formatNumber(SPEC.height)} × ${formatMm(SPEC.depth)}`)}</figcaption>
      <div aria-hidden className="mt-5 flex h-14 gap-0.5">
        {parts.map(({ key, amount }, i) => (
          <span key={key} style={{ flexGrow: amount, background: SHADES[i] }} />
        ))}
      </div>
      <ul className="mt-4 grid gap-x-8 gap-y-2 sm:grid-cols-2">
        {parts.map(({ key, amount }, i) => (
          <li key={key} className="flex items-baseline gap-2.5">
            <span aria-hidden className="size-3 shrink-0" style={{ background: SHADES[i] }} />
            <span className="grow">{t.engine.quoteLines[key]}</span>
            <span className="whitespace-nowrap font-medium">{formatSom(amount)}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

function Days() {
  const longest = Math.max(...TIERS.map((tier) => LEAD_DAYS[tier]));
  return (
    <ul className="grid gap-3">
      {TIERS.map((tier) => (
        <li key={tier} className="grid grid-cols-[6rem_1fr] items-center gap-x-4 sm:grid-cols-[8rem_1fr_7rem]">
          <span className="font-medium">{t.maker.tiers[tier]}</span>
          {/* One block is one working day. */}
          <span aria-hidden className="grid gap-1" style={{ gridTemplateColumns: `repeat(${longest}, 1fr)` }}>
            {Array.from({ length: LEAD_DAYS[tier] }, (_, i) => (
              <span key={i} className="h-7 bg-oak" />
            ))}
          </span>
          <span className="max-sm:col-start-2">{text.days(LEAD_DAYS[tier])}</span>
        </li>
      ))}
    </ul>
  );
}

function OneSheet() {
  const build = buildFurniture(SPEC);
  const [plan] = planCutting([{ orderRef: "A", cutList: materialCutList(build, SELECTION).cutList, selection: SELECTION, spec: SPEC }]);
  const { sheet, sheets } = plan!.nest;
  return (
    <figure className="max-w-lg">
      <SheetMap sheet={sheet} placements={sheets[0]!.placements} grain={MATERIALS[plan!.material].grain} label={text.sheet} plain />
      <figcaption className="mt-3 text-graphite-soft">
        {formatNumber(sheet.length)} × {formatMm(sheet.width)}. {text.sheet}
      </figcaption>
    </figure>
  );
}
