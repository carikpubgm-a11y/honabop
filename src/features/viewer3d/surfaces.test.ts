import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MATERIALS, type Finish } from "@/lib/contracts";
import { createSurfaces, textureUrl } from "./surfaces";

describe("createSurfaces", () => {
  it("has a surface for every finish and hands out the same one twice", () => {
    const surfaces = createSurfaces({ lite: false });
    for (const finish of [...(Object.keys(MATERIALS) as Finish[]), "metal-dark", "metal-light", "zinc", "glass-frame", "rubber"] as Finish[]) {
      expect(surfaces.get(finish)).toBe(surfaces.get(finish));
    }
    surfaces.dispose();
  });

  it("finds its painted pictures in public", () => {
    for (const file of ["ldsp-oak", "mdf-film-oak", "veneer-oak", "worktop-oak", "worktop-stone", "ldsp-oak-height", "chipboard"])
      expect(existsSync(path.join(process.cwd(), "public", textureUrl(file))), file).toBe(true);
  });
});
