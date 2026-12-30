/**
 * Renders the frames of the home page story into public/hero.
 *
 *   npx tsx scripts/home-frames.ts                all frames that are missing or changed
 *   npx tsx scripts/home-frames.ts --draft wide-apart-39 tall-home-0
 *
 * Uses Blender and the scene builder of scripts/render, see there for the setup.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { liveFrames } from "../src/features/home/live/scene";
import { allFrames } from "../src/features/home/story/frames";

const root = path.resolve(import.meta.dirname, "..");
const tools = path.join(root, "scripts/render");
const cache = path.join(tools, ".cache/home");
const python = process.env.RENDER_PYTHON ?? path.join(tools, ".cache/venv/bin/python");
const args = process.argv.slice(2);
const draft = args.includes("--draft");
const words = args.filter((arg) => !arg.startsWith("--"));

function run(script: string, ...params: string[]) {
  const result = spawnSync(python, [path.resolve(tools, script), ...params], { encoding: "utf8", env: { ...process.env, PYTHONWARNINGS: "ignore" } });
  if (result.status !== 0) throw new Error(`${script} failed\n${result.stdout}\n${result.stderr}`);
  return result.stdout;
}

/** A frame is made again when its scene changes, one of the warm stage also when its lamp does. */
const look = readFileSync(path.join(root, "scripts/home-render.py"), "utf8");

mkdirSync(path.join(cache, "draft"), { recursive: true });
run("textures.py");
// The pictures that also stand alone come first.
const first = /home-(0|4|place)$|apart-(0|24|47)$/;
const frames = [...allFrames().sort((a, b) => Number(first.test(b.id)) - Number(first.test(a.id))), ...liveFrames()];
for (const { id, scene } of frames) {
  if (words.length > 0 && !words.includes(id) && !words.some((word) => word.endsWith("*") && id.startsWith(word.slice(0, -1)))) continue;
  const json = JSON.stringify(scene());
  const hash = createHash("sha256").update(json).update(id.includes("apart") ? look : "").digest("hex");
  const png = path.join(cache, draft ? "draft" : ".", `${id}.png`);
  const mark = `${png}.hash`;
  if (existsSync(png) && existsSync(mark) && readFileSync(mark, "utf8") === hash) continue;
  const file = path.join(cache, `${id}.json`);
  writeFileSync(file, json);
  const log = run(id.endsWith("place") ? "../home-place.py" : "../home-render.py", file, png, ...(draft ? ["--scale", "0.4", "--samples", "20"] : []));
  writeFileSync(mark, hash);
  console.log(log.split("\n").find((line) => line.startsWith(id)) ?? id);
}
