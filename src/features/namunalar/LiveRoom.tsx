"use client";
import { useMemo, type RefObject } from "react";
import type { FurnitureSpec, RoomStyle, TierSelection } from "@/lib/contracts";
import { buildFurniture, specForSelection } from "@/lib/engine";
import { t } from "@/lib/i18n";
import { RoomStage, type StageHandle } from "@/features/viewer3d/room-stage";

interface LiveRoomProps {
  spec: FurnitureSpec;
  selection: TierSelection;
  room: RoomStyle;
  open: boolean;
  label: string;
  stage: RefObject<StageHandle | null>;
}

/** The sample in the shared 3D room, built here from the same spec as on the server. */
export function LiveRoom({ spec, selection, room, open, label, stage }: LiveRoomProps) {
  const build = useMemo(() => buildFurniture(specForSelection(spec, selection)), [spec, selection]);
  return (
    <RoomStage build={build} selection={selection} style={room} doors={open ? "open" : "closed"} handleRef={stage} label={label} className="h-full w-full">
      <span className="absolute bottom-2 right-2 rounded-sm bg-graphite-deep/70 px-2 py-0.5 text-sm text-paper">{t.common.render}</span>
    </RoomStage>
  );
}
