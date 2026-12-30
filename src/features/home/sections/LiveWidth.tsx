"use client";
import dynamic from "next/dynamic";
import { useRef } from "react";
import { t } from "@/lib/i18n";
import { useNear } from "./near";

const Live = dynamic(() => import("../live/Live"), { ssr: false });

/** Reserves the place; the pictures and the engine come only when the visitor is near. */
export function LiveWidth() {
  const slot = useRef<HTMLElement>(null);
  const near = useNear(slot);
  const heading = (
    <h2 id="jonli" className="text-title">
      {t.hero.sample.title}
    </h2>
  );
  return (
    <section ref={slot} aria-labelledby="jonli" className="noscript:hidden">
      <div className="min-h-[66rem] bg-paper-deep lg:min-h-[max(42rem,calc(100svh-3.75rem))]">{near ? <Live heading={heading} /> : <div className="px-5 pt-[calc(40svh+1.75rem)] md:px-8">{heading}</div>}</div>
    </section>
  );
}
