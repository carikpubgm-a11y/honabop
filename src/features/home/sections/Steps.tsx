import { RenderImage, SamplePriceTag } from "@/components/ui";
import { cx } from "@/lib/cx";
import { dataMode } from "@/lib/data/mode";
import { quote, samplePriceList } from "@/lib/engine";
import { formatNumber, formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";
import { storyBuild, storyDesign } from "../story/scenes";
import { FrontSizes } from "./FrontSizes";

const text = t.hero.steps;
const sizes = "(max-width: 1023px) 80vw, 28vw";
/** The parts of these pictures that speak of their step. */
const AIM = { niche: "[&_img]:object-[86%_100%]", boards: "[&_img]:object-[78%_60%]", room: "[&_img]:object-[62%_60%]" };

/** From an empty wall to furniture in its place, along one line. The furniture is the wardrobe of the story. */
export function Steps() {
  const pictures = [
    <RenderImage key="1" id="olchash-xona" alt="" sizes={sizes} cover className={cx("h-full", AIM.niche)} />,
    <Priced key="2" />,
    <RenderImage key="3" id="ustalar-hero" alt="" sizes={sizes} cover className={cx("h-full", AIM.boards)} />,
    <RenderImage key="4" id="namuna-eman-yotoqxona-shkafi" alt="" sizes={sizes} cover className={cx("h-full", AIM.room)} />,
  ];
  return (
    <section aria-labelledby="qadam" className="bg-paper-deep">
      <div className="py-16 md:py-24">
        <h2 id="qadam" className="page-x text-title">
          {text.title}
        </h2>
        {/* On a phone the four go by sideways; the next one always looks in. */}
        <div role="group" aria-labelledby="qadam" tabIndex={0} className="mt-8 snap-x snap-mandatory scroll-px-5 overflow-x-auto pb-2 [scrollbar-width:none] md:mt-12">
          <ol className="page-x grid w-max grid-cols-[repeat(4,min(78vw,24rem))] lg:w-auto lg:grid-cols-[3fr_4.4fr_3fr_4fr]">
            {text.items(dataMode === "demo").map(({ title, about }, i) => (
              <li key={title} className="snap-start">
                <div aria-hidden className={cx("relative flex h-14 items-start border-t-2 border-graphite", i === 3 && "mr-0")}>
                  <span className="absolute -top-2 left-0 h-3.5 border-l-2 border-graphite" />
                  <span className="display pt-2.5 text-[2.2rem]">{i + 1}</span>
                </div>
                <div className={i < 3 ? "pr-4 lg:pr-5" : undefined}>
                  <div className="relative h-72 overflow-hidden rounded-sm bg-paper lg:h-[clamp(17rem,25vw,26rem)]">{pictures[i]}</div>
                  <h3 className="mt-4 text-xl font-semibold leading-tight">{title}</h3>
                  <p className="mt-1.5 max-w-[34ch] leading-snug">{about}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

/** What the constructor answers with: the inside, three sizes and the sum. */
function Priced() {
  const { width, height, depth } = storyDesign.spec;
  const offer = quote(storyBuild, samplePriceList(), storyDesign.selection);
  return (
    <div className="flex h-full items-stretch gap-4 p-4 lg:gap-5 lg:p-5">
      <FrontSizes design={storyDesign} className="h-full min-w-0 shrink" />
      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <dl className="grid gap-1.5 lg:gap-3">
          {[width, height, depth].map((mm, i) => (
            <div key={text.sizes[i]}>
              <dt className="text-sm">{text.sizes[i]}</dt>
              <dd className="display border-b-2 border-graphite pb-0.5 text-2xl tabular-nums lg:text-[1.9rem]">{formatNumber(mm)}</dd>
            </div>
          ))}
        </dl>
        <div>
          {offer.isSample ? <SamplePriceTag /> : null}
          <p className="display mt-1 whitespace-nowrap text-2xl tabular-nums lg:text-[1.9rem]">{formatSom(offer.total)}</p>
        </div>
      </div>
    </div>
  );
}
