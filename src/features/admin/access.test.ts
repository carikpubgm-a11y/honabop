import { describe, expect, it } from "vitest";
import { adminAccess } from "./access";

describe("/admin", () => {
  it("does not exist in a demo that is not on a developer's computer", () => {
    for (const env of ["production", "test", undefined, ""]) expect(adminAccess("demo", env)).toBe("closed");
  });
  it("asks for a real login wherever there is one, also while developing", () => {
    for (const env of ["production", "development"]) expect(adminAccess("supabase", env)).toBe("check");
  });
  it("shows the demo data only while developing", () => {
    expect(adminAccess("demo", "development")).toBe("sample");
  });
});
