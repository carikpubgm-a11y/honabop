import { describe, expect, it } from "vitest";
import type { BookcaseSpec } from "@/lib/contracts";
import { ANY_ORDER, seeded } from "../testing";
import { buildBookcase } from "./bookcase";
import { kindSuite } from "./suite";

kindSuite("bookcase", { accepted: 4000 });

const base: BookcaseSpec = {
  kind: "bookcase", width: 1600, height: 2100, depth: 320, columns: 3, rows: 5, closedRows: 1, base: "plinth", mount: "freestanding",
};

describe("bookcase", () => {
  it("doors cover exactly the closed rows, the shelf above them is screwed in and closes the gap", () => {
    const { parts, hardwareItems } = buildBookcase(base);
    const doors = parts.filter((p) => p.name === "door");
    expect(doors).toHaveLength(3);
    const shelf = parts.find((p) => p.name === "shelf")!;
    expect(doors[0]!.y + doors[0]!.h).toBe(shelf.y + 14);
    expect(shelf.z + shelf.d).toBe(302);
    const pinned = new Set(hardwareItems.filter((i) => i.type === "shelf-pin").flatMap((i) => i.places.map((p) => (p.joins[0] as { id: string }).id)));
    expect(pinned.has(shelf.id)).toBe(false);
    expect(pinned.size).toBe(3 * 3);
  });

  it("wider than a sheet: units side by side, bolted together", () => {
    const { ok, parts, hardwareItems } = buildBookcase({ ...base, width: 4000, columns: 5 });
    expect(ok).toBe(true);
    expect(new Set(parts.map((p) => p.unit))).toEqual(new Set(["unit-1", "unit-2"]));
    expect(hardwareItems.find((i) => i.type === "unit-bolt")!.qty).toBe(4);
  });

  it("the advice in a refusal works", () => {
    const random = seeded(8);
    let tried = 0;
    while (tried < 400) {
      const spec = ANY_ORDER.bookcase(random);
      const [error] = buildBookcase(spec).errors;
      const number = /(?:sonini|qatorlarni) (?:kamida )?(\d+)/.exec(error?.fix ?? "");
      if (!error || !number) continue;
      tried++;
      const n = Number(number[1]);
      const next: BookcaseSpec =
        error.code !== "module-conflict" ? { ...spec, columns: n } : error.message.startsWith("Eshikli") ? { ...spec, closedRows: n } : { ...spec, rows: n };
      expect(buildBookcase(next).errors.filter((e) => e.code === error.code && e.message.slice(0, 20) === error.message.slice(0, 20)), JSON.stringify([spec, error])).toEqual([]);
    }
  });
});
