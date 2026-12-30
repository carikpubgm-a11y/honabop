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
import { KindTabs } from "./KindTabs";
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

/** Seven kinds in four rows. No two rows are built the same way. */
export function CatalogPage() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <KindTabs current={null} />
        <div className="page-x grid items-end gap-x-12 gap-y-4 pb-7 pt-6 lg:grid-cols-[auto_minmax(16rem,26rem)] lg:justify-between lg:pb-8 lg:pt-7">
          <h1 className="text-mega md:whitespace-nowrap md:text-[clamp(5rem,9vw,9rem)]">{text.index.title}</h1>
          <p className="max-w-[44ch] pb-2 text-lg">{text.index.intro}</p>
        </div>

        <Scene kind="wardrobe" sizes="100vw" priority picture="aspect-[7/8] md:order-2 md:aspect-[16/9]" ratio={1.78} className="pb-14 md:grid md:grid-cols-[1fr_2.4fr] md:items-center md:pb-20" words={LEFT} />

        <div className="page-x grid gap-x-10 gap-y-14 md:grid-cols-[5fr_7fr] md:items-start">
          <Scene kind="walk-in" sizes="(min-width: 768px) 60vw, 92vw" picture="aspect-[4/5] md:aspect-square" ratio={0.8} />
          <Scene kind="tv" sizes="(min-width: 768px) 60vw, 110vw" picture="aspect-[3/2] md:aspect-[7/5]" ratio={1.5} />
        </div>

        <div className="mt-16 bg-graphite-deep text-paper md:mt-24">
          <Scene
            kind="kitchen"
            sizes="(min-width: 768px) 68vw, 100vw"
            picture="aspect-[4/3] md:aspect-[16/10]"
            ratio={1.4}
            dark
            className="md:grid md:grid-cols-[2.1fr_1fr]"
            words="grid content-end gap-3 px-5 pb-12 pt-7 md:pl-10 md:pr-[max(4vw,calc(50vw-44rem))]"
          />
        </div>

        {/* As wide as their pictures are, so all three are equally high. */}
        <div className="page-x mt-14 grid gap-x-8 gap-y-14 md:mt-24 md:grid-cols-[4fr_2.55fr_4fr]">
          <Scene kind="chest" small sizes="(min-width: 768px) 45vw, 92vw" picture="aspect-[4/3]" ratio={1.33} />
          <Scene kind="bookcase" small sizes="(min-width: 768px) 32vw, 92vw" picture="aspect-[4/5] md:aspect-[2.55/3]" ratio={0.8} />
          <Scene kind="desk" small sizes="(min-width: 768px) 50vw, 120vw" picture="aspect-[4/3]" ratio={1.33} />
        </div>

        <section className="page-x grid gap-6 py-20 md:grid-cols-[1fr_auto] md:items-end md:py-24">
          <div>
            <h2 className="text-poster">{text.index.own.title}</h2>
            <p className="mt-4 max-w-[46ch] text-lg">{text.index.own.text}</p>
          </div>
          <ButtonLink href="/konstruktor" className="justify-self-start px-8 py-4 text-lg">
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
  /** One of three in a row. */
  small?: boolean;
}

function Scene({ kind, sizes, picture, ratio, words = "grid gap-3 pt-5", className, priority, dark, small }: SceneProps): ReactNode {
  const face = faceOf(kind);
  const cheapest = cheapestOf(kind);
  const ready = readyKinds.includes(kind) && cheapest !== null;
  // The big number is the cheapest sample; the one in the picture says its own.
  const shown = face ? factsOf(face).quote.total : null;
  const { min, max } = widthLimits(kind);
  const quiet = dark ? "text-paper/75" : "text-graphite-soft";
  return (
    <article className={cx("group relative", className)}>
      <div className={cx("overflow-hidden", picture)}>
        {face ? <SamplePicture sample={face} id={`tur-${KIND_SLUGS[kind]}`} phoneId={TALL.has(kind) ? `tur-${KIND_SLUGS[kind]}-telefon` : undefined} sizes={sizes} ratio={ratio} priority={priority} /> : null}
      </div>
      <div className={words}>
        <h2 className={small ? "text-poster md:text-title" : "text-poster"}>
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
            {shown !== null && shown !== cheapest?.quote.total ? <span className="block">{text.index.pictured(formatSom(shown))}</span> : null}
            {text.index.range(formatNumber(min), formatNumber(max))}
          </p>
          {ready ? (
            <p aria-hidden className={cx("mt-3 text-lg font-semibold underline decoration-2 underline-offset-4", dark ? "decoration-paper/50" : "decoration-line group-hover:decoration-graphite")}>
              {text.index.open(samplesOf(kind).length)}
            </p>
          ) : null}
        </div>
      </div>
    </article>
  );
}
