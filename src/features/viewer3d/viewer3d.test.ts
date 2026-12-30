import { Box3, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { buildFurniture, defaultSpec } from "@/lib/engine";
import { boardGeometry } from "./boards";
import { swatchScene, SHAPES } from "@/lib/scene";
import { MATERIALS, TIERS, variantSchema, type MaterialId } from "@/lib/contracts";
import { hardwareGroups } from "./hardware";
import { handleFinish, piecesOf } from "./pieces";

describe("boardGeometry", () => {
  it.each([
    { id: "side-1", w: 16, h: 2300, d: 579, grain: "y" },
    { id: "back-1", w: 1464, h: 2220, d: 3, grain: "y" },
    { id: "shelf-1", w: 712, h: 16, d: 559, grain: "x" },
  ] as const)("$id has its exact size, faces outwards and is closed", (part) => {
    const geometry = boardGeometry(part);
    const size = new Box3().setFromBufferAttribute(geometry.getAttribute("position") as never).getSize(new Vector3());
    expect(size.x).toBeCloseTo(part.w, 3);
    expect(size.y).toBeCloseTo(part.h, 3);
    expect(size.z).toBeCloseTo(part.d, 3);
    const index = geometry.index!;
    expect(index.count / 3).toBe(44);
    // Every edge is shared by two triangles running in opposite directions.
    const edges = new Set<string>();
    for (let i = 0; i < index.count; i += 3) {
      const t = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      for (const k of [0, 1, 2]) {
        const edge = `${t[k]}-${t[(k + 1) % 3]}`;
        expect(edges.has(edge)).toBe(false);
        edges.add(edge);
      }
    }
    for (const edge of edges) expect(edges.has(edge.split("-").reverse().join("-"))).toBe(true);
  });
});

describe("piecesOf", () => {
  it("draws every part once, in the material and number of the table", () => {
    const build = buildFurniture(defaultSpec("wardrobe"));
    const pieces = piecesOf(build, { tier: "medium", variant: 1 });
    expect(pieces.map((piece) => piece.part.id)).toEqual(build.parts.map((part) => part.id));
    expect(pieces.find((piece) => piece.part.name === "rail")!.finish).toBe("metal-light");
    expect(pieces.find((piece) => piece.part.name === "door")!.finish).toBe("mdf-film-matte");
  });
});

describe("handles", () => {
  it.each((Object.keys(MATERIALS) as MaterialId[]).filter((id) => id !== "mirror"))("on %s have the colour of the rendered picture", (finish) => {
    const handle = swatchScene({ id: "x", finish, shape: SHAPES.square }).fittings.find((item) => item.type === "handle");
    if (handle) expect(handleFinish(finish)).toBe(handle.finish);
  });
  it("go by their own front: with mirror doors the drawers keep theirs", () => {
    const build = buildFurniture(defaultSpec("wardrobe"));
    for (const tier of TIERS)
      for (const { value: variant } of variantSchema.options) {
        const selection = { tier, variant };
        const fronts = new Map(piecesOf(build, selection).map(({ part, finish }) => [part.id, finish]));
        const wanted = build.hardwareItems.filter((item) => item.type === "handle").flatMap((item) => item.places.map(({ id, joins }) => [id, handleFinish(joins.flatMap((a) => (a.kind === "part" ? [fronts.get(a.id)] : []))[0])] as const));
        const drawn = new Map(hardwareGroups(build, selection, { lite: true }).filter(({ type }) => type === "handle").flatMap(({ finish, copies }) => copies.map(({ placeId }) => [placeId, finish] as const)));
        expect(wanted.length).toBeGreaterThan(0);
        for (const [id, finish] of wanted) expect(drawn.get(id)).toBe(finish);
      }
  });
});
