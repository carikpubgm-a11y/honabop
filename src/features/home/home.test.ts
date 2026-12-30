import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { findRender } from "@/content/renders";
import { t } from "@/lib/i18n";
import { kindItems } from "./sections/pictures";
import { cameraAt, FRAME, project } from "./story/camera";
import { storyDrawing } from "./story/drawing";
import { APART_FRAMES, DOOR_FRAMES, frameOrder, framePath, STILLS, tallId } from "./story/files";
import { allFrames } from "./story/frames";
import { firstHit, labelsOf, placed, storyParts } from "./story/labels";
import { layersOf } from "./story/player";
import { apartScene, homeScene, storyBuild, storyPlan } from "./story/scenes";
import { REST_POINTS, sceneAt, storyAt } from "./story/timeline";

const SHAPES = ["wide", "tall"] as const;
const file = (name: string) => path.join(process.cwd(), "public", name);
const sorted = (ids: string[]) => ids.toSorted();

describe("story timeline", () => {
  it("shows the same picture at nine points forwards and backwards", () => {
    const at = (p: number) => ({ state: storyAt(p), layers: layersOf(storyAt(p)) });
    const points = [0, 0.1, 0.22, 0.35, 0.48, 0.62, 0.78, 0.9, 1];
    const forward = points.map(at);
    const backward = points.toReversed().map(at).toReversed();
    expect(backward).toEqual(forward);
    // Nine points, nine pictures: nothing stands still by mistake.
    expect(new Set(forward.map(({ layers }) => JSON.stringify(layers))).size).toBe(9);
  });

  it("never shows the words of two scenes, and shows all four", () => {
    const seen = new Set<number>();
    for (let p = 0; p <= 1; p += 0.0025) {
      const visible = storyAt(p).copies.flatMap((opacity, i) => (opacity > 0 ? [i] : []));
      expect(visible.length, `at ${p}`).toBeLessThanOrEqual(1);
      visible.forEach((i) => seen.add(i));
    }
    expect([...seen]).toEqual([0, 1, 2, 3]);
  });

  it("starts and ends in the room and rests with every scene's words in full", () => {
    expect(layersOf(storyAt(0))).toEqual([{ name: "home-0", alpha: 1 }]);
    expect(layersOf(storyAt(1))).toEqual([{ name: `home-${DOOR_FRAMES}`, alpha: 1 }]);
    expect(layersOf(storyAt(0.62))).toEqual([{ name: `apart-${APART_FRAMES - 1}`, alpha: 1 }]);
    REST_POINTS.forEach((point, scene) => {
      expect(sceneAt(point)).toBe(scene);
      expect(storyAt(point).copies[scene]).toBe(1);
    });
  });

  it("never jumps: one step of the scroll moves the boards by two frames at most", () => {
    const step = 0.0025;
    for (let p = step; p <= 1; p += step) expect(Math.abs(storyAt(p).apart - storyAt(p - step).apart) * (APART_FRAMES - 1)).toBeLessThan(2);
  });
});

describe("story pictures", () => {
  it("hold every board and every fastener of the list in each scene", () => {
    const boards = sorted(storyBuild.parts.map((part) => part.id));
    const fasteners = sorted(storyBuild.hardwareItems.flatMap((item) => item.places.map((place) => place.id)));
    expect(storyParts.reduce((sum, row) => sum + row.qty, 0)).toBe(boards.length);
    for (const shape of SHAPES)
      for (const scene of [homeScene("a", shape, 0), apartScene("b", shape, 0), apartScene("c", shape, 16 / 47), apartScene("d", shape, 1), homeScene("e", shape, 1)]) {
        expect(sorted(scene.pieces.map((piece) => piece.id)), `${shape} ${scene.id}`).toEqual(boards);
        expect(sorted(scene.fittings.map((fitting) => fitting.id)), `${shape} ${scene.id}`).toEqual(fasteners);
      }
  });

  it("keep the camera level and at one place where the room turns into the stage", () => {
    for (const shape of SHAPES) {
      const cameras = Array.from({ length: APART_FRAMES }, (_, i) => apartScene("x", shape, i / (APART_FRAMES - 1)).camera);
      expect(cameras.every((camera) => camera.level)).toBe(true);
      const { at, to, lens } = homeScene("x", shape, 0).camera;
      expect(cameras[0]).toMatchObject({ at, to, lens });
    }
  });

  it("exist, are asked for once each and are light enough for a phone", () => {
    const names = frameOrder();
    expect(new Set(names).size).toBe(names.length);
    const wanted = SHAPES.flatMap((shape) => names.map((name) => framePath(shape, name)));
    expect(sorted(wanted)).toEqual(sorted(allFrames().map(({ id }) => `/hero/${id.replace("-", "/")}.webp`)));
    expect(wanted.filter((name) => !existsSync(file(name)))).toEqual([]);
    for (const shape of SHAPES) expect(names.reduce((sum, name) => sum + statSync(file(framePath(shape, name))).size, 0)).toBeLessThan(3_000_000);
    for (const id of STILLS) expect([findRender(id), findRender(tallId(id))].includes(null), id).toBe(false);
  });
});

describe("sizes beside the pieces", () => {
  it.each(SHAPES)("point at a board that is really seen there (%s)", (shape) => {
    const camera = cameraAt(storyBuild, storyPlan, shape, 1);
    const aspect = FRAME[shape].width / FRAME[shape].height;
    const solids = placed(storyBuild, shape);
    for (const label of labelsOf(shape)) {
      const rows = storyParts.filter((part) => label.nos.includes(part.no));
      expect(rows.reduce((sum, row) => sum + row.qty, 0)).toBe(label.qty);
      for (const row of rows) {
        expect(row).toMatchObject({ name: label.name, a: label.a });
        expect(label.b).toContain(row.b);
      }
      const ids = rows.flatMap((row) => row.partIds);
      // Some spot of the board, looked at from the camera, is exactly under the end of the line.
      const spots = solids.filter((solid) => ids.includes(solid.id)).flatMap((solid) =>
        [0.12, 0.3, 0.5, 0.7, 0.88].flatMap((u) =>
          [0.12, 0.3, 0.5, 0.7, 0.88].flatMap((v) =>
            [0, 1, 2].flatMap((axis) =>
              [0, 1].map((end) => {
                const share = [0, 1, 2].map((i) => (i === axis ? end : i === (axis + 1) % 3 ? u : v));
                const point = share.map((k, i) => solid.min[i]! + (solid.max[i]! - solid.min[i]!) * k) as unknown as typeof solid.min;
                return { id: solid.id, point, seen: project(camera, aspect, point) };
              }),
            ),
          ),
        ),
      );
      const hit = spots.filter(({ seen }) => Math.hypot(seen.x - label.target.x, seen.y - label.target.y) < 1e-6);
      expect(hit.some(({ id, point }) => firstHit(solids, camera.at, point) === id), label.name).toBe(true);
    }
  });

  it.each(SHAPES)("do not cover each other (%s)", (shape) => {
    // Largest size of the words on the smallest picture of this shape.
    const [w, h] = shape === "wide" ? [150 / 1365, 50 / 768] : [165 / 360, 46 / 720];
    const labels = labelsOf(shape);
    for (const [i, a] of labels.entries())
      for (const b of labels.slice(i + 1)) expect(Math.abs(a.x - b.x) > w || Math.abs(a.y - b.y) > h, `${a.name} and ${b.name}`).toBe(true);
  });
});

describe("home page", () => {
  it("has the drawing the engine makes today", () => {
    expect(readFileSync(file("hero/chizma.svg"), "utf8"), "run npx tsx scripts/home-drawing.ts").toBe(storyDrawing());
    expect(new Set([...storyDrawing().matchAll(/class="bubble" data-no="(\d+)"/g)].map((match) => Number(match[1])))).toEqual(new Set(storyParts.map((part) => part.no)));
  });

  it("offers all seven kinds, each with a picture", () => {
    expect(kindItems()).toHaveLength(7);
  });

  it("does not promise what is not sold", () => {
    expect(JSON.stringify(t.hero)).not.toMatch(/divan|rasm yoki/i);
  });
});
