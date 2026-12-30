import { describe, expect, it } from "vitest";
import { DEFAULT_HARDWARE_RULES, hardwareRulesSchema } from "@/lib/contracts";
import { buildFurniture, defaultSpec } from "@/lib/engine";
import { hingeFields, readRule, RULE_GROUPS, ruleError, rulesError, startRules, writeRule } from "./rules-fields";

const fields = RULE_GROUPS.flatMap((group) => group.fields);

/** Every number of the rules: "nails.stepMm". */
function leaves(value: unknown, path: string[] = []): string[] {
  if (typeof value === "number") return [path.join(".")];
  return value && typeof value === "object" ? Object.entries(value).flatMap(([key, child]) => leaves(child, [...path, key])) : [];
}

describe("the form of the fastener rules", () => {
  it("has a field for every number of the contract, once", () => {
    const inForm = [...fields.map(({ path }) => path), ...hingeFields(startRules()).flatMap(({ top, count }) => [top.path, count.path])];
    expect(inForm.toSorted()).toEqual(leaves(DEFAULT_HARDWARE_RULES).toSorted());
  });
  it("accepts exactly what the contract accepts", () => {
    for (const field of [...fields, ...hingeFields(startRules()).flatMap(({ top, count }) => [top, count])]) {
      expect(field.min, field.path).toBeLessThan(field.max);
      for (const value of [field.min - 1, field.min, field.max, field.max + 1])
        expect(ruleError(field, String(value)) === null, `${field.path} ${value}`).toBe(hardwareRulesSchema.safeParse(writeRule(startRules(), field.path, value)).success);
    }
    expect(ruleError(fields[0]!, "4,5")).not.toBeNull();
    expect(ruleError(fields[0]!, "")).not.toBeNull();
  });
  it("writes one number and leaves the rest and the original alone", () => {
    const rules = startRules();
    const next = writeRule(rules, "hinges.byHeight.1.count", 4);
    expect(readRule(next, "hinges.byHeight.1.count")).toBe(4);
    expect(rules).toEqual(DEFAULT_HARDWARE_RULES);
    expect(writeRule(next, "hinges.byHeight.1.count", 3)).toEqual(rules);
  });
  it("wants door heights to rise", () => {
    expect(rulesError(startRules())).toBeNull();
    expect(rulesError(writeRule(startRules(), "hinges.byHeight.0.upToMm", 1700))).not.toBeNull();
  });
  it("changes what the engine places", () => {
    const spec = defaultSpec("wardrobe");
    const count = (rules = startRules()) => buildFurniture(spec, rules).hardwareItems.filter(({ type }) => type === "back-nail").reduce((sum, { qty }) => sum + qty, 0);
    expect(count(writeRule(startRules(), "nails.stepMm", 75))).toBeGreaterThan(count());
  });
});
