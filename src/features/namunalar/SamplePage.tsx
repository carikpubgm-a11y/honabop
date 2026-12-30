import type { CSSProperties } from "react";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site";
import { ButtonLink, RenderImage, SamplePriceTag } from "@/components/ui";
import { findRender } from "@/content/renders";
import { sampleRender } from "@/content/samples";
import { KIND_SLUGS, VARIANTS, type PartName, type Sample } from "@/lib/contracts";
import { drawings } from "@/lib/drawing";
import { explode } from "@/lib/explode";
import { cx } from "@/lib/cx";
import { formatNumber, formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";
import { designPath } from "@/lib/share";
import { hasEquipment, insideText } from "@/features/konstruktor/logic/words";
import { budgetsOf, factsOf, samplesOf, type SampleFacts } from "@/features/katalog/facts";
import { FrontDrawing } from "@/features/katalog/FrontDrawing";
import { kindRender } from "@/features/katalog/faces";
import { SamplePicture, hasRender, picturesFirst } from "@/features/katalog/SamplePicture";
import { ApartPicture } from "./ApartPicture";
import { SampleStage, type StageView } from "./SampleStage";

const text = t.katalog.sample;
const names = t.engine;

const adaptPath = ({ sample, kind }: SampleFacts) => `/konstruktor/${KIND_SLUGS[kind]}?namuna=${sample.slug}`;

export function SamplePage({ sample }: { sample: Sample }) {
  const facts = factsOf(sample);
  return (
    <>
      <SiteHeader />
      <main id="main">
        <Top facts={facts} />
        <Sizes facts={facts} />
        <Budgets facts={facts} />
        <Apart facts={facts} />
        <More facts={facts} />
        {/* On a phone the price and the one main button stay in reach on the whole page. */}
        <div className="sticky bottom-0 z-20 flex items-center justify-between gap-3 border-t border-line bg-paper px-5 py-2.5 lg:hidden">
          <p>
            <span className="display block text-[1.6rem]">{formatSom(facts.quote.total)}</span>
            <SamplePriceTag />
          </p>
          <ButtonLink href={adaptPath(facts)}>{text.adapt}</ButtonLink>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

function Top({ facts }: { facts: SampleFacts }) {
  const { sample, kind, quote, partCount } = facts;
  const { width, height, depth } = sample.spec;
  const { body } = VARIANTS[sample.selection.tier][sample.selection.variant];
  return (
    <section className="lg:grid lg:grid-cols-[1fr_minmax(24rem,28rem)] lg:border-t lg:border-line">
      <SampleStage spec={sample.spec} selection={sample.selection} room={sample.room} title={sample.title} views={viewsOf(facts)} className="lg:h-[calc(100svh-3.75rem)] lg:max-h-[56rem] lg:min-h-[38rem]" />
      <div className="flex flex-col px-5 pb-10 pt-5 md:px-10 lg:pr-[clamp(1.25rem,4vw,4rem)] lg:justify-between lg:gap-8 lg:py-8">
        <div>
          <Link href={`/katalog/${KIND_SLUGS[kind]}`} className="inline-flex min-h-11 items-center text-graphite-soft underline decoration-line decoration-2 underline-offset-4 hover:text-graphite">
            {t.katalog.kinds[kind].short}
          </Link>
          <h1 className="mt-1 text-title">{sample.title}</h1>
          <p className="mt-4 max-w-[46ch] text-lg">{sample.text}</p>
        </div>
        <div className="mt-7 lg:mt-0">
          <dl className="grid grid-cols-3 gap-x-4">
            {([[text.width, width], [text.height, height], [text.depth, depth]] as const).map(([name, value]) => (
              <div key={name} className="border-t-2 border-graphite pt-2">
                <dt className="text-graphite-soft">{name}</dt>
                <dd className="display mt-1 text-[2.4rem]">{formatNumber(value)}</dd>
              </div>
            ))}
          </dl>
          <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5">
            <Row name={text.material} value={names.materials[facts.front]} />
            {body === facts.front ? null : <Row name={text.body} value={names.materials[body]} />}
            <Row name={text.inside} value={insideWords(sample.spec)} />
          </dl>
        </div>
        <div className="mt-7 lg:mt-0">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 max-lg:hidden">
            <span className="display text-[3.2rem]">{formatSom(quote.total)}</span>
            <SamplePriceTag />
          </p>
          <p className="mt-1.5 text-lg">
            {t.katalog.days(quote.leadDays)}, {text.parts(partCount)}
          </p>
          <ButtonLink href={adaptPath(facts)} className="mt-5 w-full py-4 text-lg max-lg:hidden">
            {text.adapt}
          </ButtonLink>
          <p className="mt-3 text-graphite-soft">
            {text.includes} {hasEquipment(sample.spec) ? text.equipment : null}
          </p>
        </div>
      </div>
    </section>
  );
}

/** The room, what is behind the doors, and the parts: as far as there is something to show. */
function viewsOf({ sample, kind, build, parts }: SampleFacts): StageView[] {
  const views: StageView[] = [
    {
      key: "photo",
      label: text.photo,
      picture: <SamplePicture sample={sample} ratio={1.3} priority sizes="(min-width: 1024px) 70vw, 100vw" />,
      thumb: <SamplePicture sample={sample} ratio={1.5} sizes="6rem" />,
    },
  ];
  // The picture of the wardrobe kind is this very piece with its doors open.
  const open = kind === "wardrobe" && hasRender(sample) ? kindRender(sample) : null;
  if (hasDoors(build) && open) {
    const picture = (sizes: string) => <RenderImage id={open} alt={text.openAlt(sample.title)} sizes={sizes} cover className="h-full overflow-hidden" />;
    views.push({ key: "inside", label: text.insideView, picture: picture("(min-width: 1024px) 70vw, 100vw"), thumb: picture("6rem") });
  } else if (hasDoors(build)) {
    const svg = onScreen(drawings.front({ build, selection: sample.selection, parts }, { doors: false }).svg);
    const drawing = (className: string) => <div className={cx("mx-auto h-full [&_svg]:h-full [&_svg]:w-full", className)} dangerouslySetInnerHTML={{ __html: svg }} />;
    views.push({
      key: "inside",
      label: text.insideView,
      picture: (
        <figure className="mm-paper relative h-full bg-white">
          <div role="img" aria-label={text.insideAlt(sample.title)} className="h-full">
            {drawing("p-3 md:p-10")}
          </div>
          <figcaption className="absolute bottom-2 right-2 rounded-sm bg-graphite-deep/70 px-2 py-0.5 text-sm text-paper">{t.katalog.drawing}</figcaption>
        </figure>
      ),
      thumb: drawing("bg-white p-1"),
    });
  }
  const { apart } = sampleRender(sample.slug);
  if (findRender(apart))
    views.push({
      key: "apart",
      label: text.apartView,
      picture: <RenderImage id={apart} alt={text.apartAlt(sample.title)} sizes="(min-width: 1024px) 70vw, 100vw" cover className="h-full overflow-hidden bg-ember-night" />,
      thumb: <RenderImage id={apart} alt="" sizes="6rem" cover className="h-full overflow-hidden" />,
    });
  return views;
}
const hasDoors = (build: SampleFacts["build"]) => build.parts.some((part) => part.name === "door");

/** A wardrobe is told by its sections, the same ones counted together: "Ilgichli 2 boʻlim, tokchali 1 boʻlim". */
function insideWords(spec: Sample["spec"]): string {
  if (!("sections" in spec)) return insideText(spec);
  const kinds = [...new Set(spec.sections)];
  const words = kinds.map((kind) => text.insideCount(t.konstruktor.inside.kinds[kind], spec.sections.filter((other) => other === kind).length)).join(", ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const Row = ({ name, value }: { name: string; value: string }) => (
  <>
    <dt className="text-graphite-soft">{name}</dt>
    <dd className="font-medium">{value}</dd>
  </>
);

/** The one ember scene of the page. */
function Apart({ facts }: { facts: SampleFacts }) {
  const { sample, build, parts, partCount, hardware, hardwareCount } = facts;
  const id = sampleRender(sample.slug).apart;
  const rendered = findRender(id) !== null;
  const drawn = drawings.exploded({ build, selection: sample.selection, parts, plan: explode(build) }, { t: 1 }).svg;
  const picture = onScreen(drawn).replace(LINE_OF_BUBBLE, '<g class="to-$3">$1</g>$2');
  return (
    <section aria-labelledby="apart" className="bg-ember-night text-paper">
      <ApartPicture id={id} rendered={rendered} drawing={picture} spec={sample.spec} selection={sample.selection} alt={text.apartAlt(sample.title)}>
        <h2 id="apart" className="text-poster">
          {text.apart}
        </h2>
        <p className="mt-3 flex flex-wrap gap-x-8 gap-y-2">
          <Count value={partCount} word={text.partsWord} />
          <Count value={hardwareCount} word={text.hardwareWord} />
        </p>
      </ApartPicture>
      <div className="page-x grid gap-x-16 gap-y-10 py-12 md:py-16 lg:grid-cols-[1fr_1.35fr]">
        <div>
          <p className="max-w-[46ch] text-lg">{rendered ? text.apartText : text.apartDrawn}</p>
          <p className="mt-3 max-w-[46ch] text-paper/75 max-md:hidden">{text.letters}</p>
          <details className="group mt-6 border-y border-paper/25">
            <summary className="flex min-h-14 items-center justify-between gap-4 text-lg font-semibold focus-visible:outline-paper [&::-webkit-details-marker]:hidden">
              {text.allHardware(formatNumber(hardwareCount))}
              <Chevron className="group-open:rotate-180" />
            </summary>
            <ul className="columns-2 gap-x-8 pb-3 pt-2">
              {hardware.map(({ type, qty, letters }) => (
                <li key={type} className="mb-2.5 flex break-inside-avoid items-baseline gap-3">
                  <span className="display min-w-[1.6em] shrink-0 text-[1.7rem]">{formatNumber(qty)}</span>
                  <span className="leading-tight">
                    {names.hardware[type]}
                    {letters.length > 0 ? <span className="block text-sm text-paper/70 max-md:hidden">{letters.join(", ")}</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          </details>
          <p className="mt-5 max-w-[46ch] text-paper/75">{text.unconfirmed}</p>
        </div>
        <div className="min-w-0 self-start">
          <h3 className="border-b-2 border-paper/60 pb-3 text-lg">{text.partsTable}</h3>
          <PartsTable rows={parts.slice(0, SHOWN)} />
          {parts.length > SHOWN ? (
            <details className="group">
              <summary className="flex min-h-14 items-center justify-between gap-4 font-semibold group-open:hidden focus-visible:outline-paper [&::-webkit-details-marker]:hidden">
                {text.restParts(parts.length - SHOWN)}
                <Chevron />
              </summary>
              <PartsTable rows={parts.slice(SHOWN)} more />
            </details>
          ) : null}
        </div>
      </div>
    </section>
  );
}

const Chevron = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 12 8" className={cx("w-4 shrink-0", className)} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
    <path d="m1 1 5 5 5-5" />
  </svg>
);

/** Enough rows to see what the table is; the rest opens. */
const SHOWN = 6;

const PartsTable = ({ rows, more = false }: { rows: SampleFacts["parts"]; /** Goes on from the table above: its heads are not said twice. */ more?: boolean }) => (
  <table className="w-full table-fixed text-left tabular-nums">
    <colgroup>
      <col className="w-9" />
      <col />
      <col className="w-36" />
      <col className="w-12" />
    </colgroup>
    <thead className={more ? "sr-only" : "text-sm text-paper/75 [&_th]:pt-2.5 [&_th]:font-normal"}>
      <tr>
        <th>{text.table.no}</th>
        <th>{text.table.name}</th>
        <th className="text-right">{text.table.size}</th>
        <th className="text-right">{text.table.qty}</th>
      </tr>
    </thead>
    <tbody>
      {rows.map((row) => (
        <tr key={row.no} className="border-b border-paper/20">
          <td className="display py-2.5 text-[1.25rem]">{row.no}</td>
          <td className="py-2.5 pr-3">
            {names.parts[row.name]}
            <span className="block text-sm text-paper/70">{row.material ? names.materials[row.material] : names.metal}</span>
          </td>
          <td className="py-2.5 text-right whitespace-nowrap">{row.b === 0 ? `${formatNumber(row.a)}, Ø${row.thickness}` : `${formatNumber(row.a)} × ${formatNumber(row.b)} × ${row.thickness}`}</td>
          <td className="display py-2.5 text-right text-[1.25rem]">{row.qty}</td>
        </tr>
      ))}
    </tbody>
  </table>
);

const Count = ({ value, word }: { value: number; word: string }) => (
  <span className="flex items-baseline gap-3">
    <span className="display text-title">{formatNumber(value)}</span>
    <span className="text-lg">{word}</span>
  </span>
);

/** The scale is true on paper only. */
/** The line from a number or letter to its piece, as src/lib/drawing/svg.ts writes it: goes together with its bubble. */
const LINE_OF_BUBBLE = /(<path [^>]*stroke-opacity="\.75"\/><path [^>]*\/><circle [^>]*\/>)(<g class="bubble" data-(letter|no))/g;
const onScreen = (svg: string) => svg.replace(/<text[^>]*>M 1:[^<]*<\/text>/g, "");

function Sizes({ facts }: { facts: SampleFacts }) {
  const { sample, build, parts } = facts;
  const input = { build, selection: sample.selection, parts };
  const open = drawings.front(input, { doors: false });
  const side = drawings.side(input, { section: 0 });
  const doors = hasDoors(build);
  const shown = [
    ...(doors ? [{ name: text.closed, drawing: drawings.front(input, { doors: true }) }] : []),
    { name: doors ? text.opened : text.closed, drawing: open },
    { name: text.section, drawing: side },
  ];
  const width = shown.reduce((sum, { drawing }) => sum + drawing.width, 0);
  return (
    <section aria-labelledby="sizes" className="mm-paper bg-white">
      <div className="page-x pt-14 md:pt-20">
        <h2 id="sizes" className="text-poster">
          {text.sizes}
        </h2>
        <p className="mt-3 max-w-[52ch] text-balance text-lg">{text.sizesText}</p>
      </div>
      {/* One scale on paper side by side; on a phone one under another, each as wide as the screen. */}
      <div className="overflow-x-auto overscroll-x-contain pb-14 pt-8 md:pb-20" tabIndex={0} role="group" aria-labelledby="sizes">
        <div className="page-x flex flex-col gap-10 md:w-max md:flex-row md:items-end md:gap-8 lg:w-full lg:gap-12">
          {shown.map(({ name, drawing }) => (
            <figure
              key={name}
              style={{ "--wide": `max(${drawing.width * 3.6}px, calc((min(100vw, 96rem) - 14rem) * ${Math.min(0.62, drawing.width / width)}))`, "--phone": `max(min(100%, ${drawing.width * 3.6}px), ${drawing.width * 2.9}px)` } as CSSProperties}
              className="w-(--phone) shrink-0 md:w-(--wide)"
            >
              <div className="max-md:[&_text]:[font-size:4.6px] [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: onScreen(drawing.svg) }} />
              <figcaption className="mt-3 font-semibold">{name}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

function Budgets({ facts }: { facts: SampleFacts }) {
  const { sample, quote } = facts;
  const all = budgetsOf(sample);
  // Only what this piece really has is said to differ.
  const has = (name: PartName) => facts.build.parts.some((part) => part.name === name);
  const moving = `${has("door") ? "doors" : ""}${has("drawer-front") ? "drawers" : ""}` as keyof typeof text.moving;
  const words = text.moving[moving];
  const sameBody = new Set(all.map(({ selection }) => VARIANTS[selection.tier][selection.variant].body)).size === 1;
  return (
    <section aria-labelledby="budgets" className="page-x pb-16 pt-16 md:pb-24 md:pt-24">
      <div className="grid items-end gap-x-12 gap-y-3 md:grid-cols-[1.4fr_1fr]">
        <h2 id="budgets" className="text-poster">
          {text.budgets}
        </h2>
        <p className="max-w-[44ch] pb-1 text-lg">{words.differs}{sameBody ? null : ` ${text.bodyToo}`}</p>
      </div>
      <ol className="mt-10 divide-y divide-line border-y border-line lg:mt-14 lg:grid lg:grid-cols-3 lg:divide-x lg:divide-y-0 lg:border-y-0">
        {all.map(({ selection, build, quote: price, own }) => {
          const more = price.total - quote.total;
          const { tiers, variants } = t.configurator.budget;
          return (
            <li key={selection.tier} className={cx("grid grid-cols-[7.5rem_1fr] gap-x-5 py-7 lg:flex lg:flex-col lg:px-9 lg:py-0 lg:first:pl-0 lg:last:pr-0", own && "relative")}>
              <div className="flex items-start lg:h-64 lg:items-end lg:border-b-4 lg:border-graphite">
                <FrontDrawing build={build} selection={selection} className="max-h-full w-full" />
              </div>
              <div className="lg:mt-6">
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="display text-head">{tiers[selection.tier].title}</span>
                  {own ? <span className="rounded-sm bg-graphite px-2 py-0.5 text-sm font-medium text-paper">{text.own}</span> : null}
                </p>
                <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className="display text-[2rem]">{formatSom(price.total)}</span>
                  <SamplePriceTag />
                </p>
                <p className="mt-1 text-graphite-soft">
                  {own ? null : `${more === 0 ? text.same : more > 0 ? text.dearer(formatSom(more)) : text.cheaper(formatSom(-more))}, `}
                  {t.katalog.days(price.leadDays)}
                </p>
                <p className="mt-3">
                  <strong className="font-semibold">{variants[selection.tier][selection.variant]}.</strong> {words[selection.tier]}
                </p>
                {own ? null : (
                  <Link
                    href={designPath({ spec: sample.spec, selection })}
                    prefetch={false}
                    className="mt-2 inline-flex min-h-11 items-center font-semibold underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite"
                  >
                    {text.openThis}
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function More({ facts }: { facts: SampleFacts }) {
  const all = picturesFirst(samplesOf(facts.kind));
  const at = all.findIndex(({ slug }) => slug === facts.sample.slug);
  // The next ones round the list: every sample leads to every other.
  const next = [1, 2].map((step) => all[(at + step) % all.length]!).filter((item, i, list) => item.slug !== facts.sample.slug && list.indexOf(item) === i);
  return (
    <section aria-labelledby="more" className="bg-paper-deep">
      <div className="page-x py-14 md:py-20">
        <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1">
          <h2 id="more" className="text-head">
            {text.more}
          </h2>
          <Link href={`/katalog/${KIND_SLUGS[facts.kind]}`} className="inline-flex min-h-11 items-center font-semibold underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite">
            {text.all(t.katalog.kinds[facts.kind].short)}
          </Link>
        </div>
        <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-9 [--row:13rem] md:[--row:24rem]">
          {next.map((sample) => {
            const item = factsOf(sample);
            return (
              <li key={sample.slug} style={{ flexGrow: item.ratio * 100, flexBasis: `calc(var(--row) * ${item.ratio})` }} className="group relative max-w-full">
                <div style={{ aspectRatio: item.ratio }} className="overflow-hidden rounded-sm">
                  <SamplePicture sample={sample} ratio={item.ratio} sizes="(min-width: 768px) 50vw, 92vw" />
                </div>
                <h3 className="mt-3 text-lg">
                  <Link href={`/namunalar/${sample.slug}`} prefetch={false} className="underline-offset-4 after:absolute after:inset-0 group-hover:underline">
                    {sample.title}
                  </Link>
                </h3>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className="display text-[1.6rem]">{formatSom(item.quote.total)}</span>
                  <SamplePriceTag />
                </p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
