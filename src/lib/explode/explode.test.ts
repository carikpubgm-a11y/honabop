import { describe, expect, it } from "vitest";
import { offsetAt, type FurnitureBuild } from "@/lib/contracts";
import { buildFurniture, defaultSpec, readyKinds } from "@/lib/engine";
import { anySpec, seeded } from "@/lib/engine/testing";
import { explode } from ".";
import { withHardware } from "./testing";
import { overlap } from "./timing";

const random = seeded(20261230);
const builds: FurnitureBuild[] = readyKinds.map((kind) => buildFurniture(defaultSpec(kind)));
while (builds.length < 200) {
  const build = buildFurniture(anySpec(random));
  if (build.ok) builds.push(build);
}
const cases = builds.map((build) => withHardware(build)).map((build) => ({ build, plan: explode(build) }));
const placesOf = (build: FurnitureBuild) => build.hardwareItems.flatMap((item) => item.places);

describe("explode, 200 orders", () => {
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
