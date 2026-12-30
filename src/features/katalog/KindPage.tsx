import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site";
import { ButtonLink, SamplePriceTag } from "@/components/ui";
import { FURNITURE_KINDS, KIND_SLUGS, type FurnitureKind } from "@/lib/contracts";
import { readyKinds } from "@/lib/engine";
import { cx } from "@/lib/cx";
import { formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";
import { topOf } from "@/features/viewer3d/room-shape";
import { cardOf, cheapestOf, factsOf, samplesOf } from "./facts";
import { FrontDrawing } from "./FrontDrawing";
import { Gallery } from "./Gallery";
import { SamplePicture, pictureLabel } from "./SamplePicture";

const text = t.katalog;

export function KindPage({ kind }: { kind: FurnitureKind }) {
  const all = samplesOf(kind);
  const cheapest = cheapestOf(kind);
  const pictures = Object.fromEntries(
    all.map((sample) => [sample.slug, <SamplePicture key={sample.slug} sample={sample} ratio={factsOf(sample).ratio} sizes="(min-width: 768px) 50vw, 92vw" />]),
  );
  const wall = Object.fromEntries(all.map((sample) => [sample.slug, <FrontDrawing key={sample.slug} build={factsOf(sample).build} selection={sample.selection} />]));
  return (
    <>
      <SiteHeader />
      <main id="main">
        <nav aria-label={text.kindPage.others} className="overflow-x-auto border-y border-line">
          <ul className="page-x flex w-max gap-7 md:w-full">
            {FURNITURE_KINDS.filter((other) => readyKinds.includes(other)).map((other) => (
              <li key={other}>
                <Link
                  href={`/katalog/${KIND_SLUGS[other]}`}
                  aria-current={other === kind ? "page" : undefined}
                  className={cx("inline-flex min-h-12 items-center border-b-3 whitespace-nowrap", other === kind ? "border-graphite font-semibold" : "border-transparent text-graphite-soft hover:text-graphite")}
                >
                  {text.kinds[other].short}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="page-x grid items-end gap-x-12 gap-y-3 pb-6 pt-5 md:grid-cols-[1.4fr_1fr] md:pb-8 md:pt-6">
          <h1 className="text-mega md:text-[clamp(5rem,9vw,9rem)]">{text.kinds[kind].short}</h1>
          <div className="pb-2">
            <p className="max-w-[42ch] text-lg">{text.kinds[kind].why}</p>
            <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3 md:mt-5">
              {cheapest ? (
                <p className="flex items-center gap-3">
                  <span className="display text-head">{text.from(formatSom(cheapest.quote.total))}</span>
                  <SamplePriceTag />
                </p>
              ) : null}
              <ButtonLink tone="secondary" href={`/konstruktor/${KIND_SLUGS[kind]}`} className="max-md:hidden">
                {text.kindPage.build}
              </ButtonLink>
            </div>
          </div>
        </div>
        <Gallery kind={kind} cards={all.map(cardOf)} pictures={pictures} labels={Object.fromEntries(all.map((sample) => [sample.slug, pictureLabel(sample)]))} wall={wall} wallHeight={Math.max(...all.map((sample) => topOf(factsOf(sample).build)))} large />
      </main>
      <SiteFooter />
    </>
  );
}
