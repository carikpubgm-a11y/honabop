import { describe, expect, it } from "vitest";
import { FURNITURE_KINDS, type Design } from "@/lib/contracts";
import { defaultSpec } from "@/lib/engine";
import { planSchema, type Plan } from "@/lib/projects";
import { TURNS, blanketOf, bodiesOf, builtOf, fromFront, itemRect, pillowsOf, right, bottom, toFront, type Rect, type Turn } from "./geometry";
import { PASSAGE_MM, frontProblem, problemsOf } from "./issues";
import { addItem, addOpening, addTaken, doorSides, gapsOf, moveTo, nudge, rectIn, replaceDesign, resizeRoom, setGap, setOpening, settle, snap, stepped, turnRound, turnTo } from "./place";
import { reachable, widestWays, type Edge } from "./reach";
import { emptyPlan, samplePlan } from "./start";

/** Always the same numbers. */
function random(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const designs: Design[] = FURNITURE_KINDS.flatMap((kind) => [
  { spec: defaultSpec(kind), selection: { tier: "economy", variant: 2 } as const },
  { spec: defaultSpec(kind, { width: 1000 }), selection: { tier: "medium", variant: 1 } as const },
]);
const bare = (width = 4000, length = 5000): Plan => ({ ...emptyPlan("Sinov"), width, length, openings: [] });
const withItems = (plan: Plan, list: { design: Design; x: number; y: number; turn: Turn }[]): Plan => ({
  ...plan,
  items: list.map(({ design, ...at }, i) => ({ ...design, ...at, id: `i${i}`, name: `Mebel ${i}` })),
});
const codes = (plan: Plan) => problemsOf(plan).map(({ code }) => code);

describe("geometry", () => {
  it("turns there and back", () => {
    const frame: Rect = { x: 130, y: 70, w: 900, h: 400 };
    for (const turn of TURNS) {
      const inner: Rect = { x: 11, y: 23, w: 100, h: 50 };
      expect(toFront(frame, turn, fromFront(frame, turn, inner))).toEqual(inner);
    }
  });

  it("finds every overlap and everything outside in 10 000 random rooms", () => {
    const next = random(7);
    const pick = (max: number) => Math.floor(next() * max);
    let [overlaps, outsides, clean] = [0, 0, 0];
    for (let n = 0; n < 10_000; n++) {
      const plan = withItems(
        bare(2000 + pick(6000), 2000 + pick(6000)),
        Array.from({ length: 2 + pick(3) }, () => ({ design: designs[pick(designs.length)]!, x: pick(8000), y: pick(8000), turn: TURNS[pick(4)]! })),
      );
      // Board by board, in the room, without any of the rectangles of the page.
      const solids = plan.items.map((item) => {
        const { parts, spec } = builtOf(item);
        const angle = (item.turn * Math.PI) / 180;
        const [cos, sin] = [Math.round(Math.cos(angle)), Math.round(Math.sin(angle))];
        const [halfW, halfD] = [spec.width / 2, spec.depth / 2];
        const points = parts.flatMap((p) => [[p.x, p.z], [p.x + p.w, p.z + p.d]]).map(([x, z]) => {
          const [dx, dy] = [x! - halfW, z! - halfD];
          return [dx * cos - dy * sin, dx * sin + dy * cos] as const;
        });
        const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
        // The contract keeps a whole middle: an odd side starts half a millimetre later.
        const from = { x: Math.ceil(item.x + Math.min(...xs)), y: Math.ceil(item.y + Math.min(...ys)) };
        return { ...from, w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
      });
      const expected = { overlap: 0, outside: 0 };
      solids.forEach((a, i) => {
        if (a.x < 0 || a.y < 0 || a.x + a.w > plan.width || a.y + a.h > plan.length) expected.outside++;
        for (const b of solids.slice(i + 1)) if (Math.abs(2 * a.x + a.w - 2 * b.x - b.w) < a.w + b.w && Math.abs(2 * a.y + a.h - 2 * b.y - b.h) < a.h + b.h) expected.overlap++;
      });
      const found = problemsOf(plan, { ways: false });
      const count = (code: string) => found.filter((problem) => problem.code === code).length;
      if (count("overlap") !== expected.overlap || count("outside") !== expected.outside) throw new Error(`room ${n}: ${JSON.stringify({ expected, plan: plan.items.map(({ x, y, turn }) => ({ x, y, turn })) })}`);
      overlaps += expected.overlap;
      outsides += expected.outside;
      if (expected.overlap + expected.outside === 0) clean++;
    }
    // Both answers were really tried.
    expect(Math.min(overlaps, outsides, clean)).toBeGreaterThan(300);
  });
});

describe("the way to a piece", () => {
  const room: Rect = { x: 0, y: 0, w: 3000, h: 3000 };
  const door: Edge = { axis: "x", from: 1000, to: 1800, at: 3000, out: -1 };
  it("is exact to the millimetre", () => {
    // A wall of things across the room with one gap in it.
    for (const gap of [599, 600, 601, 455]) {
      const things = [{ x: 0, y: 1400, w: 1200, h: 200 }, { x: 1200 + gap, y: 1400, w: 1800 - gap, h: 200 }];
      const goal: Edge[] = [{ axis: "x", from: 500, to: 1500, at: 0, out: 1 }];
      expect(widestWays(room, things, [door], [goal], PASSAGE_MM)).toEqual([Math.min(gap, 600)]);
    }
  });
  it("agrees with a walk over a fine grid in 400 random rooms", () => {
    const next = random(3);
    const step = 20;
    let blocked = 0;
    for (let n = 0; n < 400; n++) {
      const things = Array.from({ length: 5 }, () => {
        const [w, h] = [200 + step * Math.floor(next() * 80), 200 + step * Math.floor(next() * 40)];
        return { x: step * Math.floor((next() * (3000 - w)) / step), y: step * Math.floor((next() * (2300 - h)) / step), w, h };
      });
      const goal: Edge[] = [{ axis: "x", from: 0, to: 3000, at: 0, out: 1 }];
      // The middle of a 600 mm person on every 20 mm; all edges lie on the same 20 mm, so nothing is missed.
      const size = 3000 / step + 1;
      const open = (c: number, r: number) => {
        const [x, y] = [c * step, r * step];
        return x >= 300 && y >= 300 && x <= 2700 && y <= 2700 && things.every((t) => x <= t.x - 300 || x >= right(t) + 300 || y <= t.y - 300 || y >= bottom(t) + 300);
      };
      const seen = new Set<number>();
      const queue: [number, number][] = [];
      for (let c = 1300 / step; c <= 1500 / step; c++) if (open(c, 2700 / step)) queue.push([c, 2700 / step]);
      queue.forEach(([c, r]) => seen.add(r * size + c));
      let arrived = false;
      while (queue.length) {
        const [c, r] = queue.pop()!;
        if (r * step === 300) arrived = true;
        for (const [a, b] of [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]] as const)
          if (open(a, b) && !seen.has(b * size + a)) {
            seen.add(b * size + a);
            queue.push([a, b]);
          }
      }
      expect(reachable(room, things, [door], [goal], 600)[0], `room ${n} ${JSON.stringify(things)}`).toBe(arrived);
      if (!arrived) blocked++;
    }
    expect(blocked).toBeGreaterThan(40);
    expect(blocked).toBeLessThan(360);
  });
});

describe("what is wrong and where", () => {
  const wardrobe: Design = { spec: defaultSpec("wardrobe"), selection: { tier: "economy", variant: 2 } };
  const chest: Design = { spec: defaultSpec("chest"), selection: { tier: "economy", variant: 2 } };

  it("says nothing about a good room", () => {
    expect(problemsOf(samplePlan("Namuna"))).toEqual([]);
  });
  it("tells a leaf from the corner it does not reach", () => {
    // Door on the near wall, 800 wide, hinge at its left end: at x 3000 when looked at from the room.
    const plan = { ...bare(4000, 4000), openings: [{ id: "d", kind: "door" as const, wall: 2, offset: 1000, width: 800, height: 2000, sill: 0, swing: "left" as const }] };
    const box = (x: number, y: number) => ({ ...plan, taken: [{ id: "t", name: "Quti", x: x + 100, y: y + 100, width: 200, depth: 200, height: 400 }] });
    expect(codes(box(2500, 3500))).toContain("door");
    // The far corner of the square: 780 and 780 mm from the hinge.
    expect(codes(box(2210, 3210))).not.toContain("door");
    expect(codes({ ...box(2210, 3210), openings: [{ ...plan.openings[0]!, swing: "right" }] })).toContain("door");
  });
  it("window: a tall wardrobe covers it, a chest under the sill does not", () => {
    const plan = { ...bare(), openings: [{ id: "w", kind: "window" as const, wall: 0, offset: 1000, width: 1500, height: 1400, sill: 900 }] };
    const at = (design: Design) => withItems(plan, [{ design, x: 1000, y: 300, turn: 0 }]);
    expect(problemsOf(at(wardrobe))).toMatchObject([{ code: "window", has: 900, needs: 1500 }]);
    expect(codes(at(chest))).toEqual([]);
    // A kitchen covers it with its upper row only.
    expect(codes(at({ spec: defaultSpec("kitchen", { width: 1800, height: 870 }), selection: { tier: "economy", variant: 1 } }))).toEqual([]);
    expect(codes(at({ spec: defaultSpec("kitchen", { width: 1800 }), selection: { tier: "economy", variant: 1 } }))).toEqual(["window"]);
  });
  it("front: a door of the wardrobe needs its own width", () => {
    const plan = withItems(bare(4000, 1000), [{ design: wardrobe, x: 900, y: 300, turn: 0 }]);
    const [problem] = problemsOf(plan);
    const widest = Math.max(...builtOf(wardrobe).parts.filter((p) => p.name === "door").map((p) => p.w));
    expect(problem).toMatchObject({ code: "front", has: 400, needs: widest });
    expect(frontProblem({ ...plan, length: 600 + widest }, bodiesOf(plan)[0]!, [])).toBeNull();
    expect(frontProblem({ ...plan, length: 599 + widest }, bodiesOf(plan)[0]!, [])).not.toBeNull();
  });
  it("ceiling: the engine's own words", () => {
    const [problem] = problemsOf({ ...withItems(bare(), [{ design: wardrobe, x: 900, y: 300, turn: 0 }]), height: 2310 });
    expect(problem).toMatchObject({ code: "too-high", level: "error" });
    expect(problem!.text).toBeTruthy();
  });
  it("passage: shows the gap itself", () => {
    const plan = { ...bare(3000, 4000), openings: [{ id: "d", kind: "door" as const, wall: 2, offset: 1100, width: 800, height: 2000, sill: 0, swing: "out" as const }] };
    const beds = { ...plan, taken: [
      { id: "a", name: "A", x: 600, y: 2000, width: 1200, depth: 400, height: 500 },
      { id: "b", name: "B", x: 2325, y: 2000, width: 1350, depth: 400, height: 500 },
    ] };
    const full = withItems(beds, [{ design: chest, x: 1500, y: 225, turn: 0 }]);
    expect(problemsOf(full)).toEqual([{ code: "passage", level: "warning", bodies: ["i0"], area: { x: 1200, y: 1800, w: 450, h: 400 }, has: 450, needs: 600, mover: "a" }]);
  });
});

describe("one way to move", () => {
  const start = () => {
    const added = addItem(bare(), "Komod", { spec: defaultSpec("chest"), selection: { tier: "economy", variant: 2 } })!;
    return { plan: moveTo(turnTo(added.plan, added.id, 0), added.id, { x: 400, y: 0 }), id: added.id };
  };
  it("finger, keys and a number end in the same place", () => {
    const { plan, id } = start();
    const dragged = moveTo(plan, id, snap(plan, id, { x: 903, y: 4 }, 60));
    let keyed = plan;
    for (let i = 0; i < 5; i++) keyed = nudge(keyed, id, 100, 0);
    const typed = setGap(plan, id, "left", 900);
    expect(keyed).toEqual(dragged);
    expect(typed).toEqual(dragged);
    expect(gapsOf(dragged, id).left).toBe(900);
  });
  it("keys leave a wall the finger would stick to", () => {
    const { plan, id } = start();
    expect(gapsOf(nudge(plan, id, 0, 10), id).up).toBe(10);
    expect(snap(plan, id, { x: 400, y: 10 }, 60).y).toBe(0);
    expect(stepped(1443, -10)).toBe(1440);
    expect(stepped(1443, 10)).toBe(1450);
  });
  it("never leaves the room, whatever is asked", () => {
    const { plan, id } = start();
    const next = random(5);
    for (let i = 0; i < 500; i++) {
      const moved = moveTo(i % 3 === 0 ? turnRound(plan, id) : plan, id, { x: next() * 12_000 - 4000, y: next() * 12_000 - 4000 });
      expect(problemsOf(moved)).not.toContainEqual(expect.objectContaining({ code: "outside" }));
    }
  });
  it("a wall that moves takes along what stands against it", () => {
    const { plan, id } = start();
    const atRight = moveTo(turnTo(plan, id, 90), id, { x: 99_999, y: 500 });
    expect(gapsOf(atRight, id).right).toBe(0);
    expect(gapsOf(resizeRoom(atRight, "width", 3333), id)).toMatchObject({ right: 0, up: 500 });
  });
  it("finds a free place for a new piece and for one in the way", () => {
    let plan: Plan = emptyPlan("Sinov");
    for (const design of designs.slice(0, 8).filter(({ spec }) => spec.width <= 1800)) {
      const added = addItem(plan, "Mebel", design)!;
      plan = added.plan;
    }
    const bed = addTaken(emptyPlan("Sinov"), "Karavot", { width: 1600, depth: 2000, height: 500 })!;
    expect(problemsOf(bed.plan)).toEqual([]);
    const messy = moveTo(samplePlan("Namuna"), samplePlan("Namuna").items[0]?.id ?? "", { x: 0, y: 0 });
    const first = messy.items[0]!;
    const onDesk = { ...messy, items: messy.items.map((one) => (one.id === first.id ? { ...one, x: 3500, y: 700 } : one)) };
    expect(codes(onDesk)).not.toEqual([]);
    expect(problemsOf(settle(onDesk, first.id)).filter(({ level }) => level === "error")).toEqual([]);
  });
  it("comes back from the constructor with its back and its left end in place", () => {
    const { plan, id } = start();
    const wider: Design = { spec: defaultSpec("chest", { width: 1500 }), selection: { tier: "premium", variant: 1 } };
    for (const turn of TURNS) {
      const before = moveTo(turnTo(plan, id, turn), id, { x: 1500, y: 1700 });
      const rect = itemRect(before.items[0]!);
      const after = itemRect(replaceDesign(before, id, wider).items[0]!);
      const seen = toFront(rect, turn, after);
      expect(seen).toEqual({ x: 0, y: 0, w: 1500, h: wider.spec.depth });
    }
  });
});

describe("doors and windows", () => {
  it("stay on the wall and off each other", () => {
    let plan = bare(3000, 3000);
    for (let i = 0; i < 6; i++) plan = addOpening(plan, i % 2 ? "door" : "window")!.plan;
    expect(codes(plan).filter((code) => code === "openings")).toEqual([]);
    const next = random(9);
    for (let i = 0; i < 400; i++) {
      const one = plan.openings[Math.floor(next() * plan.openings.length)]!;
      plan = setOpening(plan, one.id, { wall: Math.floor(next() * 4), offset: Math.floor(next() * 4000) - 500, width: 400 + Math.floor(next() * 900) });
      expect(codes(plan)).not.toContain("openings");
      expect(planSchema.safeParse(plan).success).toBe(true);
    }
  });
});

describe("a door that opens into the room", () => {
  const plan = samplePlan("Namuna");
  const desk = plan.items[1]!.id;
  it("ends the free space beside a piece, and a typed number is measured from it", () => {
    // The wall is 1500 away, the open leaf 500.
    expect(gapsOf(plan, desk).right).toBe(500);
    expect(doorSides(plan, desk)).toEqual(["right"]);
    const near = setGap(plan, desk, "right", 120);
    expect(gapsOf(near, desk)).toMatchObject({ right: 120, down: 0 });
    expect(rectIn(near, desk)!.x - rectIn(plan, desk)!.x).toBe(380);
    expect(problemsOf(near).some(({ code }) => code === "door")).toBe(false);
    // Where the leaf does not reach, the wall counts again.
    expect(doorSides(moveTo(plan, desk, { x: 1500, y: 1900 }), desk)).toEqual([]);
  });
  it("says how far the piece in its way has to go, and that is enough", () => {
    const blocked = nudge(plan, desk, 1100, 0);
    const problem = problemsOf(blocked).find(({ code }) => code === "door")!;
    expect(problem.shift).toEqual({ side: "left", by: 600 });
    expect(problemsOf(nudge(blocked, desk, -600, 0)).some(({ code }) => code === "door")).toBe(false);
    expect(problemsOf(nudge(blocked, desk, -590, 0)).some(({ code }) => code === "door")).toBe(true);
  });
});

describe("a bed from above", () => {
  const plan = { width: 4200, length: 3400 } as Plan;
  const ends = (rect: Rect) => pillowsOf(plan, rect).map(({ x, y, w, h }) => ({ x: x - rect.x, y: y - rect.y, inside: x + w <= right(rect) && y + h <= bottom(rect) }));
  it("has its pillows at the wall it stands at, inside of it", () => {
    const top = ends({ x: 1000, y: 0, w: 1600, h: 2000 });
    expect(top).toHaveLength(2);
    expect(top.every(({ y, inside }) => y === 90 && inside)).toBe(true);
    expect(ends({ x: 1000, y: 1400, w: 1600, h: 2000 }).every(({ y, inside }) => y > 1000 && inside)).toBe(true);
    expect(ends({ x: 2200, y: 500, w: 2000, h: 900 })).toEqual([{ x: 2000 - 90 - 340, y: 90, inside: true }]);
    // In the middle of the room it does not turn round while it is being moved.
    expect(ends({ x: 1000, y: 1200, w: 1600, h: 2000 }).every(({ y }) => y === 90)).toBe(true);
    expect(ends({ x: 0, y: 0, w: 600, h: 600 })).toEqual([]);
  });
  it("has its blanket from the pillows to the other end", () => {
    const at = { x: 1000, y: 0, w: 1600, h: 2000 };
    const { cover, fold } = blanketOf(plan, at)!;
    const pillow = pillowsOf(plan, at)[0]!;
    expect(cover.y).toBeGreaterThan(bottom(pillow));
    expect(bottom(cover)).toBe(bottom(at));
    expect(fold.y).toBe(cover.y);
    const other = { x: 1000, y: 1400, w: 1600, h: 2000 };
    const turned = blanketOf(plan, other)!;
    expect(turned.cover.y).toBe(other.y);
    expect(bottom(turned.cover)).toBeLessThan(pillowsOf(plan, other)[0]!.y);
    expect(bottom(turned.fold)).toBe(bottom(turned.cover));
    expect(blanketOf(plan, { x: 0, y: 0, w: 600, h: 600 })).toBeNull();
  });
});
