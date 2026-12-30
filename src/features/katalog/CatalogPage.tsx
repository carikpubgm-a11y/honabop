import Link from "next/link";
import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "@/components/site";
import { ButtonLink, SamplePriceTag } from "@/components/ui";
import { findSample } from "@/content/samples";
import { KIND_LIMITS, KIND_SLUGS, LIMITS, type FurnitureKind, type Sample } from "@/lib/contracts";
import { readyKinds } from "@/lib/engine";
import { cx } from "@/lib/cx";
import { formatNumber, formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";
import { cheapestOf, factsOf, samplesOf } from "./facts";
import { FrontDrawing } from "./FrontDrawing";
import { SamplePicture } from "./SamplePicture";

const text = t.katalog;

/** The sample in the picture of each kind, the same one scripts/render uses for `tur-*`. */
const FACES: Record<FurnitureKind, string> = {
  wardrobe: "mat-yashil-shkaf",
  "walk-in": "kiyim-xonasi-eman",
  chest: "sakkiz-tortmali-komod",
  tv: "tokchali-tv-devor",
  bookcase: "uy-kutubxonasi",
  desk: "ish-stoli-tortmali",
  kitchen: "yashil-oshxona",
};
export const faceOf = (kind: FurnitureKind): Sample | null => findSample(FACES[kind]) ?? samplesOf(kind)[0] ?? null;

const widthLimits = (kind: FurnitureKind) => (kind === "wardrobe" ? LIMITS.width : KIND_LIMITS[kind].width);

/** On a phone these get their upright picture; low and wide furniture stays whole only in the wide one. */
const TALL = new Set<FurnitureKind>(["wardrobe", "walk-in", "bookcase"]);

/** Words that stand left of a picture which runs to the right edge. */
const LEFT = "grid gap-3 px-5 pt-6 md:pl-[max(4vw,calc(50vw-44rem))] md:pr-8 md:pt-0";

/** Seven kinds, seven scenes. No two rows are built the same way. */
export function CatalogPage() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <div className="page-x grid items-end gap-x-12 gap-y-5 pb-8 pt-6 lg:grid-cols-[auto_minmax(16rem,26rem)] lg:justify-between lg:pb-10 lg:pt-8">
          <h1 className="text-mega md:whitespace-nowrap">{text.index.title}</h1>
          <div className="max-w-[44ch] pb-2 text-lg">
            <p>{text.index.intro}</p>
            <p className="mt-2 text-base text-graphite-soft">{text.index.priceNote}</p>
          </div>
        </div>

        <Scene kind="wardrobe" sizes="100vw" priority picture="aspect-[7/8] md:order-2 md:aspect-[16/9]" ratio={1.78} className="pb-16 md:grid md:grid-cols-[1fr_2.4fr] md:items-center md:pb-28" words={LEFT} />

        <div className="page-x grid gap-x-10 gap-y-14 md:grid-cols-[5fr_7fr] md:items-start">
          <Scene kind="walk-in" sizes="(min-width: 768px) 60vw, 92vw" picture="aspect-[4/5] md:aspect-square" ratio={0.8} />
          <Scene kind="tv" sizes="(min-width: 768px) 60vw, 110vw" picture="aspect-[3/2] md:aspect-[7/5]" ratio={1.5} />
        </div>

        <div className="mt-20 bg-graphite-deep text-paper md:mt-32">
          <Scene
            kind="kitchen"
            sizes="(min-width: 768px) 68vw, 100vw"
            picture="aspect-[4/3] md:aspect-auto md:h-full md:min-h-[42rem]"
            ratio={1.4}
            dark
            className="md:grid md:grid-cols-[2.1fr_1fr]"
            words="grid content-end gap-4 px-5 pb-14 pt-7 md:pb-16 md:pl-10 md:pr-[max(4vw,calc(50vw-44rem))]"
          />
        </div>

        <div className="page-x mt-16 grid gap-x-10 gap-y-14 md:mt-28 md:grid-cols-[7fr_5fr] md:items-end">
          <Scene kind="chest" sizes="(min-width: 768px) 55vw, 92vw" picture="aspect-[4/3]" ratio={1.33} />
          <Scene kind="bookcase" sizes="(min-width: 768px) 40vw, 92vw" picture="aspect-[4/5]" ratio={0.8} />
        </div>

        <Scene
          kind="desk"
          sizes="(min-width: 768px) 66vw, 100vw"
          picture="aspect-[4/3] md:order-2 md:aspect-[16/9]"
          ratio={1.78}
          className="mt-16 md:mt-28 md:grid md:grid-cols-[1fr_2.1fr] md:items-end"
          words={LEFT}
        />

        <section className="page-x grid gap-6 py-20 md:grid-cols-[1fr_auto] md:items-end md:py-32">
          <div>
            <h2 className="text-poster">{text.index.own.title}</h2>
            <p className="mt-4 max-w-[46ch] text-lg">{text.index.own.text}</p>
          </div>
          <ButtonLink href={`/konstruktor/${KIND_SLUGS.wardrobe}`} className="justify-self-start px-8 py-4 text-lg">
            {text.index.own.action}
          </ButtonLink>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

interface SceneProps {
  kind: FurnitureKind;
  sizes: string;
  picture: string;
  ratio: number;
  words?: string;
  className?: string;
  priority?: boolean;
  dark?: boolean;
}

function Scene({ kind, sizes, picture, ratio, words = "grid gap-3 pt-5", className, priority, dark }: SceneProps): ReactNode {
  const face = faceOf(kind);
  const cheapest = cheapestOf(kind);
  const ready = readyKinds.includes(kind) && cheapest !== null;
  const { min, max } = widthLimits(kind);
  const quiet = dark ? "text-paper/75" : "text-graphite-soft";
  return (
    <article className={cx("group relative", className)}>
      <div className={cx("overflow-hidden", picture)}>
        {face ? <SamplePicture sample={face} id={`tur-${KIND_SLUGS[kind]}`} phoneId={TALL.has(kind) ? `tur-${KIND_SLUGS[kind]}-telefon` : undefined} sizes={sizes} ratio={ratio} priority={priority} /> : null}
      </div>
      <div className={words}>
        <h2 className="text-poster">
          {ready ? (
            <Link
              href={`/katalog/${KIND_SLUGS[kind]}`}
              className={cx("decoration-[0.06em] underline-offset-[0.12em] after:absolute after:inset-0 group-hover:underline", dark && "focus-visible:outline-paper")}
            >
              {text.kinds[kind].short}
            </Link>
          ) : (
            text.kinds[kind].short
          )}
        </h2>
        <p className="max-w-[40ch] text-lg">{text.kinds[kind].why}</p>
        <div>
          {ready ? (
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="display text-head">{text.from(formatSom(cheapest.quote.total))}</span>
              <SamplePriceTag />
            </p>
          ) : (
            <p className="display text-head">{text.soon}</p>
          )}
          <p className={cx("mt-1.5", quiet)}>
            {text.index.range(formatNumber(min), formatNumber(max))}
          </p>
          {ready ? (
            <p aria-hidden className={cx("mt-3 text-lg font-semibold underline decoration-2 underline-offset-4", dark ? "decoration-paper/50" : "decoration-line group-hover:decoration-graphite")}>
              {text.index.open(samplesOf(kind).length)}
            </p>
          ) : null}
          {face ? <Pictured sample={face} dark={dark} /> : null}
        </div>
      </div>
    </article>
  );
}

/** What stands in the picture: the engine's own drawing with its real width, all kinds at one scale. */
function Pictured({ sample, dark }: { sample: Sample; dark?: boolean }) {
  const { build, quote } = factsOf(sample);
  const line = dark ? "border-paper/70 bg-paper/70" : "border-measure bg-measure";
  return (
    <div className="mt-5 flex items-end gap-4">
      <div aria-hidden style={{ width: `${(sample.spec.width * 0.0022).toFixed(2)}rem` }} className="shrink-0">
        <FrontDrawing build={build} selection={sample.selection} className="h-auto w-full" />
        <span className={cx("mt-1.5 flex h-2 items-center border-x-2 bg-transparent!", line)}>
          <i className={cx("h-0.5 w-full", line)} />
        </span>
      </div>
      <p className={cx("text-sm leading-snug", dark ? "text-paper/75" : "text-graphite-soft")}>
        <span className={cx("display block text-xl", dark ? "text-paper" : "text-measure")}>
          {formatNumber(sample.spec.width)} {t.common.mm}
        </span>
        {text.index.pictured(sample.title, formatSom(quote.total))}
      </p>
    </div>
  );
}
