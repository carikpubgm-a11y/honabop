import { afterEach, describe, expect, it, vi } from "vitest";
import { buildWardrobe } from "@/lib/engine";
import { checkCustomer, deliveryDays } from "./customer";
import { parseDraft, parseLastOrder, parsePhotos, readStore, writeStore } from "./draft";
import { normalizePhone, readMeasure, sayMeasure } from "./measure";
import { EXAMPLE, explainSize, makePlan, suggestSections } from "./plan";
import { heightLabelAt, PERSON } from "../viewer/geometry";

describe("readMeasure", () => {
  it.each([
    ["2400", 2400],
    ["2 400", 2400],
    ["2\u00a0400 mm", 2400],
    ["2 metr 40", 2400],
    ["2 metr 40 sm", 2400],
    ["2m40", 2400],
    ["2,4 m", 2400],
    ["2.45 metr", 2450],
    ["2 metr 405", 2405],
    ["240 sm", 2400],
    ["240,5 см", 2405],
    ["1800,5", 1800],
  ])("understands %s", (raw, mm) => expect(readMeasure(raw, "width")).toEqual({ state: "ok", mm }));

  it.each([
    ["240", "width", 2400],
    ["2,4", "height", 2400],
    ["2.400", "height", 2400],
    ["2", "width", 2000],
    ["60", "depth", 600],
    ["270", "ceiling", 2700],
    ["24000", "width", 2400],
    ["2 metr 4", "width", 2400],
  ] as const)("asks about %s (%s)", (raw, kind, suggestion) => expect(readMeasure(raw, kind)).toEqual({ state: "unit", suggestion }));

  it("does not guess what cannot be read", () => {
    expect(readMeasure("  ", "width").state).toBe("empty");
    expect(readMeasure("katta", "width").state).toBe("unreadable");
    expect(readMeasure("-1800", "width").state).toBe("unreadable");
    expect(readMeasure("99999999", "width").state).toBe("impossible");
    expect(readMeasure("0", "width").state).toBe("impossible");
    expect(readMeasure("30 metr", "width").state).toBe("impossible");
  });

  it("accepts its own suggestion", () => {
    for (const kind of ["width", "height", "depth", "ceiling"] as const)
      for (let n = 1; n < 3000; n += 7) {
        const reading = readMeasure(String(n), kind);
        if (reading.state === "unit") expect(readMeasure(String(reading.suggestion), kind).state).toBe("ok");
      }
  });
});

it("says sizes the way people do", () => {
  expect(sayMeasure(2400)).toBe("2 metr 40 sm");
  expect(sayMeasure(2405)).toBe("2 metr 40,5 sm");
  expect(sayMeasure(2000)).toBe("2 metr");
  expect(sayMeasure(600)).toBe("60 sm");
});

it("tidies phone numbers", () => {
  for (const raw of ["901234567", "+998901234567", "998 90 123-45-67", "(90) 123 45 67"]) expect(normalizePhone(raw)).toBe("+998 90 123 45 67");
  for (const raw of ["", "+998", "90123456", "+7 901 234 56 78"]) expect(normalizePhone(raw)).toBeNull();
});

describe("draft storage", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("survives garbage", () => {
    const empty = parseDraft(null);
    for (const raw of ["", "{", "null", "[]", "42", '"x"', '{"step":99,"widths":7,"sections":["bed"],"selection":{"tier":"gold"}}'])
      expect({ ...parseDraft(raw), idempotencyKey: "" }).toEqual({ ...empty, idempotencyKey: "" });
  });

  it("keeps the good fields when one is damaged", () => {
    const draft = parseDraft(JSON.stringify({ ...parseDraft(null), name: "Dilnoza", widths: ["1800", "1810", "1805"], step: "x" }));
    expect(draft).toMatchObject({ name: "Dilnoza", widths: ["1800", "1810", "1805"], step: 0 });
  });

  it("keeps the idempotency key, and makes one when it is missing", () => {
    const draft = parseDraft(null);
    expect(parseDraft(JSON.stringify(draft)).idempotencyKey).toBe(draft.idempotencyKey);
    expect(parseDraft(null).idempotencyKey).not.toBe(draft.idempotencyKey);
  });

  it("drops bad photos and last orders", () => {
    const photo = { id: "a", type: "image/jpeg", url: "data:image/jpeg;base64,AA==" };
    expect(parsePhotos(JSON.stringify([photo, { id: 1 }, photo, photo, photo]))).toHaveLength(3);
    expect(parsePhotos("oops")).toEqual([]);
    expect(parseLastOrder('{"token":""}')).toBeNull();
    expect(parseLastOrder('{"token":"t","number":"X-1"}')).toEqual({ token: "t", number: "X-1" });
  });

  it("works without storage", () => {
    vi.stubGlobal("window", {
      get localStorage(): Storage {
        throw new Error("blocked");
      },
    });
    expect(readStore("draft", "a")).toBeNull();
    expect(writeStore("draft", "a", {})).toBe(false);
  });
});

describe("plan", () => {
  const typed = { ...parseDraft(null), widths: ["2400", "2410", "2405"] as [string, string, string], heights: ["2500", "2500", "2500"] as [string, string, string], ceiling: "2700" };

  it("starts from a buildable example", () => {
    const plan = makePlan(parseDraft(null));
    expect(plan).toMatchObject({ untouched: true, complete: false, errors: [] });
    expect(plan.build.ok).toBe(true);
    expect(plan.spec.width).toBe(EXAMPLE.width - 40);
  });

  it("uses the smallest reading and says so", () => {
    const plan = makePlan(typed);
    expect(plan).toMatchObject({ complete: true, untouched: false });
    expect(plan.spec.width).toBe(2360);
    expect(explainSize(plan)).toHaveLength(2);
  });

  it("does not mix the example into sizes already typed", () => {
    expect(makePlan({ ...typed, widths: ["1500", "", ""] }).spec.width).toBe(1460);
    expect(makePlan({ ...typed, heights: ["2650", "", ""], ceiling: "" }).spec.height).toBe(2650);
  });

  it("suggests an inside that can be built at every allowed width and depth", () => {
    for (let width = 400; width <= 2740; width += 20)
      for (const depth of [300, 340, 350, 499, 500, 800]) {
        const build = buildWardrobe({ width, height: 2400, depth, sections: suggestSections(width, depth), doors: true, mount: "freestanding" });
        expect(build.errors, `${width} x ${depth}`).toEqual([]);
      }
  });
});

describe("customer", () => {
  const good = { ...parseDraft(null), name: "Dilnoza", phone: "901234567", address: "Chilonzor 5", floor: "1" };

  it("offers working days only, from the day it is ready", () => {
    const days = deliveryDays(7, "2026-12-29");
    expect(days[0]).toBe("2027-01-06");
    expect(days.every((d) => new Date(d).getUTCDay() !== 0)).toBe(true);
    expect(new Set(days).size).toBe(days.length);
  });

  it("accepts a complete form and replaces a day that has passed", () => {
    const { value } = checkCustomer({ ...good, day: "2020-01-01" }, 7, "2026-12-29");
    expect(value).toMatchObject({ phone: "+998 90 123 45 67", floor: 1, hasLift: false, preferredDate: "2027-01-06" });
  });

  it("names every missing field, and asks about the lift only upstairs", () => {
    expect(Object.keys(checkCustomer(parseDraft(null), 7).errors).sort()).toEqual(["address", "floor", "name", "phone"]);
    expect(Object.keys(checkCustomer({ ...good, floor: "4" }, 7).errors)).toEqual(["hasLift"]);
  });
});

describe("height label", () => {
  // The label is about 90 mm to each side of its middle on a phone, where it covers most.
  it.each([1950, 2100, 2300, 2700])("stays above the head of the person at %i mm", (height) => {
    const label = heightLabelAt(height);
    expect(label.outside).toBe(true);
    expect(label.y - 90).toBeGreaterThan(PERSON.height);
    expect(label.y).toBeLessThan(height);
  });

  it("moves to the wardrobe side when there is no room above the head", () => {
    expect(heightLabelAt(1800).outside).toBe(false);
  });
});
