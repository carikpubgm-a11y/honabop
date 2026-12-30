import { describe, expect, it } from "vitest";
import { formatDate, formatNumber, todayIso } from "./format";
import { phoneSchema } from "./contracts";

describe("format", () => {
  it("groups thousands with non-breaking spaces", () => {
    expect(formatNumber(12345678)).toBe("12\u00A0345\u00A0678");
    expect(formatNumber(999)).toBe("999");
    expect(formatNumber(-1500)).toBe("\u22121\u00A0500");
  });
  it("formats dates and uses Tashkent time", () => {
    expect(formatDate("2026-12-30")).toBe("30-dekabr");
    expect(todayIso(new Date("2026-12-29T20:00:00Z"))).toBe("2026-12-30");
  });
  it("normalises phone numbers", () => {
    expect(phoneSchema.parse("90 123-45-67")).toBe("+998901234567");
    expect(phoneSchema.parse("+998 (90) 123 45 67")).toBe("+998901234567");
    for (const wrong of ["12345", "+998 90 12 34", "+7 912 345 67", "000000000", "+7 912 345 67 89"])
      expect(phoneSchema.safeParse(wrong).success, wrong).toBe(false);
  });
});
