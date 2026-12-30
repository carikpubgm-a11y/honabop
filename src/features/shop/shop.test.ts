import { describe, expect, it } from "vitest";
import { samples } from "@/content/samples";
import { contrast, INK, inkOn, piecesOfSite } from "./shop";

describe("maker's shop", () => {
  it("text stays readable on any colour the maker picks", () => {
    for (let r = 0; r < 256; r += 15)
      for (let g = 0; g < 256; g += 15)
        for (let b = 0; b < 256; b += 15) {
          const accent = `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
          expect(contrast(accent, INK[inkOn(accent)]), accent).toBeGreaterThanOrEqual(4.5);
        }
    expect(inkOn("#ffffff")).toBe("dark");
    expect(inkOn("#2F5D50")).toBe("light");
  });

  it("shows the maker's samples in their order and skips unknown ones", () => {
    const [a, b] = [samples[3]!.slug, samples[0]!.slug];
    expect(piecesOfSite({ samples: [a, "endi-yoq", b] }).map(({ sample }) => sample.slug)).toEqual([a, b]);
    expect(piecesOfSite({ samples: [] })).toEqual([]);
  });

  it("every ready sample can stand in the window", () => {
    expect(piecesOfSite({ samples: samples.map(({ slug }) => slug) })).toHaveLength(samples.length);
  });
});
