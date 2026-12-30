import { beforeEach, describe, expect, it, vi } from "vitest";
import { KIND_LIMITS, LIMITS, type Design, type WardrobeSpec } from "@/lib/contracts";
import { buildFurniture, defaultSpec } from "@/lib/engine";
import { parseDraft } from "@/features/configurator/logic/draft";
import { readMm, readSize } from "./number";
import { checkPlace } from "./order";
import { MAX_PROJECTS, loadProjects, loadWork, newProject, saveProjects, saveWork, usable } from "./store";

describe("typed sizes", () => {
  it.each([
    ["1800", 1800], ["1 800", 1800], ["1800 mm", 1800], ["180", 1800], ["180 sm", 1800], ["1,8", 1800], ["1,8 m", 1800], ["1 metr 80", 1800], ["18000", 1800],
    // Not a likely unit: the engine explains the limit.
    ["9000", 9000], ["12", 12],
    ["", null], ["keng", null], ["-5", -5],
  ])("wardrobe width %j is %j", (raw, mm) => expect(readSize(raw, LIMITS.width)).toBe(mm));
  it("knows the limits of the kind", () => {
    expect(readSize("350", KIND_LIMITS.chest.width)).toBe(350);
    expect(readSize("20 sm", KIND_LIMITS.bookcase.depth)).toBe(200);
    expect(readSize("90", KIND_LIMITS.chest.height)).toBe(900);
    // Not 350 mm: the zero is not one too many.
    expect(readSize("3500", KIND_LIMITS.chest.width)).toBe(3500);
  });
  it("reads plain numbers inside the furniture", () => {
    expect([readMm("351"), readMm(" 1 086 mm"), readMm("1,5"), readMm("abc")]).toEqual([351, 1086, null, null]);
  });
});

describe("what the browser keeps", () => {
  const design: Design = { spec: defaultSpec("wardrobe"), selection: { tier: "medium", variant: 1 } };
  let box: Map<string, string>;
  beforeEach(() => {
    box = new Map();
    vi.stubGlobal("window", { localStorage: { getItem: (key: string) => box.get(key) ?? null, setItem: (key: string, value: string) => void box.set(key, value), removeItem: (key: string) => void box.delete(key) } });
    vi.stubGlobal("localStorage", (window as Window).localStorage);
  });
  it("gives the work back, each kind on its own", () => {
    const chest: Design = { spec: defaultSpec("chest"), selection: { tier: "economy", variant: 1 } };
    expect(saveWork(design, "loft")).toBe(true);
    expect(saveWork(chest, "night")).toBe(true);
    expect(loadWork("wardrobe")).toEqual({ work: design, room: "loft" });
    expect(loadWork("chest")).toEqual({ work: chest, room: "night" });
    expect(loadWork("desk").work).toBeNull();
  });
  it("survives damaged data and refuses what cannot be built", () => {
    saveWork(design, "loft");
    for (const key of box.keys()) box.set(key, "{oops");
    expect(loadWork("wardrobe").work).toBeNull();
    expect(usable({ ...design, spec: { ...design.spec, width: 60 } }, "wardrobe")).toBeNull();
    expect(usable(design, "chest")).toBeNull();
  });
  it("keeps variants and says when there is no room", () => {
    const list = Array.from({ length: MAX_PROJECTS }, (_, i) => newProject(`Variant ${i + 1}`, design));
    expect(saveProjects(list)).toBe(true);
    expect(loadProjects()).toEqual(list);
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => { throw new Error("full"); } });
    vi.stubGlobal("window", { localStorage });
    expect(saveProjects(list)).toBe(false);
  });
});

describe("the place at home", () => {
  const measured = (width: string, height: string, depth = "700", ceiling = "2700") =>
    parseDraft(JSON.stringify({ widths: [width, width, width], heights: [height, height, height], depth, ceiling }));
  const spec = defaultSpec("wardrobe") as WardrobeSpec;

  it("waits until everything is measured", () => {
    expect(checkPlace(measured("", "2400"), spec).room).toBeNull();
  });
  it("is content when the furniture goes in", () => {
    expect(checkPlace(measured("1860", "2400"), spec)).toMatchObject({ errors: [], fixed: null, filled: null });
  });
  it("offers the nearest size that goes in and can be built", () => {
    const place = checkPlace(measured("1500", "2100"), spec);
    expect(place.errors.length).toBeGreaterThan(0);
    expect(place.fixed!.width).toBeLessThanOrEqual(1500);
    expect(place.fixed!.height).toBeLessThanOrEqual(2100);
    expect(buildFurniture(place.fixed!).ok).toBe(true);
    expect(checkPlace(measured("1500", "2100"), place.fixed!)).toMatchObject({ errors: [], fixed: null });
  });
  it("offers to fill a much wider place", () => {
    const { filled } = checkPlace(measured("2400", "2400"), spec);
    expect(filled!.width).toBeGreaterThan(2300);
    expect(buildFurniture(filled!).ok).toBe(true);
  });
  it.each(["chest", "bookcase", "kitchen", "desk", "tv", "walk-in"] as const)("works for %s", (kind) => {
    const other = defaultSpec(kind);
    const narrow = checkPlace(measured(String(other.width - 150), "2600"), other);
    expect(narrow.fixed!.width).toBeLessThanOrEqual(other.width - 150);
    expect(buildFurniture(narrow.fixed!).ok).toBe(true);
  });
  it("offers nothing when nothing goes in", () => {
    expect(checkPlace(measured("450", "2400"), defaultSpec("kitchen"))).toMatchObject({ fixed: null });
  });
});
