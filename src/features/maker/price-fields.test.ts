import { describe, expect, it } from "vitest";
import { priceListSchema } from "@/lib/contracts";
import { samplePriceList } from "@/lib/engine";
import { applyDraft, confirmPrices, EMPTY_DRAFT, getEntry, isEmptyDraft, parseWhole, PRICE_PATHS, setEntry, staleDays, withoutSaved } from "./price-fields";

const today = "2026-12-30";
const list = samplePriceList();

it("covers every price in the list", () => {
  const count = JSON.stringify(list).match(/"amount"/g)!.length;
  expect(new Set(PRICE_PATHS).size).toBe(count);
  for (const path of PRICE_PATHS) expect(getEntry(list, path).amount).toBeGreaterThan(0);
});

describe("applyDraft", () => {
  const saved = { priceList: list, queueDays: 3 };

  it("dates a new amount and leaves everything else alone", () => {
    const { priceList: next, errors } = applyDraft(saved, { ...EMPTY_DRAFT, amounts: { "materials.mirror": "333 000" } }, today);
    expect(errors).toEqual({});
    expect(next.materials.mirror).toEqual({ amount: 333_000, updatedAt: today, supplier: "" });
    expect(next.rail).toEqual(list.rail);
    expect(list.materials.mirror.updatedAt).toBeNull();
    expect(priceListSchema.safeParse(next).success).toBe(true);
  });
  it("does not date a new supplier, but dates an explicit check", () => {
    const { priceList: next } = applyDraft(saved, { ...EMPTY_DRAFT, suppliers: { rail: " Bozor " }, checked: ["cutting"] }, today);
    expect(next.rail).toMatchObject({ supplier: "Bozor", updatedAt: null });
    expect(next.cutting.updatedAt).toBe(today);
  });
  it("explains bad values and still saves the good ones", () => {
    const { errors, priceList, queueDays } = applyDraft(
      saved,
      {
        ...EMPTY_DRAFT,
        amounts: { rail: "", cutting: "0", "materials.hdf": "0", delivery: "1,5", installation: "9 999 999 999", edgeBody: "5000" },
        laborPercent: "301",
        queueDays: "7",
      },
      today,
    );
    expect(Object.keys(errors).sort()).toEqual(["delivery", "installation", "laborPercent", "materials.hdf", "rail"]);
    expect(errors.installation).toContain("juda katta");
    expect(errors.rail).toContain("Butun son");
    expect(priceList.edgeBody.amount).toBe(5000);
    expect(priceList.installation).toEqual(list.installation);
    expect(queueDays).toBe(7);
  });
});

it("keeps in the draft only what was not saved", () => {
  const sent = { ...EMPTY_DRAFT, amounts: { rail: "5", cutting: "x", delivery: "10" }, checked: ["edgeBody" as const], queueDays: "4" };
  const now = { ...sent, amounts: { ...sent.amounts, delivery: "100" } };
  const left = withoutSaved(now, sent, { cutting: "bad" });
  expect(left).toEqual({ ...EMPTY_DRAFT, amounts: { cutting: "x", delivery: "100" }, laborPercent: undefined, queueDays: undefined });
  expect(isEmptyDraft(left)).toBe(false);
  expect(isEmptyDraft(withoutSaved(sent, sent, {}))).toBe(true);
});

it("marks a price as stale after 14 days", () => {
  const entry = (updatedAt: string | null) => ({ amount: 1, supplier: "", updatedAt });
  expect(staleDays(entry("2026-12-16"), today)).toBeNull();
  expect(staleDays(entry("2026-12-15"), today)).toBe(15);
  expect(staleDays(entry(null), today)).toBeNull();
});

it("confirms: dates only the prices that were never checked", () => {
  const old = setEntry(list, "rail", { amount: 1, supplier: "", updatedAt: "2026-01-01" });
  const next = confirmPrices(old, today);
  expect(next.confirmed).toBe(true);
  expect(next.rail.updatedAt).toBe("2026-01-01");
  expect(next.materials.hdf.updatedAt).toBe(today);
});

it("parses whole numbers with spaces", () => {
  expect(parseWhole("1 900 000")).toBe(1_900_000);
  expect(parseWhole("1\u00A0900")).toBe(1900);
  expect(["", "-1", "1.5", "abc"].map(parseWhole)).toEqual([null, null, null, null]);
});
