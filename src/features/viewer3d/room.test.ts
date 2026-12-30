import { describe, expect, it } from "vitest";
import { FURNITURE_KINDS } from "@/lib/contracts";
import { buildFurniture, defaultSpec } from "@/lib/engine";
import { handleBars } from "./room-furniture-handles";
import { blocksOf, fitCamera, frameOf, roomAround, topOf } from "./room-shape";
import { openCells } from "./room-things";

const build = (kind: (typeof FURNITURE_KINDS)[number]) => buildFurniture(defaultSpec(kind));

describe("fitCamera", () => {
  const cases = FURNITURE_KINDS.flatMap((kind) => [
    { kind, width: 1000, height: 780, inset: { top: 92, right: 24, bottom: 84, left: 24 }, yaw: -0.35, pitch: 0.06 },
    { kind, width: 390, height: 363, inset: { top: 58, right: 0, bottom: 26, left: 0 }, yaw: 0, pitch: 0 },
  ]);
  it.each(cases)("$kind at $width px stays between the covered edges", ({ kind, width, height, inset, yaw, pitch }) => {
    const frame = frameOf(build(kind), { x: 200, top: 20, bottom: 300 });
    const fov = 30;
    const { position, target } = fitCamera(frame, { yaw, pitch, fov, width, height, inset });
    const forward = [0, 1, 2].map((i) => target[i]! - position[i]!);
    const length = Math.hypot(...forward);
    const f = forward.map((v) => v / length);
    const right = [-f[2]!, 0, f[0]!].map((v) => v / Math.hypot(f[0]!, f[2]!));
    const up = [right[1]! * f[2]! - right[2]! * f[1]!, right[2]! * f[0]! - right[0]! * f[2]!, right[0]! * f[1]! - right[1]! * f[0]!];
    const focal = height / 2 / Math.tan((fov * Math.PI) / 360);
    for (let i = 0; i < 8; i++) {
      const corner = [0, 1, 2].map((axis) => ((i >> axis) & 1 ? frame.max : frame.min)[axis as 0 | 1 | 2] - position[axis]!);
      const dot = (v: number[]) => corner[0]! * v[0]! + corner[1]! * v[1]! + corner[2]! * v[2]!;
      const x = width / 2 + (dot(right) / dot(f)) * focal;
      const y = height / 2 - (dot(up) / dot(f)) * focal;
      expect(x).toBeGreaterThan(inset.left - 4);
      expect(x).toBeLessThan(width - inset.right + 4);
      expect(y).toBeGreaterThan(inset.top - 4);
      expect(y).toBeLessThan(height - inset.bottom + 4);
    }
  });
});

describe("the room", () => {
  it.each(FURNITURE_KINDS)("is higher than the %s and everything over it", (kind) => {
    const made = build(kind);
    expect(roomAround(made).height).toBeGreaterThan(topOf(made));
  });
  it("sees the free wall over a worktop, but one body in a wardrobe", () => {
    expect(blocksOf(build("wardrobe"))).toHaveLength(1);
    const [low, high] = blocksOf(build("kitchen"));
    expect(low!.y + low!.h).toBeLessThan(high!.y);
  });
});

describe("things and handles", () => {
  it.each(FURNITURE_KINDS)("%s: open places are inside the furniture and empty", (kind) => {
    const made = build(kind);
    for (const cell of openCells(made)) {
      const [x, y] = [cell.x + cell.w / 2, cell.y + cell.h / 2];
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(made.spec.width);
      const solid = made.parts.filter((p) => p.role !== "back" && p.name !== "door" && x > p.x && x < p.x + p.w && y > p.y && y < p.y + p.h && cell.z + 20 > p.z && cell.z + 20 < p.z + p.d);
      expect(solid.map((p) => p.id)).toEqual([]);
    }
  });
  it.each(FURNITURE_KINDS)("%s: every handle sits on its own front", (kind) => {
    const made = build(kind);
    for (const { partId, box } of handleBars(made)) {
      const part = made.parts.find((p) => p.id === partId)!;
      expect(box.x).toBeGreaterThanOrEqual(part.x);
      expect(box.x + box.w).toBeLessThanOrEqual(part.x + part.w);
      expect(box.y).toBeGreaterThanOrEqual(part.y);
      expect(box.y + box.h).toBeLessThanOrEqual(part.y + part.h);
    }
  });
});
