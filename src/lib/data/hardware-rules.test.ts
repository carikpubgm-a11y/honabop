import { describe, expect, it } from "vitest";
import { DEFAULT_HARDWARE_RULES, type HardwareRules } from "@/lib/contracts";
import { buildFurniture, defaultSpec, samplePriceList } from "@/lib/engine";
import { quoteVariants } from "./rules";
import { patchToRow, readPricing, type MakerRow } from "./rows";

const more: HardwareRules = {
  ...DEFAULT_HARDWARE_RULES,
  hinges: { ...DEFAULT_HARDWARE_RULES.hinges, byHeight: [{ upToMm: 3000, count: 7 }] },
  confirmed: true,
};
const row: MakerRow = {
  id: "1", user_id: null, slug: "usta-a", name: "Usta", phone: null, city: "", queue_days: 0, price_list: null, hardware_rules: null,
};

describe("a maker's own fastener rules", () => {
  it("change the price together with the list", () => {
    const spec = defaultSpec("wardrobe");
    const pricing = { priceList: samplePriceList(), queueDays: 0 };
    expect(buildFurniture(spec, more).hardware.hinges).toBeGreaterThan(buildFurniture(spec).hardware.hinges);
    expect(quoteVariants(spec, { ...pricing, hardwareRules: more })[0]!.total).toBeGreaterThan(quoteVariants(spec, pricing)[0]!.total);
  });
  it("are stored in their own column, defaults without one", () => {
    expect(patchToRow({ hardwareRules: more })).toEqual({ hardware_rules: more });
    expect(readPricing({ ...row, hardware_rules: more }).hardwareRules).toEqual(more);
    expect(readPricing(row)).not.toHaveProperty("hardwareRules");
    expect(() => readPricing({ ...row, hardware_rules: { hinges: 1 } })).toThrow();
  });
});
