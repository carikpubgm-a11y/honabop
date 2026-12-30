import { describe, expect, it } from "vitest";
import { samples } from "@/content/samples";
import { JOINTS } from "@/lib/drawing/joint";
import { stepDrawing } from "@/lib/drawing";
import { buildFurniture, defaultSpec, numberParts, readyKinds } from "@/lib/engine";
import { explode } from ".";
import { onsite, waysOf } from "./onsite";

const cases = readyKinds.map((kind) => {
  const build = buildFurniture(defaultSpec(kind));
  return { kind, build, plan: explode(build) };
});

const { selection } = samples[0]!;

describe("the furniture where it is put together", () => {
  it.each(cases)("$kind: drawer boxes wait aside until their fronts go on", ({ build, plan }) => {
    const together = onsite(build, plan);
    for (const part of build.parts.filter((p) => p.name === "drawer-bottom")) {
      const own = together.stepOf.get(part.id)!;
      const fronts = together.stepOf.get(build.parts.find((p) => p.name === "drawer-front" && p.drawer === part.drawer && p.section === part.section && p.unit === part.unit)!.id)!;
      expect(together.at(part.id, own, 1)).not.toBeNull();
      for (let no = own + 1; no < fronts; no++) expect(together.at(part.id, no, 1), `${part.id} in ${no}`).toBeNull();
      expect(together.at(part.id, fronts, 1)).not.toBeNull();
    }
  });

  it.each(cases)("$kind: at the end every piece is at home", ({ build, plan }) => {
    const together = onsite(build, plan);
    const last = plan.steps.length;
    for (const id of [...build.parts, ...build.hardwareItems.flatMap((item) => item.places)].map((p) => p.id)) {
      const at = together.at(id, last, 0);
      expect(at, id).not.toBeNull();
      expect(Math.hypot(...at!), id).toBeLessThan(0.001);
    }
  });

  it.each(cases)("$kind: wall brackets come from below the top", ({ build, plan }) => {
    const together = onsite(build, plan);
    for (const { places } of build.hardwareItems.filter((item) => item.type === "wall-bracket"))
      for (const { id, joins } of places) {
        // A wall unit itself hangs higher than at home: against the board the bracket goes under.
        const no = together.stepOf.get(id)!;
        const board = joins.flatMap((a) => (a.kind === "part" ? [a.id] : []))[0]!;
        expect(together.at(id, no, 1)![1], id).toBeLessThan(together.at(board, no, 1)![1]);
      }
  });

  it.each(cases)("$kind: screws that go in under the bottom are seen from under it", ({ build, plan }) => {
    const together = onsite(build, plan);
    const bottoms = new Set(build.parts.filter((p) => p.name === "bottom").map((p) => p.id));
    for (const { no, hardware } of plan.steps)
      for (const line of hardware.filter((own) => own.type === "confirmat")) {
        const places = build.hardwareItems.find((item) => item.key === line.key)!.places.filter((p) => line.placeIds.includes(p.id));
        if (places.every((p) => p.axis[1] !== 0 && p.joins.some((a) => a.kind === "part" && bottoms.has(a.id)))) expect(together.view(no)!.pitch, `step ${no}`).toBeLessThan(0);
      }
  });

  it.each(cases)("$kind: no guide line ends in the air", ({ build, plan }) => {
    const together = onsite(build, plan);
    for (const { no } of plan.steps)
      for (const [, home] of waysOf(build, plan, together, no, 1))
        expect(
          build.parts.some((p) => {
            const o = together.at(p.id, no, 1);
            return o && home[0] >= p.x + o[0] - 25 && home[0] <= p.x + p.w + o[0] + 25 && home[1] >= p.y + o[1] - 25 && home[1] <= p.y + p.h + o[1] + 25 && home[2] >= p.z + o[2] - 25 && home[2] <= p.z + p.d + o[2] + 25;
          }),
          `step ${no}`,
        ).toBe(true);
  });
});

describe("joints cut open", () => {
  it.each(cases)("$kind: a kind of joint is drawn large once at most, and says its letter", ({ build, plan }) => {
    const parts = numberParts(build, selection);
    const letters = plan.steps.flatMap(({ no }) => [...stepDrawing({ build, selection, parts, plan }, no, { width: 186, height: 90 }).svg.matchAll(/data-lens-letter="([^"]+)"/g)].map((m) => m[1]!));
    expect(new Set(letters).size).toBe(letters.length);
    expect(letters.length).toBeLessThanOrEqual(JOINTS.length);
    expect(letters.length).toBeGreaterThan(0);
  });
});
