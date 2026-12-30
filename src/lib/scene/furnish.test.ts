import { describe, expect, it } from "vitest";
import { appliancesOf, buildFurniture } from "@/lib/engine";
import { samples } from "@/content/samples";
import { furnish } from "./furnish";
import { random } from "./random";

const kitchens = samples.filter(({ spec }) => spec.kind === "kitchen");
const walls = samples.filter(({ spec }) => spec.kind === "tv" && spec.screen > 0);

describe("things with one right place", () => {
  it.each(kitchens.map((sample) => [sample.slug, sample] as const))("%s: exactly the machines the engine kept room for", (_slug, sample) => {
    const build = buildFurniture(sample.spec);
    const wanted = appliancesOf(build).map((item) => item.type).sort();
    for (let seed = 1; seed <= 20; seed++) {
      const things = furnish(build, random(seed));
      const machines = things.filter((thing) => ["sink", "hob", "oven", "dishwasher", "hood"].includes(thing.kind));
      expect(machines.map((thing) => thing.kind).sort()).toEqual(wanted);
      const standing = things.filter((thing) => !machines.includes(thing));
      expect(standing.length).toBeGreaterThan(0);
      for (const thing of standing)
        for (const other of things) if (other !== thing && other.kind !== "hood" && other.kind !== "oven" && other.kind !== "dishwasher") expect(thing.x + thing.w <= other.x || other.x + other.w <= thing.x, `${thing.kind} and ${other.kind}`).toBe(true);
    }
  });

  it.each(walls.map((sample) => [sample.slug, sample] as const))("%s: the screen hangs where the engine kept room", (_slug, sample) => {
    const build = buildFurniture(sample.spec);
    const place = appliancesOf(build)[0]!;
    const screen = furnish(build, random(3)).find((thing) => thing.kind === "screen")!;
    expect([screen.x, screen.y, screen.w, screen.h]).toEqual([place.x, place.y, place.w, place.h]);
  });
});
