import { describe, expect, it } from "vitest";
import { offsetAt, type FurnitureBuild } from "@/lib/contracts";
import { formatNumber } from "@/lib/format";
import { buildFurniture, defaultSpec, readyKinds } from "@/lib/engine";
import { ANY_ORDER, anySpec, seeded } from "@/lib/engine/testing";
import { assembly } from "./assembly";
import { explode } from ".";
import { overlap } from "./timing";

const random = seeded(20261230);
const builds: FurnitureBuild[] = readyKinds.map((kind) => buildFurniture(defaultSpec(kind)));
while (builds.length < 200) {
  const build = buildFurniture(anySpec(random));
  if (build.ok) builds.push(build);
}
// Every other kind as well: they come apart by the same rules.
for (const kind of readyKinds) {
  if (kind === "wardrobe") continue;
  for (let made = 0; made < 60; ) {
    const build = buildFurniture(ANY_ORDER[kind](random));
    if (build.ok) made = builds.push(build) && made + 1;
  }
}
const cases = builds.map((build) => ({ build, plan: explode(build) }));
const placesOf = (build: FurnitureBuild) => build.hardwareItems.flatMap((item) => item.places);

describe("explode, 200 wardrobes and 60 of every other kind", () => {
  it("moves every part and every fastener, and nothing else", () => {
    for (const { build, plan } of cases) {
      const ids = [...build.parts.map((p) => p.id), ...placesOf(build).map((p) => p.id)];
      expect(Object.keys(plan.moves).sort()).toEqual([...ids].sort());
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("puts each of them into exactly one step", () => {
    for (const { build, plan } of cases) {
      const parts = plan.steps.flatMap((s) => s.partIds);
      const places = plan.steps.flatMap((s) => s.hardware.flatMap((h) => h.placeIds));
      expect(parts.sort()).toEqual(build.parts.map((p) => p.id).sort());
      expect(places.sort()).toEqual(placesOf(build).map((p) => p.id).sort());
      for (const step of plan.steps) for (const line of step.hardware) expect(line.qty).toBe(line.placeIds.length);
      expect(plan.steps.map((s) => s.no)).toEqual(plan.steps.map((_, i) => i + 1));
    }
  });

  it("uses a fastener only when both things it joins are there", () => {
    for (const { build, plan } of cases) {
      const stepOf = new Map(plan.steps.flatMap((s) => [...s.partIds, ...s.hardware.flatMap((h) => h.placeIds)].map((id) => [id, s.no] as const)));
      for (const place of placesOf(build))
        for (const anchor of place.joins) if (anchor.kind === "part" || anchor.kind === "place") expect(stepOf.get(place.id)!).toBeGreaterThanOrEqual(stepOf.get(anchor.id)!);
    }
  });

  it("screws to the wall in a step of its own, when what it holds stands, and says how high", () => {
    let seen = 0;
    for (const { build, plan } of cases) {
      const wall = new Map(build.hardwareItems.filter((item) => item.type === "wall-bracket-screw").flatMap((item) => item.places).filter((p) => p.joins.some((a) => a.kind === "wall")).map((p) => [p.id, p]));
      const own = plan.steps.filter((s) => s.hardware.some((h) => h.placeIds.some((id) => wall.has(id))));
      seen += own.length;
      expect(own.flatMap((s) => s.hardware.flatMap((h) => h.placeIds)).sort()).toEqual([...wall.keys()].sort());
      for (const step of own) {
        expect(step.partIds).toEqual([]);
        for (const id of step.hardware.flatMap((h) => h.placeIds)) expect(step.title).toContain(formatNumber(wall.get(id)!.at[1]));
      }
    }
    expect(seen).toBeGreaterThan(100);
  });

  it("keeps every handle in front of the door or drawer it is on", () => {
    for (const { build, plan } of cases)
      for (const place of build.hardwareItems.filter((item) => item.type === "handle").flatMap((item) => item.places)) {
        const face = place.joins.find((a) => a.kind === "part")!;
        const front = plan.moves[face.id!]!;
        for (const t of [0.5, 0.8, 1]) expect(offsetAt(plan.moves[place.id]!, t)[2]).toBeGreaterThanOrEqual(offsetAt(front, t)[2]);
      }
  });

  it("is assembled at 0 and comes apart smoothly, the same both ways", () => {
    for (const { plan } of cases)
      for (const move of Object.values(plan.moves)) {
        expect(offsetAt(move, 0).map((v) => v + 0)).toEqual([0, 0, 0]);
        expect(offsetAt(move, 1).map((v) => v + 0)).toEqual(move.offset.map((v) => v + 0));
        expect(move.from).toBeLessThan(move.to);
        expect(move.from).toBeGreaterThanOrEqual(0);
        expect(move.to).toBeLessThanOrEqual(1);
      }
  });

  it("never pushes one board through another, on the way or at the end", () => {
    for (const { build, plan } of cases) {
      for (let step = 0; step <= 20; step++) {
        const at = build.parts.map((p) => offsetAt(plan.moves[p.id]!, step / 20));
        for (let i = 0; i < build.parts.length; i++)
          for (let j = i + 1; j < build.parts.length; j++)
            if (overlap(build.parts[i]!, at[i]!, build.parts[j]!, at[j]!)) expect.fail(`${build.parts[i]!.id} and ${build.parts[j]!.id} at ${step / 20}: ${JSON.stringify(build.spec)}`);
      }
    }
  });

  it("leaves every fastener free in the air at 100%", () => {
    for (const { build, plan } of cases) {
      for (const { box, id } of placesOf(build).filter((p) => !p.id.startsWith("slide-pair")))
        for (const part of build.parts)
          if (overlap(box, plan.moves[id]!.offset, part, plan.moves[part.id]!.offset)) expect.fail(`${id} in ${part.id}: ${JSON.stringify(build.spec)}`);
    }
  });

  it("stays near: nothing flies further than the furniture is large", () => {
    for (const { build, plan } of cases) {
      const { width, height, depth } = build.spec;
      for (const { id, offset } of Object.values(plan.moves)) expect(Math.hypot(...offset), `${id} ${JSON.stringify(build.spec)}`).toBeLessThan(1.6 * (width + height + depth));
    }
  });

  it("puts a leg under its board, with the screws between them", () => {
    for (const { build, plan } of cases)
      for (const item of build.hardwareItems.filter((i) => i.type === "leg"))
        for (const place of item.places) {
          const board = place.joins.find((a) => a.kind === "part")!;
          const screws = build.hardwareItems.filter((i) => i.type === "leg-screw").flatMap((i) => i.places.filter((p) => p.joins.some((a) => a.kind === "place" && a.id === place.id)));
          expect(screws.length).toBeGreaterThan(0);
          const y = (id: string) => plan.moves[id]!.offset[1];
          for (const screw of screws) {
            expect(y(screw.id)).toBeLessThan(y((board as { id: string }).id));
            expect(y(place.id)).toBeLessThan(y(screw.id));
          }
        }
  });

  it("puts every step in without running into what stands, and ends assembled", () => {
    for (const { build, plan } of cases.filter((_, i) => i % 4 === 0)) {
      const { at } = assembly(build, plan);
      for (const step of plan.steps) {
        const fresh = new Set(step.partIds);
        for (const t of [1, 0.75, 0.5, 0.2]) {
          const here = build.parts.flatMap((part) => {
            const o = at(part.id, step.no, t);
            return o ? [{ part, o }] : [];
          });
          for (const a of here.filter(({ part }) => fresh.has(part.id)))
            for (const b of here) if (a !== b) expect(overlap(a.part, a.o, b.part, b.o), `${a.part.id} and ${b.part.id} in step ${step.no}, ${JSON.stringify(build.spec)}`).toBe(false);
        }
      }
      const last = plan.steps.length;
      for (const id of Object.keys(plan.moves)) expect(Math.max(...at(id, last, 0)!.map(Math.abs)), id).toBe(0);
    }
  });

  it("knows the room it takes", () => {
    for (const { build, plan } of cases)
      for (const p of build.parts) {
        const o = plan.moves[p.id]!.offset;
        expect(p.x + o[0]).toBeGreaterThanOrEqual(plan.bounds.min[0]);
        expect(p.y + p.h + o[1]).toBeLessThanOrEqual(plan.bounds.max[1]);
        expect(p.z + p.d + o[2]).toBeLessThanOrEqual(plan.bounds.max[2]);
      }
  });

  it("answers with nothing for a refused order", () => {
    const refused = buildFurniture({ width: 400, height: 600, depth: 300, sections: ["shelves", "shelves", "shelves"], doors: true, mount: "freestanding" });
    expect(refused.ok).toBe(false);
    expect(explode(refused)).toEqual({ moves: {}, steps: [], bounds: { min: [0, 0, 0], max: [0, 0, 0] } });
  });
});
