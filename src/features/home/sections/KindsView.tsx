"use client";
import Link from "next/link";
import { useState, type ReactNode } from "react";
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
  return (
    <>
      {/* A phone has no pointer to hover with: the pictures themselves are turned like pages. */}
      <div className="py-14 lg:hidden">
        <div className="px-5">{children}</div>
        <ul className="mt-7 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 [scrollbar-width:none]">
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
                <span className="absolute inset-x-0 top-0 bg-linear-to-b from-graphite-deep/75 to-transparent px-4 pb-16 pt-4">
                  <span className="display block text-[2.6rem]">{item.name}</span>
                  <span className="mt-1 block tabular-nums">{item.size}</span>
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
                    i === at ? "pl-5 text-paper" : "text-paper/65",
                  )}
                >
                  <span className="display text-[clamp(2.25rem,3.3vw,3.25rem)]">{item.name}</span>
                  <span className={cx("shrink-0 tabular-nums transition-opacity", i === at ? "opacity-100" : "opacity-0")}>{item.size}</span>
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
