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

const text = t.hero.makers;

/** The real cutting plan of the wardrobe above, as large as the screen allows. */
export function Makers() {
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
    <section aria-labelledby="usta" className="overflow-hidden bg-graphite text-paper">
      <div className="page-x grid gap-x-16 gap-y-12 py-20 md:py-28 lg:grid-cols-[1fr_1.7fr] lg:items-center">
        <div>
          <h2 id="usta" className="text-poster">
            {text.title}
          </h2>
          <p className="mt-6 max-w-[36ch] text-lg md:text-xl">{text.text}</p>
          <ButtonLink href={page.href} prefetch={false} tone="light" className="mt-8 min-h-13 px-7 text-lg">
            {text.cta}
          </ButtonLink>
          <p className="mt-4 max-w-[40ch]">{text.note[dataMode]}</p>
        </div>
        <figure className="lg:-mr-[clamp(1.25rem,4vw,4rem)]">
          <CutSheet sheet={sheet} placements={placements} parts={storyParts} color={MATERIALS[plan.material].color} label={text.sheetAlt(placements.length, size)} />
          <figcaption className="mt-3 flex flex-wrap gap-x-8 gap-y-1 tabular-nums">
            <span className="font-semibold">
              {t.engine.materials[plan.material]}, {size}
            </span>
            <span>{text.sheet(at + 1, sheets.length)}</span>
            <span>{text.used(Math.round(area * 100))}</span>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
