"use client";
import dynamic from "next/dynamic";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { Segmented } from "@/components/ui";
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

interface SampleStageProps {
  spec: FurnitureSpec;
  selection: TierSelection;
  room: RoomStyle;
  title: string;
  className?: string;
  /** The picture. */
  children: ReactNode;
}

export function SampleStage({ spec, selection, room, title, className, children }: SampleStageProps) {
  const [view, setView] = useState<"photo" | "live">("photo");
  const [open, setOpen] = useState(false);
  const stage = useRef<StageHandle | null>(null);
  const props = useMemo(() => ({ spec, selection, room }), [spec, selection, room]);
  const doors = selection.tier !== "economy" || selection.variant !== 3;
  return (
    <div className={cx("relative overflow-hidden", className)}>
      {view === "photo" ? children : <LiveRoom {...props} open={open} label={text.liveLabel(title)} stage={stage} />}
      <div className="absolute left-4 top-4 flex flex-wrap gap-2 md:left-6 md:top-6">
        <Segmented
          label={text.view}
          hideLabel
          options={[
            { value: "photo", label: text.photo },
            { value: "live", label: text.live },
          ]}
          value={view}
          onChange={setView}
        />
      </div>
      {view === "live" ? (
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
  );
}

const Turn = ({ name, path, onClick }: { name: string; path: string; onClick: () => void }) => (
  <button type="button" aria-label={name} title={name} onClick={onClick} className="flex size-11 items-center justify-center rounded-md bg-paper hover:bg-white">
    <svg viewBox="0 0 18 18" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d={path} />
    </svg>
  </button>
);
