import { describe, expect, it } from "vitest";
import type { KitchenSpec } from "@/lib/contracts";
import { appliancesOf, buildFurniture, defaultSpec } from "../index";
import { materialOf } from "../material";
import { ANY_ORDER, seeded } from "../testing";
import { buildKitchen } from "./kitchen";
import { kindSuite } from "./suite";

kindSuite("kitchen", { accepted: 1800 });

const base = defaultSpec("kitchen") as KitchenSpec;

describe("kitchen", () => {
  it("appliances hit no board, sink and hob go through the worktop only", () => {
    const random = seeded(6);
    const seen = new Set<string>();
    let checked = 0;
    while (checked < 500) {
      const build = buildKitchen(ANY_ORDER.kitchen(random));
      if (!build.ok) continue;
      checked++;
      for (const a of appliancesOf(build)) {
        seen.add(a.type);
        const hit = build.parts.filter(
          (p) => p.x < a.x + a.w && p.x + p.w > a.x && p.y < a.y + a.h && p.y + p.h > a.y && p.z < a.z + a.d && p.z + p.d > a.z,
        );
        expect(hit.map((p) => p.role), `${a.type} ${JSON.stringify(build.spec)}`).toEqual(a.cutout ? ["worktop"] : []);
        if (a.cutout) expect(Math.min(a.w, a.d)).toBeGreaterThan(300);
      }
    }
    expect(seen).toEqual(new Set(["sink", "hob", "oven", "dishwasher", "hood"]));
  });

  it("the worktop is its own material, the upper row hangs on brackets", () => {
    const build = buildFurniture(base);
    expect(build.ok).toBe(true);
    const worktop = build.parts.filter((p) => p.role === "worktop");
    expect(worktop).toHaveLength(1);
    const selection = { tier: "medium", variant: 3 } as const;
    const others = new Set((["body", "front", "door", "back"] as const).map((role) => materialOf(role, selection, build.spec)));
    expect(others.has(materialOf("worktop", selection, build.spec))).toBe(false);
    expect(build.hardwareItems.find((i) => i.type === "wall-bracket")!.qty).toBeGreaterThanOrEqual(2 * base.upper.length);
  });

  it("says what is wrong with the row, and the advice works", () => {
    const wrong = (patch: Partial<KitchenSpec>) => buildKitchen({ ...base, ...patch }).errors.map((e) => e.code);
    expect(wrong({ width: 2900 })).toContain("modules-width");
    expect(wrong({ height: 1800 })).toContain("height-range");
    expect(wrong({ upper: [], height: base.counterHeight })).toEqual([]);
    const two = base.lower.map((m) => (m.type === "drawers" ? { ...m, type: "sink" as const } : m));
    expect(wrong({ lower: two })).toEqual(["module-conflict"]);
  });

  it("warns when the hob is next to the sink or the hood is not over the stove", () => {
    const lower: KitchenSpec["lower"] = [{ type: "door", width: 600 }, { type: "sink", width: 800 }, { type: "hob", width: 600 }, { type: "door", width: 800 }];
    const upper: KitchenSpec["upper"] = [{ type: "hood", width: 600 }, { type: "door", width: 800 }, { type: "door", width: 600 }, { type: "door", width: 800 }];
    const build = buildKitchen({ ...base, lower, upper });
    expect(build.ok).toBe(true);
    expect(build.warnings).toHaveLength(2);
  });
});
