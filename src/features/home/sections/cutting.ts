import { materialCutList, planCutting } from "@/lib/engine";
import { storyBuild, storyDesign } from "../story/scenes";

/** The cutting plan of the story's wardrobe: per board material, the sheet with the most pieces. */
export function fullestSheets() {
  const { cutList } = materialCutList(storyBuild, storyDesign.selection);
  return planCutting([{ cutList, selection: storyDesign.selection, spec: storyBuild.spec }]).map(({ material, nest: { sheet, sheets } }) => {
    const at = sheets.reduce((best, { placements }, i) => (placements.length > sheets[best]!.placements.length ? i : best), 0);
    return { material, sheet, placements: sheets[at]!.placements, no: at + 1, count: sheets.length };
  });
}
