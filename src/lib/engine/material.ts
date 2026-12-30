import {
  MATERIALS,
  VARIANTS,
  isWardrobe,
  kindOf,
  type BuildResult,
  type CutItem,
  type FurnitureBuild,
  type FurnitureSpec,
  type MaterialId,
  type TierSelection,
} from "@/lib/contracts";
import { bandingByRole, rulesOf } from "./panels";
import { buildFurniture } from "./furniture";

/** Only a wardrobe loses its doors in an open variant; other kinds name their open parts themselves. */
export function specForSelection<S extends FurnitureSpec>(spec: S, selection: TierSelection): S {
  if (!isWardrobe(spec)) return spec;
  return { ...spec, doors: spec.doors && VARIANTS[selection.tier][selection.variant].door !== null };
}

/** null: this variant does not have the part at all. */
export function materialOf(role: CutItem["role"], selection: TierSelection, spec?: FurnitureSpec): MaterialId | null {
  const materials = VARIANTS[selection.tier][selection.variant];
  if (role === "back") return "hdf";
  if (role === "worktop") return spec && kindOf(spec) === "desk" ? materials.front : materials.worktop;
  // A chest or a kitchen still needs its doors in the variant without wardrobe doors.
  if (role === "door" && spec && !isWardrobe(spec)) return materials.door ?? materials.front;
  return materials[role];
}

/** The build as it is made in this variant: an open one has no doors and a deeper body. */
export function buildForSelection(build: FurnitureBuild, selection: TierSelection): FurnitureBuild {
  if (!build.ok) return build;
  const spec = specForSelection(build.spec, selection);
  return isWardrobe(spec) && isWardrobe(build.spec) && spec.doors !== build.spec.doors ? buildFurniture(spec, rulesOf(build)) : build;
}

export function materialCutList(
  build: FurnitureBuild,
  selection: TierSelection,
): { cutList: CutItem[]; edgeMm: BuildResult["edgeMm"] } {
  const cutList = buildForSelection(build, selection).cutList.map((item) => {
    const material = materialOf(item.role, selection, build.spec);
    if (material === null || MATERIALS[material].unit === "sheet") return item;
    return { ...item, cutA: item.a, cutB: item.b, edges: { a1: 0, a2: 0, b1: 0, b2: 0 } };
  });
  return { cutList, edgeMm: bandingByRole(cutList) };
}
