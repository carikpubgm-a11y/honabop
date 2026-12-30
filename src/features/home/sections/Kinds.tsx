import Link from "next/link";
import { RenderImage, SamplePriceTag } from "@/components/ui";
import { faceOf } from "@/features/katalog/faces";
import type { FurnitureKind } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { buildFurniture, quote, samplePriceList, specForSelection } from "@/lib/engine";
import { formatMm, formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";
import { designPath } from "@/lib/share";
import { kindItems } from "./pictures";

const text = t.hero.kinds;

/** Two large pictures, three small, two middle ones: all seven are seen at once. */
const PLACES: Record<FurnitureKind, { place: string; picture: string; sizes: string }> = {
  wardrobe: { place: "col-span-2 lg:col-span-7", picture: "aspect-[3/2] lg:aspect-auto lg:h-[clamp(22rem,33vw,34rem)]", sizes: "(max-width: 1023px) 100vw, 56vw" },
  kitchen: { place: "col-span-2 lg:col-span-5", picture: "aspect-[3/2] lg:aspect-auto lg:h-[clamp(22rem,33vw,34rem)]", sizes: "(max-width: 1023px) 100vw, 60vw" },
  "walk-in": { place: "lg:col-span-4", picture: "aspect-square lg:aspect-[8/5]", sizes: "(max-width: 1023px) 80vw, 32vw" },
  chest: { place: "lg:col-span-4", picture: "aspect-square lg:aspect-[8/5]", sizes: "(max-width: 1023px) 80vw, 32vw" },
  desk: { place: "lg:col-span-4", picture: "aspect-square lg:aspect-[8/5]", sizes: "(max-width: 1023px) 80vw, 32vw" },
  tv: { place: "lg:col-span-6", picture: "aspect-square lg:aspect-[2/1]", sizes: "(max-width: 1023px) 80vw, 48vw" },
  bookcase: { place: "col-span-2 lg:col-span-6", picture: "aspect-[2/1]", sizes: "(max-width: 1023px) 100vw, 48vw" },
};

export function Kinds() {
  return (
    <section aria-labelledby="turlar" className="bg-paper">
      <div className="page-x py-16 md:py-24">
        <h2 id="turlar" className="scroll-mt-24 text-title">
          {text.title}
        </h2>
        <ul className="mt-8 grid grid-cols-2 gap-x-3 gap-y-8 md:mt-10 lg:grid-cols-12 lg:gap-x-5 lg:gap-y-10">
          {kindItems().map(({ kind, name, href, render }) => {
            const { place, picture, sizes } = PLACES[kind];
            // On a small square the label would lie on the furniture: there it stands under the picture.
            const small = !place.includes("col-span-2");
            // The picture, the width and the price are of one piece of furniture, and the link opens that one.
            const face = faceOf(kind);
            const offer = face && quote(buildFurniture(specForSelection(face.spec, face.selection)), samplePriceList(), face.selection);
            return (
              <li key={kind} className={place}>
                <Link href={face ? designPath(face) : href} prefetch={false} className="group block">
                  {/* Not drawn far below the screen: its picture must not take the line from the first screen. */}
                  <span className={cx("relative block overflow-hidden rounded-sm [content-visibility:auto]", picture)}>
                    <RenderImage id={render} alt="" sizes={sizes} cover className={cx("!absolute inset-0 transition-transform duration-700 ease-out-soft motion-safe:group-hover:scale-[1.03]", small && "max-lg:[&_figcaption]:hidden")} />
                  </span>
                  <span className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <span className="display text-[1.75rem] decoration-2 underline-offset-4 group-hover:underline lg:text-[2rem]">
                      {name}
                      <svg aria-hidden viewBox="0 0 24 24" className="ml-2 inline-block size-[0.62em] align-[0.02em] transition-transform motion-safe:group-hover:translate-x-1" fill="none" stroke="currentColor" strokeWidth={3}>
                        <path d="M3 12h17M13 5l7 7-7 7" />
                      </svg>
                    </span>
                    {face && offer ? (
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="whitespace-nowrap">{text.width(formatMm(face.spec.width))}</span>
                        <span className="whitespace-nowrap font-semibold">{formatSom(offer.total)}</span>
                        {offer.isSample ? <SamplePriceTag /> : null}
                        {small ? <span className="text-sm lg:hidden">{t.common.render}</span> : null}
                      </span>
                    ) : null}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
