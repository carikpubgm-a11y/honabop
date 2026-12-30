import { describe, expect, it } from "vitest";
import v1 from "./fixtures/v1-storage.json";
import { createDemoRepository } from "@/lib/data/demo";
import { MemoryStorage } from "@/lib/data/test-helpers";
import { buildFurniture, numberParts, quote } from "@/lib/engine";
import { designSchema, furnitureSpecSchema, kindOf, makerSchema } from ".";

/** `v1-storage.json` was written by the V1 code itself. It must open in every later version. */
const storage = () => {
  const box = new MemoryStorage();
  box.setItem("xonabop.demo.maker", JSON.stringify(v1.maker));
  box.setItem("xonabop.demo.orders", JSON.stringify(v1.orders));
  return box;
};

describe("data saved by V1", () => {
  it("keeps the maker's name and confirmed prices, and fills in what V2 added", async () => {
    const maker = (await createDemoRepository(storage).getCurrentMaker())!;
    expect(maker.name).toBe("Eski usta");
    expect(maker.priceList.confirmed).toBe(true);
    expect(maker.priceList.laborPercent).toBe(35);
    expect(maker.priceList.materials).toMatchObject(v1.maker.priceList.materials);
    expect(maker.priceList.materials["worktop-oak"].updatedAt).toBeNull();
    expect(maker.priceList.fittings.leg.amount).toBeGreaterThan(0);
  });

  it("opens the order, as a wardrobe, at the same price", async () => {
    const repo = createDemoRepository(storage);
    const [order] = await repo.listOrders();
    expect(order).toBeDefined();
    const { spec, selection, quote: agreed } = order!;
    expect(spec).toEqual(v1.orders[0]!.spec);
    expect(kindOf(spec)).toBe("wardrobe");
    const build = buildFurniture(spec);
    expect(build.ok).toBe(true);
    const { priceList } = makerSchema.parse(v1.maker);
    expect(quote(build, priceList, selection)).toEqual(agreed);
    expect((await repo.getOrderByToken(v1.token))!.number).toBe(order!.number);
    // Nobody counted its changes, so its drawings leave that field empty.
    expect(order).not.toHaveProperty("revision");
  });
});

describe("furniture specs", () => {
  it("tell the kinds apart and refuse mixtures", () => {
    const wardrobe = v1.orders[0]!.spec;
    expect(furnitureSpecSchema.parse({ ...wardrobe, kind: "wardrobe" }).kind).toBe("wardrobe");
    const chest = { kind: "chest", width: 900, height: 800, depth: 450, columns: ["drawers"], rows: 3, base: "legs", mount: "freestanding" };
    expect(kindOf(furnitureSpecSchema.parse(chest))).toBe("chest");
    expect(furnitureSpecSchema.safeParse({ ...wardrobe, kind: "chest" }).success).toBe(false);
    expect(designSchema.safeParse({ spec: { ...chest, rows: 0 }, selection: { tier: "medium", variant: 1 } }).success).toBe(false);
  });
});

describe("numberParts", () => {
  it("numbers the reference wardrobe as in docs/v2/namuna/2-aniq-chizma.png", () => {
    const build = buildFurniture({
      width: 2200, height: 2300, depth: 600, sections: ["rail", "shelves", "drawers"], doors: true, mount: "freestanding",
    });
    const rows = numberParts(build, { tier: "economy", variant: 2 });
    expect(rows.map((row) => row.no)).toEqual(rows.map((_, i) => i + 1));
    expect(rows.reduce((sum, row) => sum + row.qty, 0)).toBe(build.parts.length);
    expect(new Set(rows.flatMap((row) => row.partIds)).size).toBe(build.parts.length);
    const names = [...new Set(rows.map((row) => row.name))];
    // One more than on the picture: V1 put the drawers behind doors between two liners.
    expect(names).toEqual([
      "side", "top", "bottom", "plinth", "back", "divider", "shelf", "rail", "drawer-liner", "drawer-front",
      "drawer-side", "drawer-inner-front", "drawer-back", "drawer-bottom", "door",
    ]);
    expect(rows.find((row) => row.name === "rail")).toMatchObject({ material: null, a: 712, thickness: 25, qty: 1 });
    expect(rows.find((row) => row.name === "shelf")).toMatchObject({ a: 712, b: 559, thickness: 16, qty: 10, material: "ldsp-white" });
    // The picture has six doors of 363.2 mm. Whole millimetres make it 1 × 364 and 5 × 363.
    const doors = rows.filter((row) => row.name === "door");
    expect(doors.map(({ a, b, qty }) => [a, b, qty])).toEqual([[2216, 364, 1], [2216, 363, 5]]);
  });
});
