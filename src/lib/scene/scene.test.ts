import { describe, expect, it } from "vitest";
import { kindOf, offsetAt } from "@/lib/contracts";
import { samples } from "@/content/samples";
import { explode } from "@/lib/explode";
import { FINISHES, SHAPES, cellsOf, emberScene, madeOf, roomScene, type Box, type Scene } from "./index";

const cases = samples.map((sample) => [sample.slug, sample] as const);
const cut = (a: Box, b: Box) =>
  Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1 && Math.min(a.z + a.d, b.z + b.d) - Math.max(a.z, b.z) > 1;

const roomOf = (sample: (typeof samples)[number], doors: "closed" | "some" | "open" = "open") =>
  roomScene({ id: sample.slug, design: sample, shape: SHAPES.wide, room: sample.room, doors });
const emberOf = (sample: (typeof samples)[number], t = 1) =>
  emberScene({ id: sample.slug, design: sample, shape: SHAPES.wide, plan: explode(madeOf(sample)), t });

function sameAsEngine(scene: Scene, sample: (typeof samples)[number]) {
  const build = madeOf(sample);
  expect(scene.pieces.map(({ id, x, y, z, w, h, d }) => ({ id, x, y, z, w, h, d }))).toEqual(build.parts.map(({ id, x, y, z, w, h, d }) => ({ id, x, y, z, w, h, d })));
  const counts = new Map<string, number>();
  for (const item of scene.fittings) counts.set(`${item.type}/${item.size}`, (counts.get(`${item.type}/${item.size}`) ?? 0) + 1);
  expect(Object.fromEntries(counts)).toEqual(Object.fromEntries(build.hardwareItems.map((item) => [item.key, item.qty])));
  expect(new Set(scene.fittings.map((item) => item.id)).size).toBe(scene.fittings.length);
  for (const { finish } of [...scene.pieces, ...scene.fittings]) expect(FINISHES).toContain(finish);
}

describe("scenes for Blender", () => {
  it.each(cases)("%s: every board and fastener of the engine, once, in both pictures", (_slug, sample) => {
    sameAsEngine(roomOf(sample), sample);
    sameAsEngine(emberOf(sample), sample);
  });

  it.each(cases)("%s: the same input gives the same scene", (_slug, sample) => {
    expect(JSON.stringify(roomOf(sample, "some"))).toBe(JSON.stringify(roomOf(sample, "some")));
    expect(JSON.stringify(emberOf(sample))).toBe(JSON.stringify(emberOf(sample)));
  });

  it.each(cases)("%s: things stand on a board, inside a free cell, and touch nothing", (_slug, sample) => {
    const { things, pieces } = roomOf(sample);
    const boards = pieces.filter((piece) => piece.name !== "door" && piece.name !== "rail");
    const cells = cellsOf(madeOf(sample));
    expect(things.length).toBeGreaterThan(0);
    things.forEach((thing, i) => {
      // A sink is let into the worktop, a hob lies on it.
      for (const board of boards) if (thing.kind !== "sink" || board.name !== "worktop") expect(cut(thing, board), `${thing.kind} in ${board.id}`).toBe(false);
      for (const other of things.slice(i + 1)) expect(cut(thing, other), `${thing.kind} in ${other.kind}`).toBe(false);
      // On the wall or in the front, not on a board.
      if (["screen", "sink", "oven", "dishwasher", "hood"].includes(thing.kind)) return;
      // Two worktops or cabinets side by side make one surface.
      const floors = [...cells, ...pieces.filter((piece) => piece.name === "worktop").map((piece) => ({ ...piece, y: piece.y + piece.h }))];
      const rests = (x: number) => floors.some((floor) => x >= floor.x && x <= floor.x + floor.w && thing.y >= floor.y && thing.z >= floor.z - 1 && thing.z + thing.d <= floor.z + floor.d + 1);
      expect(rests(thing.x) && rests(thing.x + thing.w), `${thing.kind} rests on a board`).toBe(true);
    });
  });

  it.each(cases.filter(([, sample]) => kindOf(sample.spec) === "wardrobe"))("%s: doors pulled nearer never stand in front of the drawers", (_slug, sample) => {
    const scene = emberScene({ id: sample.slug, design: sample, shape: SHAPES.wide, plan: explode(madeOf(sample)), t: 1, reach: { from: 1000, share: 0.35 } });
    const { at, to } = scene.camera;
    const n = [at[0] - to[0], at[1] - to[1], at[2] - to[2]];
    const [length, flat] = [Math.hypot(...n), Math.hypot(n[0]!, n[2]!)];
    /** Left and right edge in the picture. */
    const edges = (name: string) =>
      scene.pieces.filter((piece) => piece.name === name).flatMap((piece) =>
        [0, 1].flatMap((i) => [0, 1].flatMap((j) => [0, 1].map((k) => {
          const [x, y, z] = [piece.x + i * piece.w + piece.offset[0] - to[0], piece.y + j * piece.h + piece.offset[1] - to[1], piece.z + k * piece.d + piece.offset[2] - to[2]];
          return (x * n[2]! - z * n[0]!) / flat / (length - (x * n[0]! + y * n[1]! + z * n[2]!) / length);
        }))));
    expect(Math.min(...edges("door"))).toBeGreaterThan(Math.max(...edges("drawer-front")));
  });

  it.each(cases)("%s: all boards and legs are inside the picture", (_slug, sample) => {
    for (const scene of [roomOf(sample, "closed"), emberOf(sample)]) {
      const { at, to, lens, level } = scene.camera;
      const back = [at[0] - to[0], level ? 0 : at[1] - to[1], at[2] - to[2]];
      const length = Math.hypot(back[0]!, back[1]!, back[2]!);
      const n = back.map((v) => v / length);
      const flat = Math.hypot(n[0]!, n[2]!);
      const right = [n[2]! / flat, 0, -n[0]! / flat];
      const half = 18 / lens;
      const legs = scene.fittings.filter((item) => item.type === "leg").map(({ id, box, offset }) => ({ id, ...box, offset }));
      for (const piece of [...scene.pieces, ...legs])
        for (const i of [0, 1])
          for (const j of [0, 1])
            for (const k of [0, 1]) {
              const q = [piece.x + i * piece.w + piece.offset[0] - to[0], piece.y + j * piece.h + piece.offset[1] - to[1], piece.z + k * piece.d + piece.offset[2] - to[2]];
              const depth = length - (q[0]! * n[0]! + q[1]! * n[1]! + q[2]! * n[2]!);
              expect(Math.abs(q[0]! * right[0]! + q[2]! * right[2]!) / depth / half).toBeLessThan(1);
              const rise = level ? q[1]! : q[0]! * -n[0]! * n[1]! / flat + q[1]! * flat + q[2]! * -n[2]! * n[1]! / flat;
              expect(Math.abs(rise) / depth / ((half * scene.image.height) / scene.image.width), piece.id).toBeLessThan(1);
            }
    }
  });

  it("moves boards exactly as the exploded view does", () => {
    const sample = samples[0]!;
    const plan = explode(madeOf(sample));
    for (const t of [0, 0.5, 1])
      for (const piece of emberScene({ id: "x", design: sample, shape: SHAPES.wide, plan, t }).pieces) expect(piece.offset).toEqual(offsetAt(plan.moves[piece.id]!, t));
  });

  it("opens a door together with its handle and hinge cups, and leaves screws in the body alone", () => {
    const scene = roomOf(samples[0]!, "open");
    const doors = scene.pieces.filter((piece) => piece.name === "door");
    expect(doors.every((door) => door.turn)).toBe(true);
    const turned = scene.fittings.filter((item) => item.turn).map((item) => item.type);
    expect(turned.filter((type) => type === "handle")).toHaveLength(doors.length);
    expect(new Set(turned)).toEqual(new Set(["handle", "handle-screw", "hinge", "hinge-screw"]));
    expect(turned).not.toContain("confirmat");
  });
});
