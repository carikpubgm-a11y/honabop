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
  const heading = (
    <h2 id="jonli" className="text-title">
      {t.hero.sample.title}
    </h2>
  );
  return (
    <section ref={slot} aria-labelledby="jonli" className="noscript:hidden">
      <div className="min-h-[60rem] bg-paper-deep lg:min-h-[56rem]">{near ? <Live heading={heading} /> : <div className="page-x pt-[70svh]">{heading}</div>}</div>
    </section>
  );
}
