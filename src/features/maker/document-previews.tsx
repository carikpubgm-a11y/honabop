"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Order } from "@/lib/contracts";
import { t } from "@/lib/i18n";
import { documentInfo, documentPieces, generalDrawing, type DocumentGroup } from "./documents-list";
import { orderPath } from "./next-step";
import type { OrderWork } from "./order-work";
import { useCabinet } from "./shell";
import { cx } from "@/lib/cx";

const { names } = t.maker.documents;

/** The first page of every kind of document, drawn when the reader gets near. */
export function DocumentPreviews({ work, order }: { work: OrderWork; order: Order }) {
  const { maker } = useCabinet();
  const box = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<{ key: string; title: string; svg: string; lying?: boolean }[]>([]);
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    let frame = 0;
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        seen.disconnect();
        const list = documentPieces(work, order);
        const first = (group: DocumentGroup, by: (key: string) => boolean = () => true) => list.find((item) => item.group === group && by(item.key));
        const chosen: (() => (typeof pages)[number])[] = [
          () => ({ key: "general", title: names.general, svg: generalDrawing(work, order, documentInfo(order, maker)).svg, lying: true }),
          ...[first("overview"), first("sheets"), first("parts", (key) => key !== "plain")].flatMap((item) =>
            item ? [() => { const { key, group, title, drawing } = item.make()[0]!; return { key, title: group === "sheets" ? names.firstSheet(t.engine.materials[work.plans[0]!.material]) : title, svg: drawing!.svg }; }] : [],
          ),
        ];
        const made: typeof pages = [];
        // One drawing for each frame, so that scrolling stays smooth.
        const next = () => {
          const make = chosen[made.length];
          if (!make) return;
          made.push(make());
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
  }, [work, order, maker]);
  return (
    <div ref={box} className="-mx-4 mt-6 min-h-[24rem] overflow-x-auto bg-paper-deep px-4 py-7 sm:-mx-8 sm:px-8 lg:-mx-10 lg:px-10">
      <div className="flex min-w-max gap-5">
        {pages.map(({ key, title, svg, lying }) => (
          <Link key={key} href={`${orderPath(order.id)}/hujjatlar#${key}`} className={cx("group block", lying ? "w-112" : "w-56")}>
            <span
              aria-hidden
              className="grid h-[19.8rem] w-full place-items-center overflow-hidden bg-white p-3 shadow-[0_6px_20px_rgb(35_38_42/0.14)] [&_svg]:h-auto [&_svg]:max-h-[18rem] [&_svg]:w-full"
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
