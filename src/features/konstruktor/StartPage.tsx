import Link from "next/link";
import type { CSSProperties } from "react";
import { SiteFooter, SiteHeader } from "@/components/site";
import { RenderImage, SamplePriceTag } from "@/components/ui";
import { KIND_LIMITS, KIND_SLUGS, LIMITS, type FurnitureKind } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { readyKinds } from "@/lib/engine";
import { formatNumber, formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";
import { PICTURE, inPicture, picturedPrice, picturedSample, startPrice } from "./logic/start";

const text = t.konstruktor;

const NARROW = "lg:col-span-5";
/**
 * Two rows on a computer, every picture as wide as its furniture asks for. `at`: which part of the picture stays when
 * it is cut to its place, 0 is the left (upper) edge and 1 the right (lower) one.
 */
const TILES: { kind: FurnitureKind; place: string; shape: string; at: readonly [number, number]; sizes: string }[] = [
  { kind: "wardrobe", place: "col-span-2 lg:col-span-9", shape: "aspect-[16/10]", at: [0.42, 0.7], sizes: "(min-width: 1024px) 44vw, 100vw" },
  { kind: "walk-in", place: "lg:col-span-7", shape: "aspect-[5/4]", at: [0.33, 0.7], sizes: "(min-width: 1024px) 40vw, 80vw" },
  { kind: "bookcase", place: "lg:col-span-8", shape: "aspect-[5/4]", at: [0.4, 0.7], sizes: "(min-width: 1024px) 40vw, 80vw" },
  { kind: "kitchen", place: "col-span-2 lg:col-span-7", shape: "aspect-[16/10]", at: [0.5, 0.7], sizes: "(min-width: 1024px) 34vw, 100vw" },
  { kind: "chest", place: NARROW, shape: "aspect-[5/4]", at: [0.62, 0.8], sizes: "(min-width: 1024px) 30vw, 80vw" },
  { kind: "desk", place: NARROW, shape: "aspect-[5/4]", at: [0.6, 0.8], sizes: "(min-width: 1024px) 30vw, 80vw" },
  { kind: "tv", place: "col-span-2 lg:col-span-7", shape: "aspect-[16/10]", at: [0.5, 0.8], sizes: "(min-width: 1024px) 34vw, 100vw" },
];

/** The real width of the furniture in the picture, measured on the floor before it; of the first one the height, too. */
function Measures({ kind, at, tall, half }: { kind: FurnitureKind; at: readonly [number, number]; tall: boolean; half: boolean }) {
  const sample = picturedSample(kind);
  if (!sample) return null;
  const { width, height, depth } = sample.spec;
  const floor = depth + 170;
  const side = -110;
  const lines = [
    { value: width, from: inPicture(kind, [0, 0, floor]), to: inPicture(kind, [width, 0, floor]) },
    ...(tall ? [{ value: height, from: inPicture(kind, [side, 0, depth]), to: inPicture(kind, [side, height, depth]) }] : []),
  ];
  // Lies on the picture exactly as `object-fit: cover` puts it there.
  const wide = `max(100cqw, 100cqh * ${PICTURE.width} / ${PICTURE.height})`;
  const high = `max(100cqh, 100cqw * ${PICTURE.height} / ${PICTURE.width})`;
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${PICTURE.width} ${PICTURE.height}`}
      className="absolute"
      style={{ width: wide, height: high, left: `calc((100cqw - ${wide}) * ${at[0]})`, top: `calc((100cqh - ${high}) * ${at[1]})` }}
    >
      {lines.map(({ value, from, to }) => {
        const length = Math.hypot(to.x - from.x, to.y - from.y);
        const n = { x: (-(to.y - from.y) / length) * 20, y: ((to.x - from.x) / length) * 20 };
        const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
        // The line stops before the number: seen between the digits it reads as a dash.
        const [cos, sin] = [(to.x - from.x) / length, (to.y - from.y) / length];
        const open = Math.abs(cos) * (half ? 130 : 95) + Math.abs(sin) * 50;
        const gap = { x: cos * open, y: sin * open };
        return (
          <g key={`${value}${from.x}`}>
            <path
              d={`M${from.x} ${from.y}L${mid.x - gap.x} ${mid.y - gap.y}M${mid.x + gap.x} ${mid.y + gap.y}L${to.x} ${to.y}M${from.x - n.x} ${from.y - n.y}l${2 * n.x} ${2 * n.y}M${to.x - n.x} ${to.y - n.y}l${2 * n.x} ${2 * n.y}`}
              fill="none"
              stroke="var(--color-measure)"
              strokeWidth="1.75"
              vectorEffect="non-scaling-stroke"
            />
            <text
              x={mid.x}
              y={mid.y}
              dy="0.35em"
              textAnchor="middle"
              // In the units of the picture: on the half-width tiles of a phone it is drawn smaller, so the number grows.
              className={cx("display text-[84px] tabular-nums", half && "max-lg:text-[120px]")}
              fill="var(--color-measure)"
              stroke="var(--color-paper)"
              strokeWidth="26"
              strokeLinejoin="round"
              paintOrder="stroke"
            >
              {formatNumber(value)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** What to build: the first step of the constructor. Every kind is seen at once, and the furniture that was pressed is the one that opens. */
export function StartPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="page-x pb-20 pt-3 lg:pb-28">
        <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-2 pb-4.5">
          <h1 className="text-title">{text.start.title}</h1>
          <p className="max-w-[46ch] text-lg text-graphite-soft">{text.start.text}</p>
        </div>
        <ul className="grid grid-cols-2 gap-x-3 gap-y-6 lg:grid-cols-[repeat(24,minmax(0,1fr))] lg:gap-x-5 lg:gap-y-5.5">
          {TILES.filter(({ kind }) => readyKinds.includes(kind)).map(({ kind, place, shape, at, sizes }, i) => {
            const slug = KIND_SLUGS[kind];
            const { min, max } = kind === "wardrobe" ? LIMITS.width : KIND_LIMITS[kind].width;
            const sample = picturedSample(kind);
            const pictured = picturedPrice(kind);
            return (
              <li key={kind} className={place}>
                <Link href={`/konstruktor/${slug}${sample ? `?rasm=${sample.slug}` : ""}`} className="group block">
                  <span
                    className={cx(
                      "relative block overflow-hidden rounded-md [container-type:size] lg:aspect-auto",
                      shape,
                      i < 3 ? "lg:h-[clamp(16rem,32svh,24rem)]" : "lg:h-[clamp(12.5rem,25svh,19rem)]",
                    )}
                    style={{ "--at": `${at[0] * 100}% ${at[1] * 100}%` } as CSSProperties}
                  >
                    {/* On so small a picture the plate would cover the furniture: the same words stand under it, beside the price. */}
                    <RenderImage
                      id={`tur-${slug}`}
                      alt=""
                      sizes={sizes}
                      priority={i < 3}
                      cover
                      className="h-full w-full [&_figcaption]:sr-only [&_img]:object-(--at)"
                    />
                    <Measures kind={kind} at={at} tall={i === 0} half={!place.startsWith("col-span-2")} />
                  </span>
                  <span className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="display block text-[1.75rem] leading-tight decoration-2 underline-offset-4 group-hover:underline">{text.kinds[kind]}</span>
                    <span className="text-sm text-graphite-soft">{text.start.range(formatNumber(min), formatNumber(max))}</span>
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-semibold tabular-nums">{t.katalog.from(formatSom(startPrice(kind)))}</span>
                    <SamplePriceTag />
                    {pictured === null ? null : <span className="basis-full text-sm tabular-nums text-graphite-soft">{text.start.pictured(formatSom(pictured))}</span>}
                  </span>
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
