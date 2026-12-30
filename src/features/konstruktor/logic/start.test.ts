import { describe, expect, it } from "vitest";
import { FURNITURE_KINDS, KIND_SLUGS, TIERS, variantSchema } from "@/lib/contracts";
import { buildFurniture, defaultSpec, quote, samplePriceList, specForSelection } from "@/lib/engine";
import { allShots } from "../../../../scripts/render/shots";
import { LENS, PICTURE, PICTURES, inPicture, picturedSample, startPrice } from "./start";

describe("the start page", () => {
  it.each(FURNITURE_KINDS)("%s: the lens of its picture is the one the lines are drawn with", (kind) => {
    const scene = allShots().find(({ id }) => id === `tur-${KIND_SLUGS[kind]}`)!.scene();
    const { at, to, lens, level } = scene.camera;
    expect({ at, to, lens, level }).toEqual({ at: PICTURES[kind].at, to: PICTURES[kind].to, lens: LENS, level: true });
    expect(scene.image).toMatchObject(PICTURE);
    const { width, height, depth } = picturedSample(kind)!.spec;
    expect(scene.size).toEqual({ w: width, h: height, d: depth });
    // The whole piece is in the picture.
    for (const x of [0, width])
      for (const y of [0, height]) {
        const spot = inPicture(kind, [x, y, depth]);
        expect(spot.x).toBeGreaterThan(0);
        expect(spot.x).toBeLessThan(PICTURE.width);
        expect(spot.y).toBeGreaterThan(0);
        expect(spot.y).toBeLessThan(PICTURE.height);
      }
  });

  it.each(FURNITURE_KINDS)("%s: nothing the constructor opens with costs less than the price on the start page", (kind) => {
    const from = startPrice(kind);
    for (const spec of [defaultSpec(kind), picturedSample(kind)!.spec])
      for (const tier of TIERS)
        for (const { value: variant } of variantSchema.options) {
          const build = buildFurniture(specForSelection(spec, { tier, variant }));
          if (build.ok) expect(quote(build, samplePriceList(), { tier, variant }).total).toBeGreaterThanOrEqual(from);
        }
  });
});
