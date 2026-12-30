import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PICTURES } from "@/features/viewer3d/surfaces";
import { FURNITURE_KINDS, VARIANTS, type Design, type TierSelection } from "@/lib/contracts";
import { appliancesOf, buildFurniture, defaultSpec, specForSelection } from "@/lib/engine";
import { decodeDesign } from "@/lib/share";
import { writeGlb } from "./glb";
import { sceneViewerUrl } from "./launch";
import { arModel, arPictureUrl } from "./model";

const TIERS = Object.entries(VARIANTS).flatMap(([tier, variants]) => Object.keys(variants).map((variant) => ({ tier, variant: Number(variant) }) as TierSelection));
const cases = FURNITURE_KINDS.flatMap((kind) => TIERS.map((selection) => ({ kind, selection, name: `${kind} ${selection.tier} ${selection.variant}` })));
const model = (kind: (typeof FURNITURE_KINDS)[number], selection: TierSelection) => {
  const spec = defaultSpec(kind);
  const build = buildFurniture(specForSelection(spec, selection));
  return { spec, build, meshes: arModel(build, selection) };
};

describe("the model for the camera", () => {
  it.each(cases)("$name has its real size and stands on the floor", ({ kind, selection }) => {
    const { build, meshes } = model(kind, selection);
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (const { geometry } of meshes) {
      geometry.computeBoundingBox();
      const { min: a, max: b } = geometry.boundingBox!;
      [a.x, a.y, a.z].forEach((v, i) => (min[i] = Math.min(min[i]!, v)));
      [b.x, b.y, b.z].forEach((v, i) => (max[i] = Math.max(max[i]!, v)));
    }
    const { width } = build.spec;
    // Boards, and the screen or hood that stands over them. Only a tap reaches higher.
    const left = Math.min(...build.parts.map((p) => p.x));
    const right = Math.max(...build.parts.map((p) => p.x + p.w));
    const top = Math.max(...[...build.parts, ...appliancesOf(build)].map((p) => p.y + p.h));
    expect(min[0]).toBeCloseTo((left - width / 2) / 1000, 3);
    expect(max[0]).toBeCloseTo((right - width / 2) / 1000, 3);
    expect(max[1]).toBeGreaterThanOrEqual(top / 1000 - 0.001);
    expect(max[1]).toBeLessThan(top / 1000 + 0.45);
    expect(min[1]).toBeGreaterThan(-0.002);
    expect(min[2]).toBeGreaterThan(-0.002);
  });

  // https://developers.google.com/ar/develop/scene-viewer
  it.each(cases)("$name stays within what Android asks for", ({ kind, selection }) => {
    const { meshes } = model(kind, selection);
    expect(meshes.length).toBeLessThanOrEqual(10);
    expect(meshes.filter(({ opacity }) => opacity < 1).length).toBeLessThanOrEqual(2);
    expect(meshes.reduce((sum, { geometry }) => sum + geometry.getAttribute("position").count / 3, 0)).toBeLessThan(50_000);
  });

  it("finds its pictures in public", () => {
    for (const { file } of Object.values(PICTURES)) expect(existsSync(path.join(process.cwd(), "public", arPictureUrl(file))), file).toBe(true);
  });
});

describe("writeGlb", () => {
  it("writes a file whose lengths agree", () => {
    const { meshes } = model("wardrobe", { tier: "economy", variant: 2 });
    const file = writeGlb(meshes, new Map());
    const view = new DataView(file.buffer);
    expect(view.getUint32(0, true)).toBe(0x46546c67);
    expect(view.getUint32(8, true)).toBe(file.byteLength);
    const text = view.getUint32(12, true);
    const json = JSON.parse(new TextDecoder().decode(file.subarray(20, 20 + text)));
    expect(view.getUint32(20 + text, true)).toBe(json.buffers[0].byteLength);
    expect(20 + text + 8 + json.buffers[0].byteLength).toBe(file.byteLength);
    // A picture that is not there is not asked for.
    expect(json.textures).toBeUndefined();
  });
});

describe("sceneViewerUrl", () => {
  it("carries the same design in real size and a way back", () => {
    const design: Design = { spec: defaultSpec("kitchen"), selection: { tier: "economy", variant: 1 } };
    const url = sceneViewerUrl({ origin: "https://xonabop.uz", design, title: "Oshxona mebeli", back: "https://xonabop.uz/konstruktor/oshxona#xona-yoq" });
    const [head, tail] = url.split("#Intent;");
    const query = new URL(head!.replace("intent:", "https:")).searchParams;
    expect(query.get("resizable")).toBe("false");
    expect(query.get("title")).toBe("Oshxona mebeli");
    expect(head).not.toContain("+");
    const file = new URL(query.get("file")!);
    expect(file.pathname).toBe("/api/ar/mebel.glb");
    expect(decodeDesign(file.searchParams.get("d"))).toEqual(design);
    expect(tail).toContain("S.browser_fallback_url=https%3A%2F%2Fxonabop.uz%2Fkonstruktor%2Foshxona%23xona-yoq;end;");
  });
});
