import type { FurnitureBuild } from "@/lib/contracts";

/** The two rows of a kitchen: cabinets on the floor and cabinets on the wall. */
export type KitchenRow = "lower" | "upper";

/** Row of every part and fastener, or null when the furniture does not hang on the wall as well. */
export function rowsOf(build: FurnitureBuild): Map<string, KitchenRow> | null {
  const rows = new Map<string, KitchenRow>(build.parts.map(({ id, unit }) => [id, unit?.startsWith("upper-") ? "upper" : "lower"]));
  if (new Set(rows.values()).size < 2) return null;
  // A hinge screw holds a hinge, and the hinge holds a door: twice is far enough.
  const places = build.hardwareItems.flatMap((item) => item.places);
  for (let round = 0; round < 3; round++)
    for (const { id, joins } of places) {
      if (rows.has(id)) continue;
      const row = joins.map((a) => (a.kind === "part" || a.kind === "place" ? rows.get(a.id) : undefined)).find(Boolean);
      if (row) rows.set(id, row);
    }
  for (const { id } of places) if (!rows.has(id)) rows.set(id, "lower");
  return rows;
}
