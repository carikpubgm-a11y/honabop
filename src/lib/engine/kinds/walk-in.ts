import { DEFAULT_HARDWARE_RULES, walkInSpecSchema, type BuildResult, type HardwareRules, type WalkInSpec } from "@/lib/contracts";
import { t } from "@/lib/i18n";
import { carcass, fillSection } from "../carcass";
import { Plan, rejected } from "../panels";
import { boltUnits, schemaIssues, unitsOf, warnLongShelves } from "./common";

/** A wardrobe without doors, in units when it is wider than a sheet. */
export function buildWalkIn(spec: WalkInSpec, rules: HardwareRules = DEFAULT_HARDWARE_RULES): BuildResult<WalkInSpec> {
  const invalid = schemaIssues("walk-in", walkInSpecSchema, spec);
  if (invalid.length > 0) return rejected(spec, invalid);
  const { width, height, depth, sections } = spec;
  const layout = unitsOf(width, sections.length);
  if ("issue" in layout) return rejected(spec, [layout.issue]);

  const plan = new Plan();
  const bodies = layout.units.map((unit) => {
    const body = carcass(plan, { ...unit, y: 0, height, bodyFront: depth, base: "plinth" });
    body.cells.forEach((cell, i) =>
      fillSection(plan, body, cell, sections[unit.first + i]!, unit.first + i, {
        depth,
        doors: false,
        // Columns are never narrower than drawers without doors need.
        tooNarrow: () => t.engine.issues.sectionsRange.fix,
      }),
    );
    plan.fix({ kind: "brackets", board: body.top! });
    return body;
  });
  boltUnits(plan, bodies);
  const widths = layout.units.flatMap((u) => u.widths);
  warnLongShelves(plan, Math.max(0, ...widths.filter((_, i) => sections[i] !== "rail")));
  return plan.finish(spec, widths, rules);
}
