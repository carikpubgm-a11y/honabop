import { describe, expect, it } from "vitest";
import type { SavedProject } from "@/lib/contracts";
import { formatNumber } from "@/lib/format";
import { MAX_PROJECTS } from "@/lib/projects";
import { KINDS, copied, counted, insideOf, putBack, rowsOf, sizeOf, startOf } from "./logic";

const AT = "2026-12-30T00:00:00.000Z";
const project = (id: string, i = 0): SavedProject => ({ id, name: `Mebel ${id}`, ...startOf(KINDS[i % KINDS.length]!), createdAt: AT, updatedAt: AT });
const three = ["a", "b", "c"].map(project);

describe("account", () => {
  it("puts a copy next to the original and stops at the limit", () => {
    const next = copied(three, "b")!;
    expect(next.projects.map(({ name }) => name)).toEqual(["Mebel a", "Mebel b", "Mebel b, nusxa", "Mebel c"]);
    expect(next.projects[2]).toMatchObject({ id: next.id, spec: three[1]!.spec, selection: three[1]!.selection });
    expect(new Set(next.projects.map(({ id }) => id)).size).toBe(4);
    expect(copied(three, "yoʻq")).toBeNull();
    expect(copied(Array.from({ length: MAX_PROJECTS }, (_, i) => project(`${i}`, i)), "0")).toBeNull();
  });

  it("puts a deleted piece back where it was, once", () => {
    const left = three.filter(({ id }) => id !== "b");
    expect(putBack(left, three[1]!, 1)).toEqual(three);
    expect(putBack(three, three[1]!, 1)).toBe(three);
  });

  it("says a repeated thing once with its number", () => {
    expect(counted("Ilgich, Tokcha, Ilgich")).toBe("2 ta ilgich, tokcha");
    expect(counted("Ilgich")).toBe("Ilgich");
  });

  it("counts the inside on the engine's own boards", () => {
    expect(insideOf(startOf("wardrobe").spec)).toBe("1 ta ilgich, 10 ta tokcha, 4 ta tortma");
    expect(insideOf(startOf("chest").spec)).toBe("8 ta tortma");
    expect(insideOf(startOf("desk").spec)).toBe("Oddiy oyoq, tortma");
  });

  it("says what each of two has more of, and only between two of one kind", () => {
    const one = startOf("wardrobe");
    const wide = { ...one, spec: { ...one.spec, width: one.spec.width + 200, height: one.spec.height + 100 } };
    const [size, inside] = rowsOf([one, wide], [null, null]);
    expect(size!.notes).toEqual([null, "200\u00a0mm keng, 100\u00a0mm baland"]);
    expect(inside!.notes).toHaveLength(2);
    expect(rowsOf([one, startOf("chest")], [null, null])[0]!.notes).toBeUndefined();
    expect(rowsOf([startOf("wardrobe"), startOf("wardrobe"), wide], [null, null, null])[0]!.notes).toBeUndefined();
  });

  it("compares by the engine's sizes and marks the fastest only when they differ", () => {
    const quote = (leadDays: number) => ({ leadDays }) as Parameters<typeof rowsOf>[1][number];
    const [size, , , days] = rowsOf(three, [quote(7), quote(10), quote(10)]);
    expect(size!.values).toEqual(three.map(({ spec }) => `${formatNumber(spec.width)} × ${formatNumber(spec.height)} × ${spec.depth}`));
    expect(size!.values[0]).toBe(sizeOf(three[0]!));
    expect(days!.notes!.map(Boolean)).toEqual([true, false, false]);
    expect(rowsOf(three, [quote(7), quote(7), quote(7)])[3]!.notes!.some(Boolean)).toBe(false);
    expect(rowsOf(three, [quote(7), null, quote(9)])[3]!.notes!.some(Boolean)).toBe(false);
  });
});
