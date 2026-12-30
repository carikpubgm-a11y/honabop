"use client";
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { RenderImage } from "@/components/ui";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";
import type { KindItem } from "./pictures";

const text = t.hero.kinds;

export function KindsView({ items, children }: { items: KindItem[]; children: ReactNode }) {
  const [at, setAt] = useState(0);
  // Only pictures that were asked for are loaded, and they stay for the way back.
  const [seen, setSeen] = useState<readonly number[]>([0]);
  const show = (i: number) => {
    setAt(i);
    setSeen((old) => (old.includes(i) ? old : [...old, i]));
  };
  const pages = useRef<HTMLUListElement>(null);
  const [page, setPage] = useState(0);
  const middles = () => [...(pages.current?.children ?? [])].map((card) => (card as HTMLElement).offsetLeft + (card as HTMLElement).offsetWidth / 2);
  const turnTo = (i: number) => {
    const list = pages.current;
    if (list) list.scrollTo({ left: middles()[i]! - list.clientWidth / 2, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  const follow = () => {
    const list = pages.current;
    if (!list) return;
    const [start, end] = [list.scrollLeft, list.scrollWidth - list.clientWidth];
    const here = start + list.clientWidth / 2;
    const far = middles().map((x) => Math.abs(x - here));
    setPage(start < 8 ? 0 : start > end - 8 ? items.length - 1 : far.indexOf(Math.min(...far)));
  };
  return (
    <>
      {/* A phone has no pointer to hover with: the pictures themselves are turned like pages. */}
      <div className="py-14 lg:hidden">
        <div className="px-5">{children}</div>
        {/* All kinds at once; a tap brings the picture of one. */}
        <ul aria-label={text.all} className="mt-3 flex flex-wrap gap-x-5 px-5">
          {items.map((item, i) => (
            <li key={item.kind}>
              <button
                type="button"
                aria-pressed={i === page}
                onClick={() => turnTo(i)}
                className={cx("min-h-11 text-lg underline-offset-6 focus-visible:outline-paper", i === page ? "font-semibold underline decoration-2" : "text-paper/80")}
              >
                {item.name}
              </button>
            </li>
          ))}
        </ul>
        <ul ref={pages} onScroll={follow} className="relative mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 [scrollbar-width:none]">
          {items.map((item) => (
            <li key={item.kind} className="relative aspect-[9/14] w-[78vw] max-w-[24rem] shrink-0 snap-center overflow-hidden rounded-md">
              <Link href={item.href} prefetch={false} className="block size-full focus-visible:outline-paper">
                <RenderImage
                  id={item.phoneRender ?? item.render}
                  alt={text.alt(item.name, item.size)}
                  sizes="(max-width: 500px) 78vw, 24rem"
                  cover
                  className="!absolute inset-0"
                />
                <span className="absolute inset-x-0 top-0 bg-linear-to-b from-graphite-deep/90 via-graphite-deep/65 to-transparent px-4 pb-20 pt-4">
                  <span className="display block text-[2.6rem]">{item.name}</span>
                  <span className="mt-1 block">{item.size}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="relative hidden min-h-[min(100svh,58rem)] lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)]">
        <div className="flex flex-col justify-center py-16 pl-[max(clamp(1.25rem,4vw,4rem),calc((100vw-96rem)/2+4rem))] pr-10">
          {children}
          <ul className="mt-8">
            {items.map((item, i) => (
              <li key={item.kind} className="border-t border-paper/20 last:border-b">
                <Link
                  href={item.href}
                  prefetch={false}
                  onMouseEnter={() => show(i)}
                  onFocus={() => show(i)}
                  className={cx(
                    "group flex min-h-16 items-baseline justify-between gap-6 py-3 transition-[padding,color] duration-300 ease-out-soft focus-visible:outline-paper",
                    i === at ? "pl-5 text-paper" : "text-paper/80",
                  )}
                >
                  <span className="display text-[clamp(2.25rem,3.3vw,3.25rem)]">{item.name}</span>
                  <span className="flex shrink-0 items-center gap-4">
                    <span className={cx("transition-opacity", i === at ? "opacity-100" : "opacity-0")}>{item.size}</span>
                    <svg aria-hidden viewBox="0 0 24 24" className="size-6 transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" strokeWidth={2}>
                      <path d="M4 12h16M13 5l7 7-7 7" />
                    </svg>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="relative overflow-hidden">
          {items.map((item, i) =>
            seen.includes(i) ? (
              <RenderImage
                key={item.kind}
                id={item.render}
                alt={text.alt(item.name, item.size)}
                sizes="60vw"
                cover
                className={cx("!absolute inset-0 transition-opacity duration-500", i === at ? "z-1 opacity-100" : "opacity-0")}
              />
            ) : null,
          )}
        </div>
      </div>
    </>
  );
}
