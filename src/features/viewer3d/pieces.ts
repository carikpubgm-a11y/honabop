import type { Finish, FurnitureBuild, Part, TierSelection } from "@/lib/contracts";
import { numberParts } from "@/lib/engine";

/** One movable board of the 3D scene. */
export interface Piece {
  part: Part;
  /** The same number as in every table and drawing. */
  no: number;
  finish: Finish;
}

/** Engine parts with the finish and number they have in this variant. Nothing is invented here. */
export function piecesOf(build: FurnitureBuild, selection: TierSelection): Piece[] {
  const byId = new Map(numberParts(build, selection).flatMap((row) => row.partIds.map((id) => [id, row] as const)));
  return build.parts.flatMap((part) => {
    const row = byId.get(part.id);
    return row ? [{ part, no: row.no, finish: row.material ?? "metal-light" }] : [];
  });
}

/** A handle goes by the front it sits on, the same as in the rendered pictures (`src/lib/scene`). */
export const handleFinish = (front: Finish | undefined): Finish =>
  front === "mdf-painted" || front === "veneer-oak" || front === "glass-alu" || front === "mdf-film-matte" ? "metal-light" : "metal-dark";
