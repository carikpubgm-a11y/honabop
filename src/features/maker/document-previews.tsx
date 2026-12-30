"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Order } from "@/lib/contracts";
import { t } from "@/lib/i18n";
import { documentDrawings } from "./documents-list";
import { orderPath } from "./next-step";
import type { OrderWork } from "./order-work";

/** The first page of every kind of document, drawn when the reader gets near. */
export function DocumentPreviews({ work, order }: { work: OrderWork; order: Order }) {
  const box = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<{ key: string; title: string; svg: string }[]>([]);
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    let frame = 0;
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        seen.disconnect();
        const list = documentDrawings(work, order);
        const chosen = [...list.filter(({ group }) => group === "overview"), list.find(({ group }) => group === "parts"), list.find(({ group }) => group === "sheets")].filter((item) => item !== undefined);
        const made: typeof pages = [];
        // One drawing for each frame, so that scrolling stays smooth.
        const next = () => {
          const item = chosen[made.length];
          if (!item) return;
          made.push({ key: item.key, title: item.group === "sheets" ? t.maker.documents.names.firstSheet(t.engine.materials[work.plans[0]!.material]) : item.title, svg: item.draw()[0]!.svg });
          setPages([...made]);
          frame = requestAnimationFrame(next);
        };
        next();
      },
      { rootMargin: "600px" },
    );
    seen.observe(element);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [work, order]);
  return (
    <div ref={box} className="-mx-4 mt-6 min-h-[24rem] overflow-x-auto bg-paper-deep px-4 py-7 sm:-mx-8 sm:px-8 lg:-mx-10 lg:px-10">
      <div className="flex min-w-max gap-5">
        {pages.map(({ key, title, svg }) => (
          <Link key={key} href={`${orderPath(order.id)}/hujjatlar#${key}`} className="group block w-56">
            <span
              aria-hidden
              className="grid h-[19.8rem] w-56 place-items-center overflow-hidden bg-white p-3 shadow-[0_6px_20px_rgb(35_38_42/0.14)] [&_svg]:h-auto [&_svg]:max-h-[18rem] [&_svg]:w-full"
              dangerouslySetInnerHTML={{ __html: svg }}
            />
            <span className="mt-2 block underline-offset-4 group-hover:underline">{title}</span>
          </Link>
        ))}
      </div>
      <p className="sr-only">{t.maker.documents.text}</p>
    </div>
  );
}
