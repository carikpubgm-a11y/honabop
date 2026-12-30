import Image from "next/image";
import { RenderImage } from "@/components/ui";
import { cx } from "@/lib/cx";
import { dataMode } from "@/lib/data/mode";
import { t } from "@/lib/i18n";

const text = t.hero.steps;

const PLACES = ["lg:col-span-5", "lg:col-span-7", "lg:col-span-7", "lg:col-span-5"];
const picture = "relative overflow-hidden rounded-sm aspect-[16/10] lg:aspect-auto lg:h-[clamp(17rem,25vw,27rem)]";
const sizes = "(max-width: 1023px) 100vw, 56vw";

/** From an empty wall to furniture in its place. */
export function Steps() {
  const pictures = [
    <RenderImage key="1" id="olchash-xona" alt="" sizes={sizes} cover className="h-full" />,
    // The page itself, photographed: scripts/home-screen.cjs.
    <Image key="2" src="/hero/konstruktor.webp" alt="" fill sizes={sizes} className="object-cover object-left-top" />,
    <RenderImage key="3" id="ustalar-hero" alt="" sizes={sizes} cover className="h-full" />,
    <RenderImage key="4" id="bosh-4-xonada" alt="" sizes={sizes} cover className="h-full" />,
  ];
  return (
    <section aria-labelledby="qadam" className="bg-paper-deep">
      <div className="page-x py-16 md:py-24">
        <h2 id="qadam" className="text-title">
          {text.title}
        </h2>
        <ol className="mt-8 grid gap-x-5 gap-y-10 md:mt-10 lg:grid-cols-12 lg:gap-y-12">
          {text.items(dataMode === "demo").map(({ title, about }, i) => (
            <li key={title} className={PLACES[i]}>
              <div className={cx(picture, "bg-paper")}>{pictures[i]}</div>
              <h3 className="display mt-4 text-[1.75rem] lg:text-[2rem]">
                {i + 1}. {title}
              </h3>
              <p className="mt-1.5 max-w-[52ch] text-lg leading-snug">{about}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
