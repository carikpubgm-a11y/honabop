import { expect, it } from "vitest";
import { hardwareDefect } from "./checks";
import { buildWardrobe } from "./index";
import { anySpec, seeded } from "./testing";

it("10 000 random orders: each joins two real things, pierces no face and meets no other", () => {
  const random = seeded(1001);
  const defects: unknown[] = [];
  let accepted = 0;
  for (let i = 0; i < 10_000; i++) {
    const spec = anySpec(random);
    const build = buildWardrobe(spec);
    if (!build.ok) {
      if (build.errors.some((e) => e.code === "interior")) defects.push({ spec, found: build.errors[0]!.message });
      continue;
    }
    accepted++;
    const found = hardwareDefect(build);
    if (found) defects.push({ spec, found });
  }
  expect(defects).toEqual([]);
  expect(accepted).toBeGreaterThan(6000);
});
