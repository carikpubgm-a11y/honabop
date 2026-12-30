import { describe, expect, it } from "vitest";
import type { DeskSpec, RoomInput } from "@/lib/contracts";
import { checkFit } from "../index";
import { buildDesk } from "./desk";
import { kindSuite } from "./suite";

kindSuite("desk", { accepted: 9000 });

const base: DeskSpec = {
  kind: "desk", width: 1400, height: 750, depth: 650, left: "panel", right: "drawers", hutch: false, mount: "freestanding",
};

describe("desk", () => {
  it("leaves at least 500 mm for the knees, or says which width would", () => {
    const narrow = buildDesk({ ...base, width: 900, left: "drawers" });
    expect(narrow.ok).toBe(false);
    const width = Number(String(narrow.errors[0]?.fix).replace(/mm.*$/, "").replace(/\D/g, ""));
    expect(buildDesk({ ...base, width: width - 1, left: "drawers" }).ok).toBe(false);
    const { ok, sectionWidths } = buildDesk({ ...base, width, left: "drawers" });
    expect(ok).toBe(true);
    expect(Math.max(...sectionWidths)).toBeGreaterThanOrEqual(500);
  });

  it("a wide opening gets a support in the middle", () => {
    const posts = (width: number) => buildDesk({ ...base, width, right: "panel" }).parts.filter((p) => p.name === "divider").length;
    expect(posts(1400 + 32)).toBe(0);
    expect(posts(1400 + 33)).toBe(1);
  });

  it("the hutch stands on the top, is fixed to the wall and counts in the room", () => {
    const { parts, hardwareItems } = buildDesk({ ...base, hutch: true });
    expect(Math.max(...parts.map((p) => p.y + p.h))).toBe(750 + 600);
    expect(hardwareItems.some((i) => i.type === "wall-bracket")).toBe(true);
    const room: RoomInput = { widths: [2000, 2000, 2000], heights: [1300, 1300, 1300], depth: 700, ceiling: 2700, sections: ["shelves"], doors: false, mount: "freestanding" };
    expect(checkFit(room, base).errors).toEqual([]);
    expect(checkFit(room, { ...base, hutch: true }).errors.map((e) => e.field)).toEqual(["height"]);
  });
});
