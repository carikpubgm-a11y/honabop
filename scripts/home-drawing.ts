/** Writes the numbered drawing of the home page: npx tsx scripts/home-drawing.ts */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { storyDrawing } from "../src/features/home/story/drawing";

writeFileSync(path.resolve(import.meta.dirname, "../public/hero/chizma.svg"), storyDrawing());
