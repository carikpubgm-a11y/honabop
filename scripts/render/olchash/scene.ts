/** Writes the niche of /olchash for olchash.py: npx tsx scripts/render/olchash/scene.ts scene.json */
import { writeFileSync } from "node:fs";
import { renderScene } from "../../../src/features/pages/olchash/room";

writeFileSync(process.argv[2] ?? "scene.json", JSON.stringify(renderScene(), null, 1));
