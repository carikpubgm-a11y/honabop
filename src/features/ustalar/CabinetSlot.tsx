"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { t } from "@/lib/i18n";

const Cabinet = dynamic(() => import("./Cabinet"), { ssr: false });

/** Keeps the place and loads the cabinet and its 3D only when the visitor comes near. */
export function CabinetSlot() {
  const slot = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setNear(true);
        observer.disconnect();
      },
      { rootMargin: "600px 0px" },
    );
    if (slot.current) observer.observe(slot.current);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={slot} className="mt-10 min-h-[68rem] md:mt-14 lg:min-h-[43rem]">
      {near ? <Cabinet /> : <p className="sr-only">{t.common.loading}</p>}
    </div>
  );
}
