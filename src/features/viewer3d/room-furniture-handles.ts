import type { FurnitureBuild } from "@/lib/contracts";

export interface Box {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
}

const HANDLE_MM = 192;

/** Bar of each handle in the axes of the furniture. The engine's own places win over the usual ones. */
export function handleBars(build: FurnitureBuild): { partId: string; box: Box }[] {
  const items = build.hardwareItems.filter((item) => item.type === "handle");
  if (items.length > 0)
    return items.flatMap((item) =>
      item.places.flatMap(({ joins, box }) => {
        const part = joins.find((anchor) => anchor.kind === "part");
        return part && part.kind === "part" ? [{ partId: part.id, box }] : [];
      }),
    );
  return build.parts.flatMap((part) => {
    const front = part.z + part.d;
    if (part.name === "drawer-front") {
      const w = Math.min(HANDLE_MM, Math.round(part.w * 0.5));
      return [{ partId: part.id, box: { x: part.x + (part.w - w) / 2, y: part.y + part.h - 48, z: front, w, h: 12, d: 28 } }];
    }
    if (part.name === "door") {
      const h = Math.min(HANDLE_MM, Math.round(part.h * 0.5));
      const y = Math.min(part.y + part.h - h - 60, Math.max(part.y + part.h * 0.42, 860));
      const x = part.hinge === "right" ? part.x + 34 : part.x + part.w - 46;
      return [{ partId: part.id, box: { x, y, z: front, w: 12, h, d: 28 } }];
    }
    return [];
  });
}
