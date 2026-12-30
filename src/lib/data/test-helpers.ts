import type { OrderDraft, WardrobeSpec } from "@/lib/contracts";
import { buildWardrobe, quote, samplePriceList, specForSelection } from "@/lib/engine";
import { todayIso } from "@/lib/format";
import { DEMO_MAKER_SLUG } from "@/lib/site";
import { newId } from "./random";

export class MemoryStorage implements Storage {
  limit = Infinity;
  private items = new Map<string, string>();
  get length() {
    return this.items.size;
  }
  clear = () => this.items.clear();
  key = (index: number) => [...this.items.keys()][index] ?? null;
  getItem = (key: string) => this.items.get(key) ?? null;
  removeItem = (key: string) => void this.items.delete(key);
  setItem = (key: string, value: string) => {
    if (value.length > this.limit) throw new DOMException("full", "QuotaExceededError");
    this.items.set(key, value);
  };
}

/** At the sample prices, with the total they give unless `expectedTotal` says otherwise. */
type WardrobeDraft = OrderDraft & { spec: WardrobeSpec };

export function draft(change: Partial<WardrobeDraft> = {}): WardrobeDraft {
  const content = { ...DRAFT, idempotencyKey: newId(), ...change };
  const build = buildWardrobe(specForSelection(content.spec, content.selection));
  return { expectedTotal: quote(build, samplePriceList(), content.selection).total, ...content };
}

const DRAFT: Omit<WardrobeDraft, "expectedTotal" | "idempotencyKey"> = {
  makerSlug: DEMO_MAKER_SLUG,
  room: {
    widths: [1850, 1840, 1845],
    heights: [2300, 2300, 2300],
    depth: 620,
    ceiling: 2700,
    mount: "freestanding",
    sections: ["shelves", "rail", "drawers"],
    doors: true,
  },
  spec: {
    width: 1800,
    height: 2300,
    depth: 600,
    sections: ["shelves", "rail", "drawers"],
    doors: true,
    mount: "freestanding",
  },
  selection: { tier: "medium", variant: 1 },
  customer: {
    name: "Test Mijoz",
    phone: "+998901234567",
    address: "Toshkent, Chilonzor, 5-uy",
    floor: 3,
    hasLift: false,
    preferredDate: todayIso(),
    note: "",
  },
  images: [],
  measurementsConfirmed: true,
};
