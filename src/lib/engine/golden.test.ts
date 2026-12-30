import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { buildWardrobe } from "./index";
import { anySpec, seeded } from "./testing";

/** Keys sorted, so that only values count. */
const canonical = (value: unknown) =>
  JSON.stringify(value, (_, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
      : v,
  );

it("a wardrobe without `interior` is exactly what V1 built: parts, cut list, hardware, messages", () => {
  const random = seeded(99);
  const hash = createHash("sha256");
  for (let i = 0; i < 3000; i++) {
    const { ok, parts, cutList, hardware, edgeMm, sectionWidths, errors, warnings } = buildWardrobe(anySpec(random));
    hash.update(canonical([ok, parts, cutList, hardware, edgeMm, sectionWidths, errors, warnings]));
  }
  // Written by the V1 code (commit da014bb). It must never change: agreed prices depend on it.
  expect(hash.digest("hex")).toBe("b390a1506bfd49f0e36ecf670d7e4ce5189bb40cab0691e4fa514e7a7e33dd35");
});
