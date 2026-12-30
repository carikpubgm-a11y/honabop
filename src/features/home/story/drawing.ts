import { drawings } from "@/lib/drawing";
import { storyParts } from "./labels";
import { storyBuild, storyDesign, storyPlan } from "./scenes";

/** Letters of fasteners with their leader lines: they need the hardware list, which this page does not show. */
const HARDWARE = /(?:<path [^>]*\/><path [^>]*\/><circle [^>]*r="\.7"[^>]*\/>)?<g class="bubble" data-letter="[^"]*">.*?<\/g>/g;
/** True on A4 only. */
const SCALE = /<text [^>]*>M\s*1:\d+<\/text>/g;

/** The exploded drawing of the story's wardrobe, as a file for the page. */
export const storyDrawing = () =>
  drawings
    .exploded({ build: storyBuild, selection: storyDesign.selection, parts: storyParts, plan: storyPlan })
    .svg.replace(HARDWARE, "")
    .replace(SCALE, "");
