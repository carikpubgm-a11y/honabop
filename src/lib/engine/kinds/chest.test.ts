import { describe, expect, it } from "vitest";
import type { ChestSpec } from "@/lib/contracts";
import { ANY_ORDER, seeded } from "../testing";
import { buildChest } from "./chest";
import { kindSuite } from "./suite";

kindSuite("chest", { accepted: 4000 });

const base: ChestSpec = {
  kind: "chest", width: 1200, height: 850, depth: 450, columns: ["drawers", "drawers"], rows: 4, base: "legs", mount: "freestanding",
};

describe("chest", () => {
  it("fronts are aligned, 3 mm apart, under a top that covers them", () => {
    const { parts, hardware } = buildChest(base);
    const fronts = parts.filter((p) => p.name === "drawer-front");
    expect(fronts).toHaveLength(8);
    expect(hardware).toEqual({ hinges: 0, slides: 8, handles: 8, rails: 0 });
    const column = fronts.filter((p) => p.section === 0).sort((a, b) => a.y - b.y);
    column.slice(1).forEach((p, i) => expect(p.y - column[i]!.y - column[i]!.h).toBe(3));
    const right = fronts.find((p) => p.section === 1)!;
    expect(right.x - column[0]!.x - column[0]!.w).toBe(3);
    expect(parts.find((p) => p.name === "top")).toMatchObject({ x: 0, y: 834, z: 0, w: 1200, d: 450 });
  });

  it("the top is banded on its visible ends too, the boards between the sides are not", () => {
    const { cutList } = buildChest(base);
    const edges = (name: string) => cutList.filter((item) => item.name === name).map((item) => Object.values(item.edges).filter((edge) => edge > 0).length);
    expect(edges("top")).toEqual([3]);
    for (const name of ["side", "divider", "bottom"]) expect(new Set(edges(name)), name).toEqual(new Set([1]));
  });

  it("the advice in a refusal works", () => {
    const random = seeded(7);
    let tried = 0;
    while (tried < 400) {
      const spec = ANY_ORDER.chest(random);
      const [error] = buildChest(spec).errors;
      const number = /sonini (?:kamida )?(\d+)/.exec(error?.fix ?? "");
      if (!error || !number) continue;
      tried++;
      const n = Number(number[1]);
      const next: ChestSpec =
        error.code === "module-conflict" ? { ...spec, rows: n } : { ...spec, columns: Array.from({ length: n }, (_, i) => spec.columns[i % spec.columns.length]!) };
      expect(buildChest(next).errors.filter((e) => e.code === error.code && e.message.slice(0, 20) === error.message.slice(0, 20)), JSON.stringify([spec, error])).toEqual([]);
    }
  });
});
