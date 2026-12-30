import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { CalendarEvent, MakerSite, WorkshopRepository } from "@/lib/contracts";
import { DEMO_MAKER_SLUG } from "@/lib/site";
import { createDemoRepository } from "./demo";
import { newId } from "./random";
import { createTestDb } from "./server/test-db";
import { testClient } from "./server/workshop-test-client";
import { MemoryStorage } from "./test-helpers";
import { createDemoWorkshop } from "./workshop-demo";
import { telegramName } from "./workshop-rules";
import { createSupabaseWorkshop } from "./workshop-supabase";

const { db, run, addUser } = await createTestDb();
const userA = newId();
const userB = newId();
const asMaker = (user: string) => createSupabaseWorkshop(async () => testClient(run, { role: "authenticated", user }));

beforeAll(async () => {
  await addUser(userA);
  await addUser(userB);
});

const event = (change: Partial<CalendarEvent> = {}): Omit<CalendarEvent, "id"> => ({
  kind: "measure", date: "2027-01-10", time: null, orderId: null, title: "Oʻlchash", note: "", done: false, ...change,
});
const site = (change: Partial<MakerSite> = {}): MakerSite => ({
  headline: "Oshxona va shkaf", about: "Toshkent, Chilonzor", accent: "#2B59E0", logo: null, samples: ["oq-shkaf"],
  workHours: "Dushanba-shanba, 9:00-18:00", telegram: "", ...change,
});
const logo = (chars = 100) => ({ id: "1", type: "image/png" as const, url: `data:image/png;base64,${"A".repeat(chars)}` });
const invalid = { name: "DataError", code: "invalid" };

let storage = new MemoryStorage();
const both: [string, () => WorkshopRepository][] = [
  ["demo", () => createDemoWorkshop(() => storage)],
  ["supabase on a real Postgres", () => asMaker(userA)],
];

describe.each(both)("%s", (_name, open) => {
  let repo: WorkshopRepository;
  beforeEach(async () => {
    storage = new MemoryStorage();
    await db.exec("delete from public.remnants; delete from public.calendar_events; delete from public.maker_sites");
    repo = open();
  });

  it("adds, changes, lists and deletes a remnant", async () => {
    const first = await repo.saveRemnant({ material: "ldsp-oak", a: 900, b: 400, qty: 2, note: " devor yonida " });
    expect(first).toMatchObject({ a: 900, note: "devor yonida" });
    const second = await repo.saveRemnant({ material: "hdf", a: 500, b: 300, qty: 1, note: "" });
    const changed = await repo.saveRemnant({ ...first, qty: 1 });
    expect(changed).toEqual({ ...first, qty: 1 });
    expect((await repo.listRemnants()).map((r) => r.id).sort()).toEqual([first.id, second.id].sort());
    await repo.deleteRemnant(first.id);
    await repo.deleteRemnant(first.id);
    expect((await repo.listRemnants()).map((r) => r.id)).toEqual([second.id]);
  });

  it("refuses remnants that cannot exist, and changes to a missing one", async () => {
    const good = { material: "hdf", a: 500, b: 300, qty: 1, note: "" } as const;
    for (const bad of [{ a: 0 }, { a: 4001 }, { b: 1.5 }, { qty: 0 }, { material: "gold" as never }, { note: "x".repeat(201) }])
      await expect(repo.saveRemnant({ ...good, ...bad }), JSON.stringify(bad).slice(0, 40)).rejects.toMatchObject(invalid);
    await expect(repo.saveRemnant({ ...good, id: newId() })).rejects.toMatchObject({ code: "not-found" });
    expect(await repo.listRemnants()).toEqual([]);
  });

  it("lists the events of the asked days, both ends included, by the clock", async () => {
    for (const [date, time, title] of [
      ["2027-01-11", null, "ertaga"], ["2027-01-10", "14:00", "ikkinchi"], ["2027-01-10", "09:30", "birinchi"],
      ["2027-01-10", null, "kun boʻyi"], ["2027-01-09", null, "kecha"], ["2027-01-12", null, "keyin"],
    ] as const) await repo.saveEvent(event({ date, time, title }));
    const titles = (await repo.listEvents("2027-01-10", "2027-01-11")).map((e) => e.title);
    expect(titles).toEqual(["kun boʻyi", "birinchi", "ikkinchi", "ertaga"]);
  });

  it("changes and deletes an event, and refuses a wrong day or hour", async () => {
    const saved = await repo.saveEvent(event());
    expect(await repo.saveEvent({ ...saved, done: true, time: "08:00" })).toEqual({ ...saved, done: true, time: "08:00" });
    await expect(repo.saveEvent(event({ date: "2027-02-30" }))).rejects.toMatchObject(invalid);
    await expect(repo.saveEvent(event({ time: "24:00" }))).rejects.toMatchObject(invalid);
    await expect(repo.saveEvent(event({ title: "  " }))).rejects.toMatchObject(invalid);
    await repo.deleteEvent(saved.id);
    expect(await repo.listEvents("2027-01-01", "2027-12-31")).toEqual([]);
  });

  it("saves the shop, a second save replaces the first", async () => {
    await repo.saveSite(site());
    const saved = await repo.saveSite(site({ telegram: "https://t.me/akmal_mebel", samples: ["a", "b", "a"], logo: logo() }));
    expect(saved).toMatchObject({ telegram: "akmal_mebel", samples: ["a", "b"], logo: { type: "image/png" } });
  });

  it("refuses a shop that would put something unexpected on a public page", async () => {
    const svg = { id: "1", type: "image/png" as const, url: "data:image/svg+xml;base64,AAAA" };
    for (const bad of [
      { accent: "red" }, { accent: "#fff;}" }, { logo: svg }, { logo: { ...svg, url: "https://evil.example/x.png" } }, { logo: logo(270_000) },
      { samples: ["../x"] }, { telegram: "javascript:alert(1)" }, { telegram: "@ab" }, { headline: "x".repeat(81) },
    ]) await expect(repo.saveSite(site(bad)), JSON.stringify(bad).slice(0, 60)).rejects.toMatchObject(invalid);
  });
});

describe("demo", () => {
  const open = () => createDemoWorkshop(() => storage);
  const request = { name: "Akmal", phone: "90 123 45 67", city: "Toshkent", note: "" };
  beforeEach(() => void (storage = new MemoryStorage()));

  it("shows the shop under the maker's address and the sample's, and nobody else's", async () => {
    expect(await open().getSite(DEMO_MAKER_SLUG)).toBeNull();
    await open().saveSite(site());
    await createDemoRepository(() => storage).saveMaker({ slug: "akmal-mebel" });
    expect(await open().getSite(DEMO_MAKER_SLUG)).toMatchObject({ headline: "Oshxona va shkaf" });
    expect(await open().getSite("akmal-mebel")).not.toBeNull();
    expect(await open().getSite("boshqa-usta")).toBeNull();
  });

  it("keeps a demo request once, however often it is sent", async () => {
    await open().createDemoRequest(request);
    await open().createDemoRequest({ ...request, phone: "+998 90 123-45-67" });
    const [only, ...rest] = await open().listDemoRequests();
    expect(rest).toEqual([]);
    expect(only).toMatchObject({ phone: "+998901234567", status: "new" });
    await open().setDemoRequestStatus(only!.id, "called");
    expect((await open().listDemoRequests())[0]!.status).toBe("called");
    // After the call it is a new wish.
    await open().createDemoRequest(request);
    expect(await open().listDemoRequests()).toHaveLength(2);
  });

  it("refuses a request without a name or a full number", async () => {
    await expect(open().createDemoRequest({ ...request, phone: "90 123 45" })).rejects.toMatchObject(invalid);
    await expect(open().createDemoRequest({ ...request, name: "A" })).rejects.toMatchObject(invalid);
    await expect(open().setDemoRequestStatus("yoq", "called")).rejects.toMatchObject({ code: "not-found" });
  });

  it("survives damaged storage and never throws the damaged part away", async () => {
    storage.setItem("xonabop.demo.remnants", "{oops");
    storage.setItem("xonabop.demo.site", '{"headline":5}');
    storage.setItem("xonabop.demo.events", JSON.stringify([{ id: "x", kind: "party" }, null]));
    expect(await open().listRemnants()).toEqual([]);
    expect(await open().getSite(DEMO_MAKER_SLUG)).toBeNull();
    const saved = await open().saveEvent(event());
    expect(await open().listEvents("2027-01-01", "2027-01-31")).toEqual([saved]);
    expect(JSON.parse(storage.getItem("xonabop.demo.events")!)).toHaveLength(3);
  });

  it("explains a full or forbidden storage", async () => {
    storage.limit = 10;
    await expect(open().saveEvent(event())).rejects.toMatchObject({ code: "storage-full" });
    const blocked = createDemoWorkshop(() => {
      throw new Error("denied");
    });
    expect(await blocked.listRemnants()).toEqual([]);
    await expect(blocked.saveEvent(event())).rejects.toMatchObject({ code: "storage-full" });
  });
});

describe("telegramName", () => {
  it.each([["@akmal", "akmal"], ["t.me/akmal/", "akmal"], [" https://t.me/Akmal_1 ", "Akmal_1"], ["+998901234567", null], ["a b", null]])(
    "%s -> %s", (raw, name) => expect(telegramName(raw)).toBe(name),
  );
});
