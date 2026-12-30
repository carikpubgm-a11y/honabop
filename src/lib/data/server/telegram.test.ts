import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { webhookSecret } from "@/lib/telegram";
import { newId, newToken } from "../random";
import { draft } from "../test-helpers";
import { createTestDb, type Who } from "./test-db";
import { testClient } from "./workshop-test-client";

/* The real routes and the real schema. Supabase's HTTP hop and Telegram itself are replaced. */

const BOT = "123:test";
const { db, run, addUser } = await createTestDb();
const server: Who = { role: "service_role" };

vi.mock("@supabase/supabase-js", () => ({
  createClient: (_url: string, key: string, options?: { global?: { headers?: { Authorization?: string } } }) => {
    const user = options?.global?.headers?.Authorization?.replace("Bearer ", "");
    return testClient(run, user ? { role: "authenticated", user } : { role: key === "secret" ? "service_role" : "anon" });
  },
}));
let pending: Promise<unknown>[] = [];
vi.mock("next/server", () => ({ after: (task: () => Promise<unknown>) => void pending.push(task()) }));
vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "publishable");
vi.stubEnv("SUPABASE_SECRET_KEY", "secret");
vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://xonabop.example");

interface Sent {
  chat_id: number;
  text: string;
  reply_markup?: { inline_keyboard: { text: string; url: string }[][] };
}
let sent: Sent[] = [];
let answer: (chat: number) => number = () => 200;
vi.stubGlobal("fetch", async (url: string, init: { body: string }) => {
  expect(url).toBe(`https://api.telegram.org/bot${BOT}/sendMessage`);
  const body = JSON.parse(init.body) as Sent;
  const status = answer(body.chat_id);
  if (status === 200) sent.push(body);
  return new Response(JSON.stringify({ ok: status === 200, result: {} }), { status });
});

const webhook = await import("@/app/api/telegram/route");
const notify = await import("@/app/api/orders/[id]/notify/route");
const { announceNewOrder } = await import("./telegram");
const { rowToOrder, orderRowSchema } = await import("../rows");
const { toPublicOrder } = await import("../rules");

const userA = newId();
const userB = newId();
let makerA = "";
let makerB = "";

beforeAll(async () => {
  makerA = await addUser(userA);
  makerB = await addUser(userB);
  await run(server, "update public.makers set name = 'Usta A' where id = $1", [makerA]);
});
beforeEach(async () => {
  vi.stubEnv("TELEGRAM_BOT_TOKEN", BOT);
  vi.spyOn(console, "error").mockImplementation(() => {});
  await db.exec("truncate public.telegram_makers, public.telegram_codes, public.telegram_customers, public.telegram_notices, public.rate_limits");
  sent = [];
  pending = [];
  answer = () => 200;
});

async function createOrder(maker = makerA) {
  const d = draft();
  const [row] = await run(server, "select * from public.create_order($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)", [
    newId(), maker, newId(), "f", newToken(), d.room, d.spec, d.selection,
    { selection: d.selection, lines: [], total: 8_500_000, leadDays: 1, sheetCount: 1, isSample: true }, d.customer, [], true,
  ]);
  return rowToOrder(orderRowSchema.parse({ ...row, created_at: (row!.created_at as Date).toISOString() }));
}
const settle = async () => {
  await Promise.all(pending);
  pending = [];
};
const write = async (text: string, chat = 1, type = "private", secret = webhookSecret(BOT)) => {
  const response = await webhook.POST(
    new Request("http://localhost/api/telegram", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-telegram-bot-api-secret-token": secret },
      body: JSON.stringify({ update_id: 1, message: { text, chat: { id: chat, type } } }),
    }),
  );
  return response.status;
};
const newCode = async (user = userA) =>
  (await run({ role: "authenticated", user }, "select public.telegram_new_code() as code"))[0]!.code as string;
const move = (id: string, status: string) => run({ role: "authenticated", user: userA }, "select public.set_order_status($1, $2)", [id, status]);
const tell = async (id: string, user?: string) => {
  const headers: Record<string, string> = user ? { Authorization: `Bearer ${user}` } : {};
  const response = await notify.POST(new Request("http://localhost/api", { method: "POST", headers }), { params: Promise.resolve({ id }) });
  await settle();
  return response.status;
};
const announceNew = async (order: Awaited<ReturnType<typeof createOrder>>) => {
  announceNewOrder(toPublicOrder(order, "Usta A"));
  await settle();
};

describe("the webhook", () => {
  it("answers only Telegram", async () => {
    expect(await write("/start", 1, "private", "wrong")).toBe(401);
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
    expect(await write("/start")).toBe(401);
    expect(sent).toEqual([]);
  });

  it("stays silent in groups and accepts what it does not understand", async () => {
    expect(await write("/start", -5, "group")).toBe(200);
    expect(sent).toEqual([]);
    expect(await write("salom")).toBe(200);
    expect(sent[0]!.text).toContain("/stop");
  });

  it("does not make Telegram repeat an update when the reply cannot be sent", async () => {
    answer = () => 500;
    expect(await write("salom")).toBe(200);
  });
});

describe("the maker", () => {
  it("connects with a code that works once", async () => {
    const code = await newCode();
    await write(`/start m_${code}`, 10);
    expect(sent.at(-1)).toMatchObject({ chat_id: 10 });
    expect(sent.at(-1)!.text).toContain("Usta A");
    await write(`/start m_${code}`, 66);
    expect(sent.at(-1)!.text).toContain("eskirgan");
    expect(await run(server, "select maker_id, chat_id::int from public.telegram_makers")).toEqual([{ maker_id: makerA, chat_id: 10 }]);
  });

  it("cannot use a late or replaced code", async () => {
    const first = await newCode();
    const second = await newCode();
    await write(`/start m_${first}`);
    expect(sent.at(-1)!.text).toContain("eskirgan");
    await run(server, "update public.telegram_codes set expires_at = now() - interval '1 second'");
    await write(`/start m_${second}`);
    expect(sent.at(-1)!.text).toContain("eskirgan");
  });

  it("hears about a new order once, without the customer's name, phone or address", async () => {
    await write(`/start m_${await newCode()}`, 10);
    sent = [];
    const order = await createOrder();
    await announceNew(order);
    await announceNew(order);
    expect(sent).toHaveLength(1);
    const [message] = sent;
    expect(message!.chat_id).toBe(10);
    expect(message!.text).toContain(order.number);
    expect(message!.text).toContain("namuna narx");
    for (const secret of [order.customer.name, order.customer.phone, order.customer.address, order.token])
      expect(JSON.stringify(message)).not.toContain(secret);
    expect(message!.reply_markup!.inline_keyboard[0]![0]!.url).toBe(`https://xonabop.example/usta/buyurtma/${order.id}`);
  });

  it("does not hear about another maker's order", async () => {
    await write(`/start m_${await newCode()}`, 10);
    sent = [];
    await announceNew(await createOrder(makerB));
    expect(sent).toEqual([]);
  });

  it("gets the message on the next attempt when Telegram was down", async () => {
    await write(`/start m_${await newCode()}`, 10);
    sent = [];
    const order = await createOrder();
    answer = () => 502;
    await announceNew(order);
    answer = () => 200;
    await announceNew(order);
    expect(sent).toHaveLength(1);
  });

  it("is disconnected after blocking the bot", async () => {
    await write(`/start m_${await newCode()}`, 10);
    answer = () => 403;
    await announceNew(await createOrder());
    expect(await run(server, "select * from public.telegram_makers")).toEqual([]);
  });
});

describe("the customer", () => {
  it("follows an order and hears each status once", async () => {
    const order = await createOrder();
    await write(`/start o_${order.token}`, 20);
    expect(sent.at(-1)!.text).toContain(order.number);
    expect(sent.at(-1)!.text).toContain("Yuborildi");
    sent = [];

    await move(order.id, "accepted");
    expect(await tell(order.id, userA)).toBe(200);
    // Moved back by mistake and forward again.
    await move(order.id, "new");
    await tell(order.id, userA);
    await move(order.id, "accepted");
    await tell(order.id, userA);
    expect(sent.map(({ chat_id, text }) => [chat_id, text])).toEqual([[20, `${order.number} buyurtmangizni usta qabul qildi.`]]);
  });

  it("only hears it from the order's own maker", async () => {
    const order = await createOrder();
    await write(`/start o_${order.token}`, 20);
    await move(order.id, "accepted");
    sent = [];
    expect(await tell(order.id)).toBe(401);
    expect(await tell(order.id, userB)).toBe(404);
    expect(sent).toEqual([]);
  });

  it("stops with /stop, and cannot follow a wrong link or be a sixth", async () => {
    const order = await createOrder();
    await write(`/start o_${newToken()}`, 20);
    expect(sent.at(-1)!.text).toContain("ulab boʻlmadi");
    for (const chat of [21, 22, 23, 24, 25, 25, 26]) await write(`/start o_${order.token}`, chat);
    expect(sent.at(-1)!.text).toContain("ulab boʻlmadi");
    await write("/stop", 21);
    await move(order.id, "accepted");
    sent = [];
    await tell(order.id, userA);
    expect(sent.map(({ chat_id }) => chat_id).sort()).toEqual([22, 23, 24, 25]);
  });
});

describe("the tables", () => {
  const asB: Who = { role: "authenticated", user: userB };

  it("show a maker only that they are connected, never the chat", async () => {
    await write(`/start m_${await newCode()}`, 10);
    const asA: Who = { role: "authenticated", user: userA };
    expect(await run(asA, "select maker_id from public.telegram_makers")).toEqual([{ maker_id: makerA }]);
    expect(await run(asB, "select maker_id from public.telegram_makers")).toEqual([]);
    await expect(run(asA, "select chat_id from public.telegram_makers")).rejects.toThrow(/permission denied/);
    await run(asB, "delete from public.telegram_makers where maker_id = $1", [makerA]);
    expect(await run(server, "select * from public.telegram_makers")).toHaveLength(1);
    await run(asA, "delete from public.telegram_makers where maker_id = $1", [makerA]);
    expect(await run(server, "select * from public.telegram_makers")).toHaveLength(0);
  });

  it.each(["telegram_codes", "telegram_customers", "telegram_notices"])("keep %s to the server", async (table) => {
    await expect(run(asB, `select * from public.${table}`)).rejects.toThrow(/permission denied/);
    await expect(run({ role: "anon" }, `select * from public.${table}`)).rejects.toThrow(/permission denied/);
  });

  it("keep the server's functions to the server", async () => {
    await expect(run(asB, "select public.telegram_connect_maker('x', 1)")).rejects.toThrow(/permission denied/);
    await expect(run(asB, "select public.telegram_claim($1, 'new')", [newId()])).rejects.toThrow(/permission denied/);
    await expect(run({ role: "anon" }, "select public.telegram_new_code()")).rejects.toThrow(/permission denied/);
  });
});
