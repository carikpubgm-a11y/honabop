import { describe, expect, it } from "vitest";
import { FURNITURE_KINDS, type TierSelection } from "@/lib/contracts";
import { defaultSpec } from "@/lib/engine";
import { decodeDesign, designPath, encodeDesign } from "./share";

const selection: TierSelection = { tier: "economy", variant: 1 };

describe("share link", () => {
  it.each(FURNITURE_KINDS)("carries a %s there and back", (kind) => {
    const design = { spec: defaultSpec(kind), selection };
    const text = encodeDesign(design);
    expect(text).toMatch(/^[\w-]+$/);
    expect(decodeDesign(text)).toEqual(design);
    expect(designPath(design)).toMatch(/^\/konstruktor\/[a-z-]+\?d=/);
  });
  it.each([null, "", "%%%", "bm90IGpzb24", btoa('{"spec":{"width":1}}'), "a".repeat(9000)])("refuses %s", (text) => {
    expect(decodeDesign(text)).toBeNull();
  });
});
