import { describe, expect, it } from "vitest";
import type { TvSpec } from "@/lib/contracts";
import { appliancesOf } from "../index";
import { ANY_ORDER, seeded } from "../testing";
import { buildTv, screenSize } from "./tv";
import { kindSuite } from "./suite";

kindSuite("tv", { accepted: 4000 });

const base: TvSpec = {
  kind: "tv", width: 2400, height: 2000, lowHeight: 500, depth: 400, columns: ["drawer", "open", "drawer"], upper: "shelf", base: "legs", screen: 55, mount: "freestanding",
};

describe("tv", () => {
  it("the screen fits between the low cabinet and what hangs above", () => {
    const random = seeded(5);
    let checked = 0;
    while (checked < 500) {
      const build = buildTv(ANY_ORDER.tv(random));
      if (!build.ok || build.spec.screen === 0) continue;
      checked++;
      const [screen] = appliancesOf(build);
      expect(screen!.x).toBeGreaterThanOrEqual(0);
      const hit = build.parts.filter((p) => p.y < screen!.y + screen!.h && p.y + p.h > screen!.y && p.x < screen!.x + screen!.w && p.x + p.w > screen!.x);
      expect(hit).toEqual([]);
    }
  });

  it("a 55 inch screen is about 1218 x 685 mm", () => {
    const { width, height } = screenSize(55);
    expect(width).toBeGreaterThan(1218);
    expect(height).toBeGreaterThan(685);
    expect(width).toBeLessThan(1260);
  });

  it("the advice in a refusal works", () => {
    const low = buildTv({ ...base, height: 1200 });
    expect(low.ok).toBe(false);
    const height = Number(String(low.errors[0]?.fix).replace(/mm.*$/, "").replace(/\D/g, ""));
    expect(buildTv({ ...base, height }).ok).toBe(true);
    expect(buildTv({ ...base, height: height - 1 }).ok).toBe(false);
  });

  it("a hung cabinet has brackets and no legs", () => {
    const items = (spec: TvSpec) => buildTv(spec).hardwareItems.map((i) => i.type);
    expect(items({ ...base, base: "wall" })).toContain("wall-bracket");
    expect(items({ ...base, base: "wall" })).not.toContain("leg");
    expect(items(base)).toContain("leg");
  });
});
