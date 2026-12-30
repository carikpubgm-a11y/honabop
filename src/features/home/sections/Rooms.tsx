"use client";
import { useState, type ReactNode } from "react";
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

/** The names stand beside the picture on a large screen and under it on a phone: the furniture is never cut and never covered. */
export function Rooms({ heading, rooms, all }: { heading: ReactNode; rooms: Room[]; all: ReactNode }) {
  const [at, setAt] = useState(0);
  /** Rooms once looked at stay, so that going back shows them at once. */
  const [seen, setSeen] = useState<readonly number[]>([0]);
  const room = rooms[at]!;
  const choose = (i: number) => {
    setAt(i);
    setSeen((before) => (before.includes(i) ? before : [...before, i]));
  };
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] xl:grid-cols-[minmax(24rem,1fr)_minmax(0,min(69vw,calc(150svh-5.6rem)))] xl:grid-rows-[auto_1fr]">
      <div className="px-5 pb-7 pt-16 md:px-8 md:pt-24 xl:pb-0 xl:pt-10 xl:pl-[clamp(1.25rem,4vw,4rem)]">{heading}</div>
      <div className="relative aspect-[5/4] overflow-hidden bg-paper-deep md:aspect-[3/2] xl:aspect-auto xl:min-h-[calc(min(69vw,150svh-5.6rem)/1.5)] xl:col-start-2 xl:row-span-2 xl:row-start-1">
        {rooms.map(({ slug, render, title, size }, i) =>
          seen.includes(i) ? (
            <RenderImage
              key={slug}
              id={render}
              alt={i === at ? text.alt(title, size) : ""}
              sizes="(max-width: 1279px) 120vw, 69vw"
              cover
              className={cx("!absolute inset-0 transition-opacity duration-500 [&_img]:object-[62%_50%]", i === at ? "opacity-100" : "opacity-0")}
            />
          ) : null,
        )}
      </div>
      <div className="flex flex-col gap-y-5 px-5 pb-10 pt-4 md:px-8 md:pb-16 xl:justify-between xl:gap-y-8 xl:pb-10 xl:pt-6 xl:pl-[clamp(1.25rem,4vw,4rem)]">
        <fieldset className="min-w-0 noscript:hidden">
          <legend className="sr-only">{text.pick}</legend>
          <div className="-mx-5 flex gap-x-7 overflow-x-auto px-5 [scrollbar-width:none] md:-mx-8 md:gap-x-10 md:px-8 xl:mx-0 xl:grid xl:px-0">
            {rooms.map(({ slug, name }, i) => (
              <label key={slug} className="relative shrink-0 cursor-pointer">
                <input type="radio" name="xona" className="peer sr-only" checked={i === at} onChange={() => choose(i)} />
                <span className="display block border-b-4 border-transparent pb-1.5 pt-2 text-[1.9rem] text-graphite-soft hover:text-graphite peer-checked:border-graphite peer-checked:text-graphite peer-focus-visible:outline-3 peer-focus-visible:-outline-offset-3 peer-focus-visible:outline-measure xl:border-b-0 xl:border-l-4 xl:py-2 xl:pl-4 xl:text-[clamp(1.75rem,2.3vw,2.5rem)]">
                  {name}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-y-4">
          <div aria-live="polite">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="display text-[2rem] tabular-nums xl:text-[2.6rem]">{room.price}</span>
              {room.isSample ? <SamplePriceTag /> : null}
            </p>
            <p className="mt-2 text-lg leading-snug">
              {room.title}. <span className="whitespace-nowrap">{room.size}</span>
            </p>
          </div>
          <ButtonLink href={room.href} prefetch={false} className="min-h-13 px-7 text-lg">
            {t.hero.adapt}
          </ButtonLink>
          {all}
        </div>
      </div>
    </div>
  );
}
