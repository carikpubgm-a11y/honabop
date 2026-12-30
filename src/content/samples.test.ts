import { describe, expect, it } from "vitest";
import { FURNITURE_KINDS, furnitureSpecSchema, kindOf } from "@/lib/contracts";
import { buildFurniture, readyKinds, specForSelection } from "@/lib/engine";
import { plannedSamples, samples } from "./samples";

describe("samples", () => {
  it("has at least 24 designs over all seven kinds, each with its own address", () => {
    const planned = plannedSamples();
    expect(Object.values(planned).reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(24);
    for (const kind of FURNITURE_KINDS) expect(planned[kind]).toBeGreaterThanOrEqual(3);
    expect(new Set(samples.map((sample) => sample.slug)).size).toBe(samples.length);
    for (const kind of readyKinds) expect(samples.some((sample) => kindOf(sample.spec) === kind)).toBe(true);
  });

  it.each(samples.map((sample) => [sample.slug, sample] as const))("%s can be made as it is", (_slug, sample) => {
    expect(furnitureSpecSchema.safeParse(sample.spec).success).toBe(true);
    const build = buildFurniture(specForSelection(sample.spec, sample.selection));
    expect(build.errors).toEqual([]);
    expect(build.parts.length).toBeGreaterThan(5);
    expect(sample.slug).toMatch(/^[a-z0-9-]+$/);
    // The right letters: U+02BB and U+02BC, never a plain quote.
    expect(`${sample.title} ${sample.text}`).not.toMatch(/['’‘`]/);
  });
});
