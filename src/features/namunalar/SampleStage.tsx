"use client";
import dynamic from "next/dynamic";
import { useId, useMemo, useRef, useState, type ReactNode } from "react";
import type { FurnitureSpec, RoomStyle, TierSelection } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";
import type { StageHandle } from "@/features/viewer3d/room-stage";

const text = t.katalog.sample;
/** Three.js and the engine come only when somebody asks to turn the furniture. */
const LiveRoom = dynamic(() => import("./LiveRoom").then((m) => m.LiveRoom), {
  ssr: false,
  loading: () => <p className="grid h-full place-content-center bg-paper-deep">{t.common.loading}</p>,
});

export interface StageView {
  key: string;
  label: string;
  /** Fills the stage. */
  picture: ReactNode;
  /** The same in small. */
  thumb: ReactNode;
}
interface SampleStageProps {
  spec: FurnitureSpec;
  selection: TierSelection;
  room: RoomStyle;
  title: string;
  className?: string;
  /** Pictures made on the server. The first one opens. */
  views: StageView[];
}

const LIVE = "live";

/** One big picture and the row of small ones under it, the last of which can be turned. */
export function SampleStage({ spec, selection, room, title, className, views }: SampleStageProps) {
  const [view, setView] = useState(views[0]!.key);
  const [open, setOpen] = useState(false);
  const stage = useRef<StageHandle | null>(null);
  const props = useMemo(() => ({ spec, selection, room }), [spec, selection, room]);
  const doors = selection.tier !== "economy" || selection.variant !== 3;
  const turn = <span className="display grid h-full place-content-center text-[1.6rem]">3D</span>;
  return (
    <div className={cx("flex flex-col", className)}>
      <div className="relative aspect-[5/4] overflow-hidden lg:aspect-auto lg:min-h-0 lg:flex-1">
        {view === LIVE ? <LiveRoom {...props} open={open} label={text.liveLabel(title)} stage={stage} /> : views.find(({ key }) => key === view)?.picture}
        {view === LIVE ? (
          <div className="absolute bottom-4 left-4 flex gap-1.5 md:bottom-6 md:left-6">
            <Turn name={text.turnLeft} path="M11 4 6 9l5 5" onClick={() => stage.current?.turn(-0.25, 0)} />
            <Turn name={text.turnRight} path="M7 4l5 5-5 5" onClick={() => stage.current?.turn(0.25, 0)} />
            {doors ? (
              <button type="button" onClick={() => setOpen(!open)} className="min-h-11 rounded-md bg-paper px-4 font-semibold hover:bg-white">
                {open ? text.closeDoors : text.openDoors}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      <fieldset className="flex gap-2 px-5 pt-3 md:gap-3 md:px-6 lg:pb-3">
        <legend className="sr-only">{text.view}</legend>
        {[...views, { key: LIVE, label: text.live, thumb: turn }].map(({ key, label, thumb }) => (
          <Thumb key={key} label={label} checked={view === key} onChange={() => setView(key)}>
            {thumb}
          </Thumb>
        ))}
      </fieldset>
    </div>
  );
}

function Thumb({ label, checked, onChange, children }: { label: string; checked: boolean; onChange: () => void; children: ReactNode }) {
  const name = useId();
  return (
    <label htmlFor={name} className="group flex max-w-24 flex-1 cursor-pointer flex-col gap-1 rounded-sm has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-measure">
      <input id={name} type="radio" name="koʻrinish" checked={checked} onChange={onChange} className="sr-only" />
      <span aria-hidden className={cx("relative block h-14 overflow-hidden rounded-sm bg-paper-deep after:absolute after:inset-0 after:z-10 after:rounded-sm after:border-3 md:h-16 [&_figcaption]:hidden", checked ? "after:border-graphite" : "after:border-transparent group-hover:after:border-line")}>
        {children}
      </span>
      <span className={cx("text-center text-sm", checked ? "font-semibold" : "text-graphite-soft")}>{label}</span>
    </label>
  );
}

const Turn = ({ name, path, onClick }: { name: string; path: string; onClick: () => void }) => (
  <button type="button" aria-label={name} title={name} onClick={onClick} className="flex size-11 items-center justify-center rounded-md bg-paper hover:bg-white">
    <svg viewBox="0 0 18 18" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d={path} />
    </svg>
  </button>
);
