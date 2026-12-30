"use client";
import { useState } from "react";
import { ButtonLink, RenderImage, SamplePriceTag } from "@/components/ui";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";

const text = t.hero.samples;

export interface Room {
  slug: string;
  /** One or two words for the row of names. */
  name: string;
  title: string;
  render: string;
  size: string;
  price: string;
  isSample: boolean;
  href: string;
}

/** One picture across the whole page and a row of names that changes it. */
export function Rooms({ rooms }: { rooms: Room[] }) {
  const [at, setAt] = useState(0);
  /** Rooms once looked at stay, so that going back shows them at once. */
  const [seen, setSeen] = useState<readonly number[]>([0]);
  const room = rooms[at]!;
  const choose = (i: number) => {
    setAt(i);
    setSeen((before) => (before.includes(i) ? before : [...before, i]));
  };
  return (
    <>
      <div className="relative h-[clamp(20rem,96vw,30rem)] overflow-hidden bg-paper-deep md:h-[clamp(26rem,min(90svh,62vw),62rem)]">
        {rooms.map(({ slug, render, title, size }, i) =>
          seen.includes(i) ? (
            <RenderImage
              key={slug}
              id={render}
              alt={i === at ? text.alt(title, size) : ""}
              sizes="max(100vw, 45rem)"
              cover
              className={cx("!absolute inset-0 transition-opacity duration-500 [&_img]:object-[62%_50%]", i === at ? "opacity-100" : "opacity-0")}
            />
          ) : null,
        )}
      </div>
      <div className="page-x grid gap-x-12 gap-y-5 pb-16 pt-5 md:pb-24 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
        <div>
          <fieldset className="noscript:hidden">
            <legend className="sr-only">{text.pick}</legend>
            <div className="-mx-5 flex gap-x-7 overflow-x-auto px-5 [scrollbar-width:none] md:mx-0 md:gap-x-10 md:px-0">
              {rooms.map(({ slug, name }, i) => (
                <label key={slug} className="shrink-0 cursor-pointer">
                  <input type="radio" name="xona" className="peer sr-only" checked={i === at} onChange={() => choose(i)} />
                  <span className="display block border-b-4 border-transparent pb-1.5 pt-2 text-[1.9rem] text-graphite-soft hover:text-graphite peer-checked:border-graphite peer-checked:text-graphite peer-focus-visible:outline-3 peer-focus-visible:-outline-offset-3 peer-focus-visible:outline-measure lg:text-[2.6rem]">
                    {name}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <p aria-live="polite" className="mt-4 text-lg md:text-xl">
            {room.title}. <span className="whitespace-nowrap">{room.size}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 lg:flex-col lg:items-end lg:pt-3">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {room.isSample ? <SamplePriceTag /> : null}
            <span className="display text-[2rem] tabular-nums lg:text-[2.6rem]">{room.price}</span>
          </p>
          <ButtonLink href={room.href} prefetch={false} className="min-h-13 px-7 text-lg max-sm:w-full">
            {t.hero.adapt}
          </ButtonLink>
        </div>
      </div>
    </>
  );
}
