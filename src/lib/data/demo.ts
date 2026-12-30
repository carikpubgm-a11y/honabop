import { z } from "zod";
import { DataError, makerSchema, orderSchema, type Maker, type Order, type Repository } from "@/lib/contracts";
import { t } from "@/lib/i18n";
import { DEMO_MAKER_SLUG } from "@/lib/site";
import { samplePriceList } from "@/lib/engine";
import { newId, newToken } from "./random";
import {
  applyMakerPatch,
  assertSameOrder,
  fingerprint,
  moveStatus,
  rulesAfterMove,
  parseDraft,
  priceDraft,
  quoteVariants,
  remeasure,
  toPublicMaker,
  toPublicOrder,
} from "./rules";

const MAKER_KEY = "xonabop.demo.maker";
const ORDERS_KEY = "xonabop.demo.orders";
const FIRST_NUMBER = 1001;

const storedOrderSchema = orderSchema.extend({ idempotencyKey: z.string(), fingerprint: z.string().default("") });
type StoredOrder = z.infer<typeof storedOrderSchema>;

const text = t.maker.data;
const notFound = () => new DataError("not-found", text.orderNotFound);

const seedMaker = (): Maker => ({
  id: "demo-maker",
  slug: DEMO_MAKER_SLUG,
  name: text.demoMakerName,
  phone: null,
  city: "",
  queueDays: 0,
  priceList: samplePriceList(),
});

const withoutKey = ({ idempotencyKey: _key, fingerprint: _fingerprint, ...order }: StoredOrder): Order => order;

/**
 * Everything lives in this browser. Every call reads storage again, so two
 * tabs see each other's changes. `getStorage` may throw: some browsers forbid
 * localStorage in private mode.
 */
export function createDemoRepository(getStorage: () => Storage): Repository {
  function read(key: string): unknown {
    let raw: string | null;
    try {
      raw = getStorage().getItem(key);
    } catch {
      return null;
    }
    if (raw === null) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  function write(key: string, value: unknown) {
    let storage: Storage;
    try {
      storage = getStorage();
    } catch {
      throw new DataError("storage-full", text.storageBlocked);
    }
    try {
      storage.setItem(key, JSON.stringify(value));
    } catch {
      throw new DataError("storage-full", text.storageFull);
    }
  }

  function loadMaker(): Maker {
    const result = makerSchema.safeParse(read(MAKER_KEY));
    return result.success ? result.data : seedMaker();
  }

  /** Records that no longer match the schema are kept, but not shown. */
  function loadOrders(): { orders: StoredOrder[]; unreadable: unknown[] } {
    const raw = read(ORDERS_KEY);
    const orders: StoredOrder[] = [];
    const unreadable: unknown[] = [];
    for (const item of Array.isArray(raw) ? raw : []) {
      const result = storedOrderSchema.safeParse(item);
      if (result.success) orders.push(result.data);
      else unreadable.push(item);
    }
    return { orders, unreadable };
  }

  const saveOrders = (orders: StoredOrder[], unreadable: unknown[]) => write(ORDERS_KEY, [...orders, ...unreadable]);

  function updateOrder(id: string, change: (order: Order) => Partial<Order>): Order {
    const { orders, unreadable } = loadOrders();
    const index = orders.findIndex((o) => o.id === id);
    const current = orders[index];
    if (!current) throw notFound();
    const updated = { ...current, ...change(withoutKey(current)) };
    saveOrders(orders.with(index, updated), unreadable);
    return withoutKey(updated);
  }

  /** /demo keeps working after the maker renames the link. */
  const isThisMaker = (maker: Maker, slug: string) => slug === maker.slug || slug === DEMO_MAKER_SLUG;

  return {
    mode: "demo",

    async getPublicMaker(slug) {
      const maker = loadMaker();
      return isThisMaker(maker, slug) ? toPublicMaker(maker) : null;
    },

    async getQuotes(slug, spec) {
      const maker = loadMaker();
      if (!isThisMaker(maker, slug)) throw new DataError("not-found", text.makerNotFound);
      return quoteVariants(spec, maker);
    },

    async createOrder(input) {
      const draft = parseDraft(input);
      const { orders, unreadable } = loadOrders();
      const maker = loadMaker();
      const repeated = orders.find((o) => o.idempotencyKey === draft.idempotencyKey);
      if (repeated) {
        assertSameOrder(repeated.fingerprint, draft);
        return toPublicOrder(withoutKey(repeated), maker.name);
      }

      if (!isThisMaker(maker, draft.makerSlug)) throw new DataError("not-found", text.makerNotFound);
      const { spec, quote } = priceDraft(draft, maker);
      const now = new Date().toISOString();
      const last = Math.max(FIRST_NUMBER - 1, ...orders.map((o) => Number(o.number.replace(/\D/g, "")) || 0));
      const order: StoredOrder = {
        id: newId(),
        number: `X-${last + 1}`,
        makerId: maker.id,
        token: newToken(),
        status: "new",
        history: [{ status: "new", at: now }],
        createdAt: now,
        room: draft.room,
        spec,
        selection: draft.selection,
        quote,
        customer: draft.customer,
        images: draft.images,
        siteMeasured: draft.room.mount === "freestanding",
        revision: 0,
        idempotencyKey: draft.idempotencyKey,
        fingerprint: fingerprint(draft),
      };
      saveOrders([order, ...orders], unreadable);
      return toPublicOrder(withoutKey(order), maker.name);
    },

    async getOrderByToken(token) {
      const order = loadOrders().orders.find((o) => o.token === token);
      return order ? toPublicOrder(withoutKey(order), loadMaker().name) : null;
    },

    async getCurrentMaker() {
      return loadMaker();
    },

    async saveMaker(patch) {
      const maker = applyMakerPatch(loadMaker(), patch);
      write(MAKER_KEY, maker);
      return maker;
    },

    async listOrders() {
      return loadOrders()
        .orders.map(withoutKey)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },

    async getOrder(id) {
      const order = loadOrders().orders.find((o) => o.id === id);
      return order ? withoutKey(order) : null;
    },

    async setOrderStatus(id, status) {
      return updateOrder(id, (order) => ({
        ...moveStatus(order, status, new Date().toISOString()),
        ...rulesAfterMove(order.status, status, loadMaker().hardwareRules),
      }));
    },

    async saveSiteMeasurement(id, room, spec) {
      return updateOrder(id, (order) => remeasure(order, room, spec, loadMaker()));
    },
  };
}
