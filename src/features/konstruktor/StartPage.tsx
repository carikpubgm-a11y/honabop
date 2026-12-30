import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site";
import { RenderImage, SamplePriceTag } from "@/components/ui";
import { cheapestOf } from "@/features/katalog/facts";
import { KIND_LIMITS, KIND_SLUGS, LIMITS, type FurnitureKind } from "@/lib/contracts";
import { readyKinds } from "@/lib/engine";
import { formatNumber, formatSom } from "@/lib/format";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";

const text = t.konstruktor;

/** Order and place: the two biggest jobs first and wide, all seven on one screen of a computer. */
const TILES: { kind: FurnitureKind; tall?: boolean; place: string; picture: string; sizes: string }[] = [
  { kind: "wardrobe", place: "", picture: "", sizes: "(min-width: 1024px) 40vw, 80vw" },
  { kind: "walk-in", tall: true, place: "", picture: "", sizes: "(min-width: 1024px) 24vw, 46vw" },
  { kind: "kitchen", place: "col-span-2", picture: "max-lg:aspect-[16/10]", sizes: "(min-width: 1024px) 48vw, 92vw" },
  { kind: "chest", place: "", picture: "", sizes: "(min-width: 1024px) 40vw, 80vw" },
  { kind: "tv", place: "", picture: "", sizes: "(min-width: 1024px) 40vw, 80vw" },
  { kind: "bookcase", tall: true, place: "", picture: "", sizes: "(min-width: 1024px) 24vw, 46vw" },
  { kind: "desk", place: "", picture: "", sizes: "(min-width: 1024px) 40vw, 80vw" },
];

/** What to build: the first step of the constructor. Every kind is seen at once. */
export function StartPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="page-x pb-20 pt-4 lg:pb-28">
        <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-2 pb-6">
          <h1 className="text-title">{text.start.title}</h1>
          <p className="max-w-[46ch] text-lg text-graphite-soft">{text.start.text}</p>
        </div>
        <ul className="grid grid-cols-2 gap-x-3 gap-y-6 lg:grid-cols-4 lg:gap-x-5 lg:gap-y-7">
          {TILES.filter(({ kind }) => readyKinds.includes(kind)).map(({ kind, tall, place, picture, sizes }, i) => {
            const slug = KIND_SLUGS[kind];
            const { min, max } = kind === "wardrobe" ? LIMITS.width : KIND_LIMITS[kind].width;
            const cheapest = cheapestOf(kind);
            return (
              <li key={kind} className={place}>
                <Link href={`/konstruktor/${slug}`} className="group block">
                  <span className={cx("block overflow-hidden rounded-md", picture || "aspect-[4/5] lg:aspect-auto", "lg:h-[max(12.5rem,min(30svh,20rem))]")}>
                    <RenderImage id={`tur-${slug}${tall ? "-telefon" : ""}`} alt="" sizes={sizes} priority={i < 3} cover className="h-full w-full transition-transform duration-500 motion-safe:group-hover:scale-[1.02]" />
                  </span>
                  <span className="mt-2.5 flex flex-wrap items-baseline justify-between gap-x-4">
                    <span className="display text-[1.75rem] leading-tight decoration-2 underline-offset-4 group-hover:underline">{text.kinds[kind]}</span>
                    <span className="text-sm text-graphite-soft">{text.start.range(formatNumber(min), formatNumber(max))}</span>
                  </span>
                  {cheapest ? (
                    <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className="font-semibold tabular-nums">{t.katalog.from(formatSom(cheapest.quote.total))}</span>
                      <SamplePriceTag />
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="mt-10 text-lg">
          {text.start.ready}{" "}
          <Link href="/namunalar" className="font-semibold underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite">
            {text.start.samples}
          </Link>
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
