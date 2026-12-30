"use client";
import dynamic from "next/dynamic";
import { useRef } from "react";
import { t } from "@/lib/i18n";
import { useNear } from "./near";

const Live = dynamic(() => import("./Live"), { ssr: false });

/** Reserves the place; the 3D room and the engine come only when the visitor is near. */
export function LiveWidth() {
  const slot = useRef<HTMLElement>(null);
  const near = useNear(slot);
  return (
    <section ref={slot} aria-labelledby="jonli" className="relative noscript:hidden">
      <div className="pointer-events-none absolute inset-x-0 top-0 z-1">
        <h2 id="jonli" className="page-x max-w-none pt-10 text-title md:pt-14 lg:text-poster">
          {t.hero.sample.title}
        </h2>
      </div>
      <div className="h-[46rem] bg-paper-deep md:h-[max(44rem,min(100svh,62rem))]">{near ? <Live /> : null}</div>
    </section>
  );
}
