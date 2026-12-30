import { RenderImage, SamplePriceTag } from "@/components/ui";
import { cx } from "@/lib/cx";
import { MATERIALS, type PartName } from "@/lib/contracts";
import { dataMode } from "@/lib/data/mode";
import { quote, samplePriceList } from "@/lib/engine";
import { formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";
import { storyBuild, storyDesign } from "../story/scenes";
import { storyParts } from "../story/labels";
import { CutSheet } from "./CutSheet";
import { fullestSheets } from "./cutting";
import { FrontSizes } from "./FrontSizes";

const text = t.hero.steps;
/** The pictures are wider than the places they are cut to. */
const sizes = "(max-width: 767px) 400px, 640px";
/** The parts of these pictures that speak of their step. */
const AIM = { niche: "[&_img]:object-[86%_100%]", room: "[&_img]:object-[50%_76%] md:[&_img]:object-[84%_60%]" };

/** From an empty wall to furniture in its place, along one line. The furniture is the wardrobe of the story. */
export function Steps() {
  const pictures = [
    <RenderImage key="1" id="olchash-xona" alt="" sizes={sizes} cover className={cx("h-full", AIM.niche)} />,
    <Priced key="2" />,
    <Sawn key="3" />,
    <RenderImage key="4" id="bosh-4-xonada" phoneId="bosh-4-xonada-telefon" alt="" sizes={sizes} cover className={cx("h-full", AIM.room)} />,
  ];
  return (
    <section aria-labelledby="qadam" className="bg-paper-deep">
      <div className="py-16 md:py-24">
        <h2 id="qadam" className="page-x text-title">
          {text.title}
        </h2>
        {/* On a phone two and two: all four are seen at once. */}
        <ol className="page-x mt-8 grid grid-cols-2 gap-y-10 md:mt-12 lg:grid-cols-[3fr_4.4fr_3fr_4fr]">
          {text.items(dataMode === "demo").map(({ title, about, ...rest }, i) => (
            <li key={title}>
              <div aria-hidden className={cx("relative flex h-14 items-start border-t-2 border-graphite")}>
                <span className="absolute -top-2 left-0 h-3.5 border-l-2 border-graphite" />
                <span className="display pt-2.5 text-[2.2rem]">{i + 1}</span>
              </div>
              <div className={cx(i < 3 && "lg:pr-5", i % 2 === 0 ? "max-lg:pr-2" : "max-lg:pl-2")}>
                <div className="relative h-56 overflow-hidden md:h-80 rounded-sm bg-paper lg:h-[clamp(17rem,25vw,26rem)]">{pictures[i]}</div>
                <h3 className="mt-4 text-lg font-semibold leading-tight lg:text-xl">{title}</h3>
                <p className="mt-1.5 max-w-[34ch] leading-snug">{about}</p>
                {"note" in rest && rest.note ? <p className="mt-1.5 text-sm">{rest.note}</p> : null}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** What the constructor answers with: the inside, its sizes and the sum. */
function Priced() {
  const offer = quote(storyBuild, samplePriceList(), storyDesign.selection);
  return (
    <div className="flex h-full flex-col justify-between gap-2 p-3 lg:gap-3 lg:p-5">
      <FrontSizes design={storyDesign} className="min-h-0 w-full flex-1" />
      <p className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="display whitespace-nowrap text-[1.4rem] tabular-nums lg:text-[1.9rem]">{formatSom(offer.total)}</span>
        {offer.isSample ? <SamplePriceTag /> : null}
      </p>
    </div>
  );
}

/** What the maker opens: the sheet with the doors, numbered for the saw. */
function Sawn() {
  const { material, sheet, placements } = fullestSheets().find(({ placements }) => placements.some(({ id }) => id.includes("door")))!;
  const names = new Map<PartName, number[]>();
  for (const { no, name, partIds } of storyParts) if (placements.some(({ id }) => partIds.some((part) => id.endsWith(part)))) names.set(name, [...(names.get(name) ?? []), no]);
  return (
    <div aria-hidden className="flex h-full flex-col items-center gap-2 p-3 lg:gap-3 lg:p-4">
      <div className="min-h-0 flex-1">
        <CutSheet upright sheet={sheet} placements={placements} parts={storyParts} color={MATERIALS[material].color} ink="#23262a" label="" />
      </div>
      <ul className="self-stretch text-sm leading-snug">
        {[...names].map(([name, numbers]) => (
          <li key={name}>
            <span className="display text-base">{numbers.join(", ")}</span> {t.engine.parts[name]}
          </li>
        ))}
      </ul>
    </div>
  );
}
