"use client";
import dynamic from "next/dynamic";
import { useState, type ReactNode } from "react";
import { Button, RenderImage, Slider } from "@/components/ui";
import type { FurnitureSpec, TierSelection } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";

const text = t.katalog.sample;
const LiveApart = dynamic(() => import("./LiveApart").then((m) => m.LiveApart), {
  ssr: false,
  loading: () => <p className="ember-stage grid h-full place-content-center">{t.common.loading}</p>,
});

interface ApartPictureProps {
  /** Render of the furniture taken apart. */
  id: string;
  rendered: boolean;
  /** SVG of the exact drawing with its numbers. Stands in for the render where there is none yet. */
  drawing: string;
  spec: FurnitureSpec;
  selection: TierSelection;
  alt: string;
  children: ReactNode;
}

/** The exploded picture; on request the real pieces, moved by hand. */
export function ApartPicture({ id, rendered, drawing, spec, selection, alt, children }: ApartPictureProps) {
  const [live, setLive] = useState(false);
  const [large, setLarge] = useState(false);
  const [numbered, setNumbered] = useState(false);
  const [share, setShare] = useState(100);
  return (
    <div className="ember-stage relative overflow-hidden [--glow-y:135%]">
      <div className="page-x relative z-10 flex flex-wrap items-end justify-between gap-x-10 gap-y-5 pt-10 md:pt-14">
        <div>{children}</div>
        <div className="flex flex-wrap gap-2.5 md:gap-3">
          {rendered && !live ? (
            <Button
              tone="ghost"
              className="max-md:px-3"
              onClick={() => {
                setNumbered(!numbered);
                setLarge(!numbered);
              }}
            >
              {numbered ? text.backToPicture : text.withNumbers}
            </Button>
          ) : null}
          <Button tone={live ? "ghost" : "light"} className="max-md:px-3" onClick={() => setLive(!live)}>
            {live ? text.backToPicture : text.tryApart}
          </Button>
        </div>
      </div>
      {live ? (
        <>
          <div className="h-[70svh] min-h-[26rem]">
            <LiveApart spec={spec} selection={selection} t={share / 100} />
          </div>
          <Slider
            tone="ember"
            className="page-x pb-8 pt-2"
            label={t.explode.slider}
            from={t.explode.assembled}
            to={t.explode.apart}
            valueText={t.explode.percent(share)}
            value={share}
            onChange={setShare}
          />
        </>
      ) : !rendered || numbered ? (
        <figure className="page-x relative pb-10 pt-6">
          {/* A phone shows the whole picture first; its numbers come with the large one, which is moved by the finger. */}
          <div
            // Opened large on a phone it starts from its middle, where the body stands.
            ref={(box) => {
              if (box && large) box.scrollLeft = (box.scrollWidth - box.clientWidth) / 2;
            }}
            role="img"
            aria-label={alt}
            tabIndex={large ? 0 : undefined}
            className={cx(
              "mx-auto max-w-[60rem] md:[&_svg]:max-h-[80svh] md:[&_svg]:w-full [&_svg]:h-auto max-md:[&_.to-letter]:hidden max-md:[&_[data-letter]]:hidden",
              large ? "max-md:-mx-5 max-md:overflow-x-auto max-md:px-5 max-md:[mask-image:linear-gradient(90deg,transparent,#000_9%,#000_88%,transparent)] max-md:[&_svg]:w-[40rem] max-md:[&_svg]:max-w-none" : "max-md:-mx-3 max-md:[&_.bubble]:hidden max-md:[&_.to-no]:hidden",
            )}
            dangerouslySetInnerHTML={{ __html: drawing }}
          />
          {large ? <p className="mt-3 text-paper/85 md:hidden">{text.slide}</p> : null}
          {rendered ? null : (
            <button type="button" onClick={() => setLarge(!large)} className="mt-3 min-h-11 font-semibold underline decoration-paper/50 decoration-2 underline-offset-4 focus-visible:outline-paper md:hidden">
              {large ? text.whole : text.numbered}
            </button>
          )}
          <figcaption className="absolute bottom-3 right-5 max-md:bottom-12 rounded-sm bg-graphite-deep/70 px-2 py-0.5 text-sm text-paper">{t.katalog.drawing}</figcaption>
        </figure>
      ) : (
        <RenderImage id={id} alt={alt} sizes="(min-width: 768px) 100vw, 130vw" className="md:-mt-12 max-md:[&_img]:scale-112 [&_img]:[mask-image:linear-gradient(transparent,#000_16%)]" />
      )}
    </div>
  );
}
