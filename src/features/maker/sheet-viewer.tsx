"use client";

import { useSyncExternalStore } from "react";
import { Sheet } from "@/components/ui";
import { MATERIALS, type NestPlacement } from "@/lib/contracts";
import { t } from "@/lib/i18n";
import type { PlanSheet } from "./order-work";
import { pairText } from "./parts";
import { SheetMap, tintOf, type MapPiece } from "./sheet-map";

const text = t.maker.batch;

const upright = {
  subscribe(change: () => void) {
    const query = window.matchMedia("(orientation: portrait)");
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  },
  now: () => window.matchMedia("(orientation: portrait)").matches,
};

interface SheetViewerProps {
  sheets: PlanSheet[];
  /** Position in `sheets`, null when closed. */
  open: number | null;
  onOpen: (index: number | null) => void;
  pieceOf: (piece: NestPlacement) => MapPiece;
}

/** One sheet over the whole screen, for the saw. Turned upright on a phone. */
export function SheetViewer({ sheets, open, onOpen, pieceOf }: SheetViewerProps) {
  const portrait = useSyncExternalStore(upright.subscribe, upright.now, () => false);
  const shown = open === null ? undefined : sheets[open];
  if (!shown) return <Sheet open={false} onClose={() => onOpen(null)} title="" size="full">{null}</Sheet>;
  const name = t.engine.materials[shown.material];
  const counted = new Map<string, { piece: NestPlacement; map: MapPiece; qty: number }>();
  for (const piece of shown.placements) {
    const map = pieceOf(piece);
    const same = counted.get(map.no);
    if (same) same.qty += 1;
    else counted.set(map.no, { piece, map, qty: 1 });
  }
  const step = (by: number, label: string) => (
    <button
      type="button"
      disabled={!sheets[open! + by]}
      onClick={() => onOpen(open! + by)}
      className="min-h-14 rounded-md border border-graphite px-4 font-semibold disabled:border-line disabled:text-graphite-soft"
    >
      {label}
    </button>
  );
  return (
    <Sheet open onClose={() => onOpen(null)} size="full" title={shown.shelf ? `${name}, ${text.shelf.toLowerCase()}` : `${name}, ${shown.index} / ${shown.total}`}>
      <div className="grid gap-6 px-3 pb-24 sm:px-5 landscape:lg:grid-cols-[minmax(0,1fr)_22rem]">
        <SheetMap
          upright={portrait}
          sheet={shown.sheet}
          placements={shown.placements}
          offcuts={shown.offcuts}
          grain={MATERIALS[shown.material].grain}
          pieceOf={pieceOf}
          title={t.maker.plan.sheetLabel(name, shown.index, shown.placements.length)}
          className="landscape:max-h-[calc(100dvh-10rem)]"
        />
        <div>
          <h2 className="text-[1.75rem]">{text.onSheet}</h2>
          <ul className="mt-2 border-b border-line">
            {[...counted.values()].map(({ piece, map, qty }) => (
              <li key={map.no} className="grid min-h-13 grid-cols-[1.25rem_3.5rem_1fr_auto] items-center gap-2.5 border-t border-line text-lg tabular-nums">
                <span aria-hidden className="h-8 border border-graphite" style={{ background: tintOf(map.order) }} />
                <b className="display text-[1.5rem]">{map.no}</b>
                <span>{pairText(piece.a, piece.b)}</span>
                <b className="font-semibold">{t.maker.parts.pieces(qty)}</b>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="fixed inset-x-0 bottom-0 grid grid-cols-2 gap-2 border-t border-line bg-paper p-3">
        {step(-1, text.previous)}
        {step(1, text.next)}
      </div>
    </Sheet>
  );
}
