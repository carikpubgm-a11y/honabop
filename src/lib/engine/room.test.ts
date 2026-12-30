import { describe, expect, it } from "vitest";
import { wardrobeSpecSchema, type RoomInput, type WardrobeSpec } from "@/lib/contracts";
import { checkFit, fitToRoom } from "./index";
import { randomKind, seeded } from "./testing";

const room: RoomInput = {
  widths: [1850, 1840, 1845],
  heights: [2600, 2590, 2595],
  depth: 600,
  ceiling: 2600,
  mount: "freestanding",
  sections: ["rail", "shelves"],
  doors: true,
};
const codes = (r: RoomInput, spec: WardrobeSpec) => checkFit(r, spec).errors.map((e) => e.code);

describe("fitToRoom", () => {
  it("takes the smallest reading and keeps 20 mm free on both sides", () => {
    expect(fitToRoom(room)).toMatchObject({ width: 1800, depth: 600, sections: ["rail", "shelves"], doors: true });
    expect(fitToRoom({ ...room, mount: "wall-to-wall" })).toMatchObject({ width: 1830, height: 2590 });
  });

  it("freestanding: sqrt(H² + D²) stays strictly below the ceiling, 1 mm more would not", () => {
    const { int } = seeded(13);
    for (let i = 0; i < 3000; i++) {
      const ceiling = int(1100, 3200);
      const r: RoomInput = { ...room, heights: [ceiling, ceiling, ceiling], depth: int(300, 800), ceiling };
      const spec = fitToRoom(r);
      expect(Math.hypot(spec.height, spec.depth)).toBeLessThan(ceiling);
      if (spec.height < 2700) expect((spec.height + 1) ** 2 + spec.depth ** 2).toBeGreaterThanOrEqual(ceiling ** 2);
    }
    // 1500² + 800² = 1700²: touching the ceiling is already too tall.
    expect(fitToRoom({ ...room, heights: [1700, 1700, 1700], depth: 800, ceiling: 1700 }).height).toBe(1499);
  });

  it("whatever fits passes checkFit, always inside the limits", () => {
    const random = seeded(17);
    const { int } = random;
    for (let i = 0; i < 3000; i++) {
      const three = (min: number, max: number) => [int(min, max), int(min, max), int(min, max)] as RoomInput["widths"];
      const r: RoomInput = {
        widths: three(440, 4000),
        heights: three(1200, 3200),
        depth: int(300, 1200),
        ceiling: int(1200, 3200),
        mount: int(0, 1) ? "freestanding" : "wall-to-wall",
        sections: Array.from({ length: int(1, 6) }, () => randomKind(random)),
        doors: int(0, 1) === 1,
      };
      const spec = fitToRoom(r);
      wardrobeSpecSchema.parse(spec);
      expect(checkFit(r, spec).errors).toEqual([]);
    }
  });

  it("never throws", () => {
    for (const bad of [undefined, null, {}, { widths: 5 }, { ...room, widths: [NaN, 1, 2], ceiling: Infinity, sections: ["oven"] }]) {
      expect(wardrobeSpecSchema.safeParse(fitToRoom(bad as RoomInput)).success).toBe(true);
      expect(checkFit(bad as RoomInput, fitToRoom(bad as RoomInput)).errors.length).toBeGreaterThan(0);
    }
  });
});

describe("checkFit", () => {
  const spec = fitToRoom(room);

  it("catches sizes edited by hand", () => {
    expect(codes(room, spec)).toEqual([]);
    expect(codes(room, { ...spec, width: 1801 })).toEqual(["exceeds-room"]);
    expect(codes(room, { ...spec, depth: 601 })).toEqual(["exceeds-room"]);
    expect(codes(room, { ...spec, height: spec.height + 1 })).toEqual(["cannot-tilt"]);
    expect(codes(room, { ...spec, height: 2600 })).toEqual(["cannot-tilt"]);
    expect(codes(room, { ...spec, width: NaN })).toEqual(["exceeds-room"]);
    expect(codes(room, undefined as unknown as WardrobeSpec)).toEqual(["not-integer"]);
  });

  it("names the real reason for the height limit", () => {
    const check = (mount: RoomInput["mount"], place: number, ceiling: number) => {
      const r: RoomInput = { ...room, heights: [place, place, place], ceiling, mount };
      expect(codes(r, fitToRoom(r))).toEqual([]);
      const { errors } = checkFit(r, { ...fitToRoom(r), height: 2650 });
      expect(errors).toHaveLength(1);
      return [errors[0]!.code, errors[0]!.message.includes("shift balandligi"), fitToRoom(r).height];
    };
    expect(check("wall-to-wall", 2600, 2400)).toEqual(["exceeds-room", true, 2400]);
    expect(check("wall-to-wall", 2400, 2600)).toEqual(["exceeds-room", false, 2400]);
    expect(check("freestanding", 2600, 2600)).toEqual(["cannot-tilt", false, 2529]);
    expect(check("freestanding", 2400, 2600)).toEqual(["exceeds-room", false, 2400]);
  });

  it("points at the ceiling when it is too low for any wardrobe", () => {
    const low: RoomInput = { ...room, ceiling: 500, mount: "wall-to-wall" };
    expect(checkFit(low, fitToRoom(low)).errors.map((e) => [e.code, e.field])).toEqual([["exceeds-room", "ceiling"]]);
    expect(codes({ ...low, mount: "freestanding" }, spec)).toEqual(["cannot-tilt"]);
  });

  it("tells the height that can be tilted up", () => {
    const { errors } = checkFit(room, { ...spec, height: 2580 });
    expect(errors[0]!.fix).toContain("2\u00A0529\u00A0mm");
  });

  it("explains a place that is too small", () => {
    const small: RoomInput = { ...room, widths: [439, 900, 900], depth: 299 };
    const { errors } = checkFit(small, fitToRoom(small));
    expect(errors.map((e) => [e.code, e.field])).toEqual([["exceeds-room", "width"], ["exceeds-room", "depth"]]);
    expect(errors.every((e) => e.message && e.fix)).toBe(true);
    // 439 mm is enough between two walls, 399 mm is not enough for anything.
    expect(errors[0]!.fix).toContain("devordan devorgacha");
    expect(checkFit({ ...small, widths: [399, 900, 900] }, spec).errors[0]!.fix).not.toContain("devordan devorgacha");
  });

  it("reports broken measurements", () => {
    expect(codes({ ...room, widths: [1800.5, 1, 1800] }, spec)).toEqual(["not-integer"]);
    expect(codes({ ...room, ceiling: 50 }, spec)).toEqual(["height-range"]);
    expect(codes({ ...room, depth: NaN }, spec)).toEqual(["not-integer"]);
  });

  it("wall-to-wall: warns when the wardrobe cannot be pushed in, refuses only what is wider than the place", () => {
    const wall: RoomInput = { ...room, mount: "wall-to-wall" };
    const at = (width: number) => {
      const { errors, warnings } = checkFit(wall, { ...fitToRoom(wall), width });
      return [errors.map((e) => e.code), warnings.map((w) => w.code)];
    };
    expect(at(1830)).toEqual([[], ["preliminary"]]);
    expect(at(1831)).toEqual([[], ["exceeds-room", "preliminary"]]);
    expect(at(1840)).toEqual([[], ["exceeds-room", "preliminary"]]);
    expect(at(1841)).toEqual([["exceeds-room"], ["preliminary"]]);
  });

  it("wall-to-wall is preliminary and need not be tilted", () => {
    const wall: RoomInput = { ...room, mount: "wall-to-wall" };
    const result = checkFit(wall, fitToRoom(wall));
    expect(result.errors).toEqual([]);
    expect(result.warnings.map((w) => w.code)).toEqual(["preliminary"]);
    expect(checkFit(room, spec).warnings).toEqual([]);
  });
});
