import { ButtonLink } from "@/components/ui";
import { MATERIALS } from "@/lib/contracts";
import { dataMode } from "@/lib/data/mode";
import { materialCutList, planCutting } from "@/lib/engine";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { PAGES } from "@/lib/site-map";
import { storyParts } from "../story/labels";
import { storyBuild, storyDesign } from "../story/scenes";
import { CutSheet } from "./CutSheet";
import { DrawingView } from "./DrawingView";

const text = t.hero.makers;

/** The wardrobe of the story as the maker gets it: numbered drawing, list and the real cutting plan. */
export function Makers() {
  const parts = storyBuild.parts.length;
  const rows = storyParts.map((part) => ({
    no: part.no,
    name: t.engine.parts[part.name],
    size: part.b ? `${formatNumber(part.a)} × ${formatNumber(part.b)}` : formatNumber(part.a),
    qty: part.qty,
  }));
  const { cutList } = materialCutList(storyBuild, storyDesign.selection);
  const plan = planCutting([{ cutList, selection: storyDesign.selection, spec: storyBuild.spec }])[0]!;
  const { sheet, sheets } = plan.nest;
  // The sheet with the most different pieces says the most.
  const at = sheets.reduce((best, { placements }, i) => (placements.length > sheets[best]!.placements.length ? i : best), 0);
  const { placements } = sheets[at]!;
  const area = placements.reduce((sum, { w, h }) => sum + w * h, 0) / (sheet.length * sheet.width);
  const size = `${formatNumber(sheet.length)} × ${formatNumber(sheet.width)} mm`;
  const page = PAGES.makers.ready ? PAGES.makers : PAGES.cabinet;
  return (
    <section aria-labelledby="usta" className="bg-graphite-deep text-paper">
      <div className="page-x py-16 md:py-24">
        <h2 id="usta" className="max-w-[18ch] text-title">
          {text.title}
        </h2>
        <p className="mt-4 max-w-[56ch] text-lg leading-snug md:text-xl">{text.text(rows.length, parts)}</p>
        <DrawingView rows={rows} alt={text.alt(parts)}>
          <figure className="mt-8">
            <CutSheet sheet={sheet} placements={placements} parts={storyParts} color={MATERIALS[plan.material].color} label={text.sheetAlt(placements.length, size)} />
            <figcaption className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
              <span className="font-semibold">
                {t.engine.materials[plan.material]}, {size}
              </span>
              <span>{text.sheet(at + 1, sheets.length)}</span>
              <span>{text.used(Math.round(area * 100))}</span>
            </figcaption>
          </figure>
        </DrawingView>
        <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4">
          <ButtonLink href={page.href} prefetch={false} tone="light" className="min-h-13 px-7 text-lg">
            {text.cta[dataMode]}
          </ButtonLink>
          <p className="max-w-[60ch]">{text.note[dataMode]}</p>
        </div>
      </div>
    </section>
  );
}
