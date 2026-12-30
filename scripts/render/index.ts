/**
 * Renders every picture of the site from engine designs.
 *
 *   npx tsx scripts/render/index.ts                 everything that is missing or changed
 *   npx tsx scripts/render/index.ts namuna-uy ...   only ids that contain one of the words
 *   --list   what there is and what would be made    --force  make it even if nothing changed
 *   --draft  small and quick, to .cache/draft, the site is not touched
 *
 * Needs Blender as a Python module, once:
 *   uv venv --python 3.13 scripts/render/.cache/venv
 *   VIRTUAL_ENV=scripts/render/.cache/venv uv pip install bpy pillow numpy
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { RenderEntry } from "@/content/renders";
import { allShots } from "./shots";

/** Raise one when the look of its Python side changes on purpose: those pictures are made again. */
const LOOKS = { room: 8, apart: 8, material: 7 };
const lookOf = (id: string) => (id.startsWith("material-") ? LOOKS.material : id.includes("-ajratilgan") ? LOOKS.apart : LOOKS.room);

const root = path.resolve(import.meta.dirname, "../..");
const cache = path.join(import.meta.dirname, ".cache");
const python = process.env.RENDER_PYTHON ?? path.join(cache, "venv/bin/python");
const manifestFile = path.join(import.meta.dirname, "manifest.json");
const listFile = path.join(root, "src/content/renders.json");
const args = process.argv.slice(2);
const flags = new Set(args.filter((arg) => arg.startsWith("--")));
const words = args.filter((arg) => !arg.startsWith("--"));

const readJson = <T>(file: string, empty: T): T => (existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T) : empty);

function run(script: string, ...params: string[]): string {
  const result = spawnSync(python, [path.join(import.meta.dirname, script), ...params], { encoding: "utf8", env: { ...process.env, PYTHONWARNINGS: "ignore" } });
  if (result.status !== 0) throw new Error(`${script} failed\n${result.stdout}\n${result.stderr}`);
  return result.stdout;
}

const draft = flags.has("--draft");
for (const dir of ["scenes", "out", "draft"]) mkdirSync(path.join(cache, dir), { recursive: true });
if (!flags.has("--list")) run("textures.py");

let made = 0;
const shots = allShots();
const ids = new Set(shots.map((shot) => shot.id));
/** A whole id means that one picture, anything else every id it is a part of. */
const wanted = (id: string) => words.length === 0 || words.some((word) => (ids.has(word) ? word === id : id.includes(word)));
for (const shot of shots) {
  if (!wanted(shot.id)) continue;
  let json: string;
  try {
    json = JSON.stringify(shot.scene());
  } catch (error) {
    // One broken order must not stop the other pictures, and must not pass unseen either.
    console.error(`left out: ${error instanceof Error ? error.message : error}`);
    process.exitCode = 1;
    continue;
  }
  const hash = createHash("sha256").update(`${lookOf(shot.id)}\n${json}`).digest("hex").slice(0, 16);
  const done = readJson<Record<string, string>>(manifestFile, {})[shot.id] === hash;
  if (flags.has("--list")) {
    console.log(`${done ? "ready  " : "to make"} ${shot.id}`);
    continue;
  }
  if (done && !flags.has("--force") && !draft) continue;
  const scene = path.join(cache, "scenes", `${shot.id}.json`);
  const png = path.join(cache, draft ? "draft" : "out", `${shot.id}.png`);
  writeFileSync(scene, json);
  const log = run("render.py", scene, png, ...(draft ? ["--scale", "0.35", "--samples", "24"] : []));
  console.log(log.split("\n").find((line) => line.startsWith(shot.id)) ?? shot.id);
  made++;
  if (draft) continue;
  const entry = JSON.parse(run("pictures.py", png, path.join(root, "public/render", shot.id), JSON.stringify(shot.scene().image.widths))) as Omit<RenderEntry, "id">;
  // Other scripts write to the list too: read it again and touch only this picture.
  const list = readJson<RenderEntry[]>(listFile, []).filter((item) => item.id !== shot.id);
  list.push({ id: shot.id, ...entry });
  list.sort((a, b) => (a.id < b.id ? -1 : 1));
  writeFileSync(listFile, `[\n${list.map((item) => `  ${JSON.stringify(item)}`).join(",\n")}\n]\n`);
  const manifest = { ...readJson<Record<string, string>>(manifestFile, {}), [shot.id]: hash };
  writeFileSync(manifestFile, `${JSON.stringify(Object.fromEntries(Object.entries(manifest).sort()), null, 2)}\n`);
}
if (!flags.has("--list")) console.log(`${made} made`);
