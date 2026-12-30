import {
  MATERIALS,
  VARIANTS,
  type BuildResult,
  type CutItem,
  type MaterialId,
  type TierSelection,
  type WardrobeSpec,
} from "@/lib/contracts";
import { bandingByRole, buildWardrobe } from "./build";

export function specForSelection(spec: WardrobeSpec, selection: TierSelection): WardrobeSpec {
  return { ...spec, doors: spec.doors && VARIANTS[selection.tier][selection.variant].door !== null };
}

/** null: this variant does not have the part at all. */
export function materialOf(role: CutItem["role"], selection: TierSelection): MaterialId | null {
  return role === "back" ? "hdf" : VARIANTS[selection.tier][selection.variant][role];
}

/** The build as it is made in this variant: an open one has no doors and a deeper body. */
export function buildForSelection(build: BuildResult, selection: TierSelection): BuildResult {
  const spec = build.ok ? specForSelection(build.spec, selection) : build.spec;
  return spec.doors === build.spec.doors ? build : buildWardrobe(spec);
}

export function materialCutList(
  build: BuildResult,
  selection: TierSelection,
): { cutList: CutItem[]; edgeMm: BuildResult["edgeMm"] } {
  const cutList = buildForSelection(build, selection).cutList.map((item) => {
    const material = materialOf(item.role, selection);
    if (material === null || MATERIALS[material].unit === "sheet") return item;
    return { ...item, cutA: item.a, cutB: item.b, edges: { a1: 0, a2: 0, b1: 0, b2: 0 } };
  });
  return { cutList, edgeMm: bandingByRole(cutList) };
}
