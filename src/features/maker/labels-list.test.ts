import { describe, expect, it } from "vitest";
import { FURNITURE_KINDS, VARIANTS, type TierSelection } from "@/lib/contracts";
import { buildFurniture, defaultSpec, materialCutList, specForSelection } from "@/lib/engine";
import { edgeLine } from "./labels-list";

const item = (a1: number, a2: number, b1: number, b2: number) => ({ a: 2300, b: 600, edges: { a1, a2, b1, b2 } });
const plain = (text: string) => text.replace(/\s/g, " ");

describe("edgeLine", () => {
  it.each([
    [item(0, 0, 0, 0), "Kromka yoʻq"],
    [item(2, 2, 2, 2), "Kromka 2 mm: 4 tomoni"],
    [item(0.4, 0, 0, 0), "Kromka 0,4 mm: 2 300 (1 ta)"],
    [item(0.4, 0, 0.4, 0.4), "Kromka 0,4 mm: 2 300 (1 ta), 600 (2 ta)"],
    [item(2, 0, 0.4, 0), "Kromka 2 mm: 2 300 (1 ta); 0,4 mm: 600 (1 ta)"],
  ])("names the sides by their length", (row, text) => expect(plain(edgeLine(row))).toBe(text));

  it("is never longer than the longest one tried on a sticker", () => {
    for (const kind of FURNITURE_KINDS)
      for (const [tier, variants] of Object.entries(VARIANTS))
        for (const variant of Object.keys(variants)) {
          const selection = { tier, variant: Number(variant) } as TierSelection;
          for (const row of materialCutList(buildFurniture(specForSelection(defaultSpec(kind), selection)), selection).cutList) expect(edgeLine(row).length).toBeLessThanOrEqual("Kromka 0,4 mm: 2 300 (2 ta), 1 200 (1 ta)".length);
        }
  });
});
