"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

const LiveSample = dynamic(() => import("./LiveSample"), { ssr: false });

/** Reserves the place and loads the 3D sample only when the visitor comes near. */
export function SampleSlot() {
  const slot = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const element = slot.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setNear(true);
        observer.disconnect();
      },
      { rootMargin: "500px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={slot} className="mt-10 min-h-[59.25rem] md:mt-14 md:min-h-[36rem]">
      {near ? <LiveSample /> : null}
    </div>
  );
}
