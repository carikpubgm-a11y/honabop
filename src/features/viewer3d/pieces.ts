import { MATERIALS, VARIANTS, isWardrobe, kindOf, type Finish, type FurnitureBuild, type Part, type TierSelection } from "@/lib/contracts";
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

/** Handles, hinges and runners: light metal on painted and veneered fronts, dark on the rest. */
export function handleFinish(build: FurnitureBuild, { tier, variant }: TierSelection): Finish {
  const { front, door } = VARIANTS[tier][variant];
  const seen = isWardrobe(build.spec) ? (door ?? front) : front;
  return MATERIALS[seen].id === "mdf-painted" || MATERIALS[seen].id === "veneer-oak" || kindOf(build.spec) === "kitchen" ? "metal-light" : "metal-dark";
}
