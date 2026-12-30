import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyPlan, samplePlan } from "@/features/xona/logic/start";
import { MAX_ROOMS, ORDERS_KEY, ROOMS_KEY, forgetOrder, loadAway, loadProjects, loadRooms, orderLinks, rememberOrder, removeRoom, saveRoom, setAway, split, tokenFrom } from "./index";

function box(start: Record<string, string> = {}) {
  const map = new Map(Object.entries(start));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
    key: (i: number) => [...map.keys()][i] ?? null,
    get length() {
      return map.size;
    },
  };
}
const open = (start?: Record<string, string>) => {
  const window = { localStorage: box(start), sessionStorage: box() };
  vi.stubGlobal("window", window);
  vi.stubGlobal("localStorage", window.localStorage);
  return window;
};
beforeEach(() => void open());
afterEach(() => vi.unstubAllGlobals());

const plan = (id: string, updatedAt = "2026-12-30T00:00:00.000Z") => ({ ...emptyPlan(id), id, updatedAt });

describe("room plans", () => {
  it("come back as they were saved, the last changed first", () => {
    const sample = { ...samplePlan("Yotoqxona"), id: "a", updatedAt: "2026-12-29T00:00:00.000Z" };
    expect(saveRoom(sample)).toBe(true);
    expect(saveRoom(plan("b"))).toBe(true);
    expect(loadRooms().map(({ id }) => id)).toEqual(["b", "a"]);
    expect(loadRooms()[1]).toEqual(sample);
    expect(saveRoom({ ...sample, name: "Boshqa" })).toBe(true);
    expect(loadRooms()).toHaveLength(2);
    expect(removeRoom("b")).toBe(true);
    expect(loadRooms().map(({ name }) => name)).toEqual(["Boshqa"]);
  });

  it.each(["", "{", "null", "7", '{"a":1}', '[1,"x",null,{"id":"a"}]'])("read nothing from damaged data: %s", (raw) => {
    open({ [ROOMS_KEY]: raw });
    expect(loadRooms()).toEqual([]);
    expect(saveRoom(plan("a"))).toBe(true);
    expect(loadRooms()).toHaveLength(1);
  });

  it("keep a damaged entry in storage and do not let it hide the others", () => {
    const damaged = { id: "old", width: "keng" };
    const window = open({ [ROOMS_KEY]: JSON.stringify([damaged, plan("a")]) });
    expect(loadRooms().map(({ id }) => id)).toEqual(["a"]);
    saveRoom(plan("b"));
    removeRoom("a");
    expect(JSON.parse(window.localStorage.getItem(ROOMS_KEY)!)).toContainEqual(damaged);
  });

  it("stop at the limit without losing any, and say so when storage is full", () => {
    for (let i = 0; i < MAX_ROOMS; i++) expect(saveRoom(plan(`p${i}`))).toBe(true);
    expect(saveRoom(plan("one more"))).toBe(false);
    expect(saveRoom({ ...plan("p0"), name: "Yangi nom" })).toBe(true);
    expect(loadRooms()).toHaveLength(MAX_ROOMS);
    const { localStorage } = open();
    localStorage.setItem = () => {
      throw new Error("full");
    };
    expect(saveRoom(plan("a"))).toBe(false);
  });

  it("leave out a piece the engine no longer builds", () => {
    const sample = samplePlan("Yotoqxona");
    const [first, ...rest] = sample.items;
    const broken = { ...first!, spec: { ...first!.spec, width: 1 } } as typeof first & object;
    const { plan: kept, lost } = split({ ...sample, items: [broken, ...rest] });
    expect(lost).toEqual([broken]);
    expect(kept.items).toEqual(rest);
    expect(split(sample).plan).toBe(sample);
  });

  it("remember which piece went to the constructor for this tab only", () => {
    const window = open();
    setAway({ plan: "a", item: "b" });
    expect(loadAway()).toEqual({ plan: "a", item: "b" });
    expect(window.localStorage.length).toBe(0);
    setAway(null);
    expect(loadAway()).toBeNull();
    window.sessionStorage.setItem("xonabop.projects.rooms.away.v1", '{"plan":1}');
    expect(loadAway()).toBeNull();
  });
});

describe("orders", () => {
  const link = (n: number) => ({ token: `token-number-${n}-abcdef`, number: `X-${n}` });

  it("are all kept, the newest first and each once, next to the old record of the last one", () => {
    open({ "xonabop.last-order.v1.usta-1": JSON.stringify(link(1)), "xonabop.last-order.v1.usta-2": "{", "xonabop.draft.v1.usta-1": "{}" });
    rememberOrder(link(2));
    rememberOrder(link(3));
    rememberOrder(link(2));
    expect(orderLinks().map(({ number }) => number)).toEqual(["X-2", "X-3", "X-1"]);
    forgetOrder(link(2).token);
    expect(orderLinks().map(({ number }) => number)).toEqual(["X-3", "X-1"]);
  });

  it("survive damaged data", () => {
    open({ [ORDERS_KEY]: JSON.stringify([link(1), { token: 5 }, null]) });
    expect(orderLinks()).toEqual([link(1)]);
    vi.stubGlobal("window", {});
    expect(orderLinks()).toEqual([]);
    expect(rememberOrder(link(1))).toBe(false);
  });

  it.each([
    ["https://xonabop.uz/b/abcDEF_123-4567890", "abcDEF_123-4567890"],
    ["  /b/abcDEF_123-4567890?x=1 ", "abcDEF_123-4567890"],
    ["abcDEF_123-4567890", "abcDEF_123-4567890"],
    ["https://xonabop.uz/katalog", null],
    ["X-1001", null],
    ["", null],
  ])("are found by a pasted link: %s", (text, token) => expect(tokenFrom(text)).toBe(token));
});

it("furniture is read from the same store as the constructor's", () => {
  open({ "xonabop.projects.v2": '[{"id":"x"},3]' });
  expect(loadProjects()).toEqual([]);
});
