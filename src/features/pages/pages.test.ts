import { describe, expect, it } from "vitest";
import { kindOf, groupStored } from "./device";
import { NICHE, project, rightWall } from "./olchash/room";
import { tallestUnder } from "./olchash/Tilt";
import { findQuestions, QUESTIONS } from "./savollar/data";

describe("the measuring page", () => {
  it("offers the tallest wardrobe that can still be stood up", () => {
    for (let ceiling = 2200; ceiling <= 3000; ceiling += 50) {
      const { height, depth } = tallestUnder(ceiling);
      expect(Math.hypot(height, depth)).toBeLessThanOrEqual(ceiling);
    }
  });

  it("draws the narrowest place where the reading says it is", () => {
    const [low, mid, high] = NICHE.widthsAt;
    expect([low, mid, high].map((y) => Math.round(rightWall(y)))).toEqual([...NICHE.widths]);
    expect(Math.min(...NICHE.widths)).toBe(NICHE.widths[2]);
    const spread = NICHE.widthsAt.map((y) => project("wide", [rightWall(y), y, NICHE.depth]).x);
    expect(spread[2]).toBeLessThan(spread[0]!);
  });
});

describe("the question search", () => {
  it("finds the same answers however the apostrophe is typed", () => {
    const ids = (query: string) => findQuestions(query).map(({ id }) => id);
    expect(ids("oʻlcham").length).toBeGreaterThan(0);
    for (const typed of ["o'lcham", "olcham", "O‘LCHAM", "o`lcham"]) expect(ids(typed)).toEqual(ids("oʻlcham"));
  });

  it("answers every word of its own hint, and admits what it does not know", () => {
    for (const word of ["narx", "zamer", "eshik"]) expect(findQuestions(word).length, word).toBeGreaterThan(0);
    expect(findQuestions("velosiped")).toEqual([]);
    expect(findQuestions("  ")).toBe(QUESTIONS);
  });

  it("has no two answers under one address", () => {
    expect(new Set(QUESTIONS.map(({ id }) => id)).size).toBe(QUESTIONS.length);
  });
});

describe("what the privacy page reads from the browser", () => {
  it("knows every key the site writes", () => {
    expect(kindOf("xonabop.draft.v1.demo")).toBe("draft");
    expect(kindOf("xonabop.last-order.v1.usta-1")).toBe("last-order");
    expect(kindOf("xonabop.konstruktor.v1.shkaf")).toBe("design");
    expect(kindOf("xonabop.projects.v2")).toBe("design");
    expect(kindOf("xonabop.demo.requests")).toBe("requests");
    expect(kindOf("xonabop.something-new")).toBe("other");
  });

  it("adds up the size of one kind", () => {
    const groups = groupStored([
      ["xonabop.draft.v1.a", "1234"],
      ["xonabop.draft.v1.b", "ʻ"],
      ["xonabop.demo.site", "{}"],
    ]);
    expect(groups.map(({ kind, bytes, keys }) => [kind, bytes, keys.length])).toEqual([
      ["draft", 6, 2],
      ["site", 2, 1],
    ]);
  });
});
