import { describe, expect, it } from "vitest";
import type { FurnitureBuild } from "@/lib/contracts";
import { look, paintOrder, parallelView, solidOf } from "@/lib/drawing/view";
import { buildFurniture, defaultSpec, numberParts, readyKinds } from "@/lib/engine";
import { ANY_ORDER, seeded } from "@/lib/engine/testing";
import { explode } from "@/lib/explode";
import { assembly } from "@/lib/explode/assembly";
import { VIEW } from "@/lib/explode/parts";
import { labelsFor } from "./labels";
import type { World } from "./world";

const selection = { tier: "economy", variant: 1 } as const;
const random = seeded(4242);
const builds: FurnitureBuild[] = readyKinds.map((kind) => buildFurniture(defaultSpec(kind)));
for (const kind of readyKinds)
  for (let made = 0; made < 30; ) {
    const build = buildFurniture(ANY_ORDER[kind](random));
    if (build.ok) made = builds.push(build) && made + 1;
  }

/** The stage without a graphics card: seen from far away, everything fits. */
function stage(build: FurnitureBuild, width: number, height: number, { min, max } = explode(build).bounds) {
  const plan = explode(build);
  const flat = parallelView(VIEW.yaw, VIEW.pitch, 1);
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => flat.project([i & 1 ? max[0] : min[0], i & 2 ? max[1] : min[1], i & 4 ? max[2] : min[2]]));
  const [xs, ys] = [corners.map((c) => c[0]), corners.map((c) => c[1])];
  const [x0, y0, w, h] = [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
  const scale = Math.min((width - 40) / w, (height - 140) / h);
  const view = parallelView(VIEW.yaw, VIEW.pitch, scale);
  const eye = [Math.sin(VIEW.yaw) * Math.cos(VIEW.pitch), Math.sin(VIEW.pitch), Math.cos(VIEW.yaw) * Math.cos(VIEW.pitch)].map((v) => v * 1e6) as [number, number, number];
  const world = {
    project: (p) => {
      const [x, y] = view.project(p);
      return [x + 20 - x0 * scale, y + 84 - y0 * scale];
    },
    eye: () => eye,
    offset: (id) => plan.moves[id]?.offset ?? [0, 0, 0],
  } satisfies Pick<World, "project" | "eye" | "offset"> as unknown as World;
  return { world, area: { x: 6, y: 77, w: width - 24, h: height - 140 } };
}

const toLine = (p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) => {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const k = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - k * dx, p.y - a.y - k * dy);
};

describe("numbers over the 3D picture, over 200 orders", () => {
  it.each([
    [390, 422, 8],
    [976, 900, 22],
  ])("%i × %i: no line runs over another number, its dot or a part that is not its own", (width, height, few) => {
    let shown = 0;
    for (const build of builds) {
      const { world, area } = stage(build, width, height);
      const parts = numberParts(build, selection);
      const labels = labelsFor(world, { build, parts, extra: [], mode: "parts", step: false, chosen: null, few, area });
      const spec = JSON.stringify(build.spec);
      shown += labels.length;
      expect(labels.length, spec).toBeGreaterThanOrEqual(Math.min(parts.length, 3));
      const { order } = paintOrder(build.parts.map((p) => solidOf(p.id, p, world.offset(p.id)!)), { project: world.project, eye: { at: world.eye() } });
      const seen = look(order, area, 2);
      const at = (x: number, y: number) => seen.ids[seen.id[Math.floor((y - area.y) / 2) * seen.columns + Math.floor((x - area.x) / 2)]! - 1];
      for (const a of labels) {
        for (const b of labels) {
          if (a === b) continue;
          if (Math.hypot(a.x - b.x, a.y - b.y) < a.radius + b.radius) expect.fail(`${a.text} on ${b.text} ${spec}`);
          if (!a.target) continue;
          if (toLine(b, a, a.target) < b.radius) expect.fail(`${a.text} runs over ${b.text} ${spec}`);
          if (b.target && toLine(b.target, a, a.target) < 8) expect.fail(`${a.text} runs over the dot of ${b.text} ${spec}`);
        }
        if (!a.target) continue;
        const own = parts.find((row) => row.no === a.no)!.partIds;
        const length = Math.hypot(a.target.x - a.x, a.target.y - a.y);
        let wrong = 0;
        for (let k = 0; k < length; k++) {
          const there = at(a.x + ((a.target.x - a.x) * k) / length, a.y + ((a.target.y - a.y) * k) / length);
          if (there && !own.includes(there)) wrong++;
        }
        // 10 px, and what falls between the points that were looked at.
        if (wrong > 16) expect.fail(`${a.text} runs ${wrong} px over other parts ${spec}`);
      }
    }
    // Most of what may be shown is shown.
    expect(shown / builds.length).toBeGreaterThan(few === 8 ? 6 : 9);
  });
});

describe("numbers of a step", () => {
  // A number that is in the list of the step but not on the picture sends the reader looking for nothing.
  it.each([
    [390, 422],
    [976, 900],
  ])("%i × %i: every board and fastener of the list has one", (width, height) => {
    const missed: string[] = [];
    let total = 0;
    for (const build of builds.slice(0, readyKinds.length)) {
      const plan = explode(build);
      const parts = numberParts(build, selection);
      const kind = build.spec.kind ?? "wardrobe";
      const together = assembly(build, plan);
      for (const step of plan.steps) {
        // The camera goes only as far back as what is there asks for.
        const boxes = build.parts.flatMap((p) => {
          const o = together.at(p.id, step.no, 1);
          return o ? [{ min: [p.x + o[0], p.y + o[1], p.z + o[2]], max: [p.x + p.w + o[0], p.y + p.h + o[1], p.z + p.d + o[2]] }] : [];
        });
        if (step.partIds.length === 0)
          for (const { at, id } of build.hardwareItems.flatMap((item) => item.places)) {
            const o = step.hardware.some((line) => line.placeIds.includes(id)) ? together.at(id, step.no, 1) : null;
            const point = o && [at[0] + o[0], at[1] + o[1], at[2] + o[2]];
            if (point) boxes.push({ min: point, max: point });
          }
        const edge = (side: "min" | "max") => [0, 1, 2].map((i) => Math[side](...boxes.map((box) => box[side][i]!))) as [number, number, number];
        const { world, area } = stage(build, width, height, { min: edge("min"), max: edge("max") });
        const ids = new Set(step.partIds);
        const rows = parts.map((row) => ({ ...row, partIds: row.partIds.filter((id) => ids.has(id)) })).filter((row) => row.partIds.length > 0);
        const labels = labelsFor({ ...world, offset: (id) => together.at(id, step.no, 1) } as World, { build, parts: rows, extra: step.hardware, mode: "parts", step: true, chosen: null, few: 40, area });
        const shown = new Set(labels.map((label) => label.hardware ?? String(label.no)));
        const missing = [...rows.map((row) => String(row.no)), ...step.hardware.map(({ key }) => key)].filter((key) => !shown.has(key));
        if (missing.length > 0) missed.push(`${kind} ${width} step ${step.no}: ${missing.join(", ")}`);
        total += rows.length + step.hardware.length;
      }
    }
    expect(missed, `of ${total}`).toEqual([]);
  });
});
