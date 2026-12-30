import type { Explode, ExplodeMove, Vec3 } from "@/lib/contracts";
import { hardwareMoves } from "./hardware";
import { boxOf, partMoves } from "./parts";
import { assemblySteps } from "./steps";
import { settle } from "./timing";

/** How the furniture comes apart and goes together. The one plan behind 3D, Blender and paper. */
export const explode: Explode = (build) => {
  const parts = partMoves(build);
  settle(build.parts, parts);
  const hardware = hardwareMoves(build, parts);
  const moves: Record<string, ExplodeMove> = {};
  for (const [id, move] of [...parts, ...hardware]) moves[id] = { id, ...move };

  const solids = [
    ...build.parts.map((p) => ({ id: p.id, ...pick(p) })),
    ...build.hardwareItems.flatMap((item) => item.places.map((place) => ({ id: place.id, ...pick(place.box) }))),
  ];
  const box = boxOf(solids, (i) => moves[solids[i]!.id]!.offset);
  const empty = solids.length === 0;
  const min: Vec3 = empty ? [0, 0, 0] : [box.x0, box.y0, box.z0];
  const max: Vec3 = empty ? [0, 0, 0] : [box.x1, box.y1, box.z1];
  return { moves, steps: empty ? [] : assemblySteps(build), bounds: { min, max } };
};

const pick = ({ x, y, z, w, h, d }: { x: number; y: number; z: number; w: number; h: number; d: number }) => ({ x, y, z, w, h, d });
