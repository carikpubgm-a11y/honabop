import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { findRender } from "@/content/renders";
import { LIMITS } from "@/lib/contracts";
import { t } from "@/lib/i18n";
import { kindItems } from "./sections/pictures";
import { cameraAt, FRAME } from "./story/camera";
import { storyDrawing } from "./story/drawing";
import { APART_FRAMES, DOOR_FRAMES, frameOrder, framePath, STILLS, tallId } from "./story/files";
import { allFrames } from "./story/frames";
import { liveFrames } from "./live/scene";
import { MAX, pictureOf, SIZE, sizeLine, STEP, WIDTHS } from "./live/view";
import { boards } from "./sections/boards";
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
      for (const scene of [homeScene("a", shape, 0), apartScene("b", shape, 0), apartScene("c", shape, 24 / 47), apartScene("d", shape, 1), homeScene("e", shape, 1)]) {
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
    expect(sorted(wanted)).toEqual(sorted(allFrames().filter(({ id }) => !id.endsWith("place")).map(({ id }) => `/hero/${id.replace("-", "/")}.webp`)));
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
      expect(rows).toEqual(storyParts.filter((part) => part.name === label.name));
      for (const row of rows) {
        expect(row.a).toBe(label.a);
        expect(label.b).toContain(row.b);
      }
      const ids = rows.flatMap(({ partIds }) => partIds);
      expect(label.qty).toBe(rows.reduce((sum, row) => sum + row.qty, 0));
      // The end of the line and the pixels around it all lie on that piece.
      const [dx, dz] = [camera.to[0] - camera.at[0], camera.to[2] - camera.at[2]];
      const flat = Math.hypot(dx, dz);
      const [fx, fz] = [dx / flat, dz / flat];
      const wide = 36 / camera.lens;
      const shift = (camera.to[1] - camera.at[1]) / flat;
      for (const [ox, oy] of [[0, 0], [-0.005, 0], [0.005, 0], [0, -0.002], [0, 0.002]] as const) {
        const right = (label.target.x + ox - 0.5) * wide;
        const up = ((0.5 - label.target.y - oy) * wide) / aspect + shift;
        const far = 50_000;
        const point = [camera.at[0] + (fx - fz * right) * far, camera.at[1] + up * far, camera.at[2] + (fz + fx * right) * far] as const;
        expect(ids, `${label.name} ${ox} ${oy}`).toContain(firstHit(solids, camera.at, point));
      }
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

describe("the wardrobe to try", () => {
  it("has a picture of every width with every surface", () => {
    expect(MAX).toBe(LIMITS.width.max - (LIMITS.width.max % STEP));
    const pictures = WIDTHS.flatMap((width) => boards.map(({ id }) => pictureOf(id, width)));
    expect(pictures.filter((name) => !existsSync(file(name)))).toEqual([]);
    expect(liveFrames().map(({ id }) => `/hero/eni/${id.replace("eni-", "")}.webp`).toSorted()).toEqual(pictures.toSorted());
  });
  it("is whole in the picture with the line of its width, also where a phone or a narrow window cuts it", () => {
    for (const width of WIDTHS) {
      const { from, to, feet } = sizeLine(width);
      for (const { x, y } of [from, to, ...feet]) {
        expect(x / SIZE.width).toBeGreaterThan(0.12);
        expect(x / SIZE.width).toBeLessThan(0.88);
        expect(y / SIZE.height).toBeGreaterThan(0.1);
      }
      expect(from.x).toBeLessThan(to.x);
    }
  });
});

describe("home page", () => {
  it("has the drawing the engine makes today", () => {
    expect(readFileSync(file("hero/chizma.svg"), "utf8"), "run npx tsx scripts/home-drawing.ts").toBe(storyDrawing());
    expect(new Set([...storyDrawing().matchAll(/class="bubble" data-no="(\d+)"/g)].map((match) => Number(match[1])))).toEqual(new Set(storyParts.map((part) => part.no)));
  });

  it("offers all seven kinds, each with a picture", () => {
    expect(kindItems()).toHaveLength(7);
    expect(kindItems().filter(({ render }) => !findRender(render))).toEqual([]);
    expect(boards.filter(({ id }) => !findRender(`material-${id}`))).toEqual([]);
  });

  it("does not promise what is not sold", () => {
    expect(JSON.stringify(t.hero)).not.toMatch(/divan|rasm yoki/i);
  });
});
