"use client";
import { useMemo, useState } from "react";
import type { FurnitureSpec, TierSelection } from "@/lib/contracts";
import { buildFurniture, specForSelection } from "@/lib/engine";
import { ExplodeStage } from "@/features/explode/ExplodeStage";

export function LiveApart({ spec, selection, t }: { spec: FurnitureSpec; selection: TierSelection; t: number }) {
  const build = useMemo(() => buildFurniture(specForSelection(spec, selection)), [spec, selection]);
  const [no, setNo] = useState<number | null>(null);
  return <ExplodeStage build={build} selection={selection} t={t} selected={no} onSelect={setNo} className="h-full" />;
}
