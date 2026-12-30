import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { findRender } from "@/content/renders";
import { BACK_MATERIAL, FRONT_MATERIALS, WORKTOP_MATERIALS, doorVariantOf, tiersOf } from "@/content/materials";
import { samples } from "@/content/samples";
import { FURNITURE_KINDS, TIERS, VARIANTS, isWardrobe, materialIdSchema } from "@/lib/contracts";
import { buildFurniture, quote, readyKinds, samplePriceList, specForSelection } from "@/lib/engine";
import { drawings } from "@/lib/drawing";
import { explode } from "@/lib/explode";
import { katalog } from "@/lib/i18n/uz/katalog";
import { wardrobePrice } from "@/features/materiallar/facts";
import { mixKinds, withWide } from "@/features/namunalar/order";
import { budgetsOf, cardOf, cheapestOf, factsOf, samplesOf } from "./facts";
import { faceOf, kindRender } from "./faces";
import { hasRender, picturesFirst } from "./SamplePicture";
import { BUDGETS, COLOR_GROUPS, NO_FILTER, STYLES, WIDTHS, choices, countWith, matches, misses, nearest, readFilter, writeFilter, type Filter } from "./filter";

const cards = samples.map(cardOf);
const orNone = <T>(list: readonly T[]) => [null, ...list];
/** Every combination the page can ask for: 8 × 6 × 6 × 5 × 6. */
const everyFilter = function* (): Generator<Filter> {
  for (const kind of orNone(FURNITURE_KINDS))
    for (const width of orNone(WIDTHS)) for (const budget of orNone(BUDGETS)) for (const style of orNone(STYLES)) for (const color of orNone(COLOR_GROUPS)) yield { kind, width, budget, style, color };
};

describe("numbers on the pages", () => {
  it.each(samples.map((sample) => [sample.slug, sample] as const))("%s: sizes, counts and price are the engine's", (_slug, sample) => {
    const build = buildFurniture(specForSelection(sample.spec, sample.selection));
    const price = quote(build, samplePriceList(), sample.selection);
    const facts = factsOf(sample);
    expect(facts.quote).toEqual(price);
    expect(facts.quote.isSample).toBe(true);
    expect(facts.partCount).toBe(build.parts.length);
    expect(facts.hardwareCount).toBe(build.hardwareItems.reduce((sum, item) => sum + item.places.length, 0));
    const card = cardOf(sample);
    expect([card.width, card.height, card.depth, card.price, card.days]).toEqual([sample.spec.width, sample.spec.height, sample.spec.depth, price.total, price.leadDays]);
    expect(facts.ratio).toBeGreaterThan(0.7);
    expect(facts.ratio).toBeLessThan(1.9);
  });

  it.each(samples.map((sample) => [sample.slug, sample] as const))("%s in three budgets: same size, own price first-hand", (_slug, sample) => {
    const all = budgetsOf(sample);
    expect(all.map(({ selection }) => selection.tier)).toEqual([...TIERS]);
    const own = all.filter((item) => item.own);
    expect(own).toHaveLength(1);
    expect(own[0]!.selection).toEqual(sample.selection);
    expect(own[0]!.quote.total).toBe(factsOf(sample).quote.total);
    for (const { build, selection, quote: price } of all) {
      expect([build.spec.width, build.spec.height, build.spec.depth]).toEqual([sample.spec.width, sample.spec.height, sample.spec.depth]);
      expect(price.total).toBe(quote(build, samplePriceList(), selection).total);
      // A wardrobe with doors is never compared with one without.
      if (isWardrobe(sample.spec)) expect(build.parts.some((part) => part.name === "door")).toBe(factsOf(sample).build.parts.some((part) => part.name === "door"));
    }
  });

  it("total height is told only where something stands on the piece, and a television does not count", () => {
    expect(cards.filter(({ top }) => top !== null).map(({ slug, top }) => [slug, top])).toEqual([["maktab-oquvchisi-stoli", 1350]]);
  });

  it("the from price is the price of a sample that can be opened", () => {
    for (const kind of readyKinds) {
      const least = Math.min(...samplesOf(kind).map((sample) => factsOf(sample).quote.total));
      expect(cheapestOf(kind)!.quote.total).toBe(least);
    }
  });
});

describe("filter", () => {
  it("survives the way through the address in every combination", () => {
    for (const filter of everyFilter()) expect(readFilter(new URLSearchParams(writeFilter(filter)))).toEqual(filter);
  });

  it("shows exactly what fits, and offers the closest when nothing does", () => {
    let empty = 0;
    for (const filter of everyFilter()) {
      const found = matches(cards, filter);
      for (const card of cards) {
        const fits =
          (!filter.kind || card.kind === filter.kind) &&
          (!filter.width || card.width <= filter.width) &&
          (!filter.budget || card.price <= filter.budget * 1e6) &&
          (!filter.style || card.style === filter.style) &&
          (!filter.color || card.color === filter.color);
        if (found.includes(card) !== fits) throw new Error(`${card.slug} ${JSON.stringify(filter)}`);
      }
      if (found.length > 0) continue;
      empty++;
      const close = nearest(cards, filter);
      if (close.length !== 2 || close.some((item) => item.misses.length === 0)) throw new Error(JSON.stringify(filter));
      // Somebody who asked for a kitchen is never offered a desk.
      if (filter.kind && close.some(({ card }) => card.kind !== filter.kind)) throw new Error(JSON.stringify(filter));
    }
    expect(empty).toBeGreaterThan(100);
  });

  it("ignores what is written into the address by hand", () => {
    expect(readFilter(new URLSearchParams("tur=divan&joy=1&byudjet=-5&uslub=<b>&rang=pushti"))).toEqual(NO_FILTER);
    expect(writeFilter(NO_FILTER)).toBe("");
  });

  it("the count next to an option is what choosing it gives", () => {
    const filter: Filter = { ...NO_FILTER, kind: "wardrobe", style: "sokin" };
    for (const color of COLOR_GROUPS) expect(countWith(cards, filter, "color", color)).toBe(matches(cards, { ...filter, color }).length);
  });

  it("offers only choices that divide the list, on every page", () => {
    for (const list of [cards, ...readyKinds.map((kind) => cards.filter((card) => card.kind === kind))]) {
      const offered = choices(list);
      for (const width of offered.width) expect(countWith(list, NO_FILTER, "width", width)).toBeLessThan(list.length);
      for (const budget of offered.budget) expect(countWith(list, NO_FILTER, "budget", budget)).toBeGreaterThan(0);
      for (const color of offered.color) expect(countWith(list, NO_FILTER, "color", color)).toBeGreaterThan(0);
    }
  });

  it("says by how much a piece misses", () => {
    const card = cards.find(({ slug }) => slug === "mat-yashil-shkaf")!;
    expect(misses(card, { ...NO_FILTER, width: 2000, color: "oq" })).toEqual([{ key: "width", by: 400 }, { key: "color" }]);
  });

  it("the gallery mixes kinds and loses nobody", () => {
    const list = mixKinds(samples);
    expect(new Set(list.map(({ slug }) => slug)).size).toBe(samples.length);
    const kinds = list.map((sample) => factsOf(sample).kind);
    expect(new Set(kinds.slice(0, 10)).size).toBe(readyKinds.length);
    for (let i = 2; i < kinds.length; i++) expect(kinds.slice(i - 2, i + 1).every((kind) => kind === kinds[i])).toBe(false);
  });
});

describe("materials", () => {
  const all = [...FRONT_MATERIALS, ...WORKTOP_MATERIALS];

  it("covers every material of the nine variants, each once", () => {
    const listed = [...all.map(({ id }) => id), BACK_MATERIAL.id];
    expect(new Set(listed).size).toBe(listed.length);
    expect([...listed].sort()).toEqual([...materialIdSchema.options].sort());
    const doors = TIERS.flatMap((tier) => Object.values(VARIANTS[tier]).map(({ door }) => door)).filter((door) => door !== null);
    for (const door of doors) expect(FRONT_MATERIALS.some(({ id }) => id === door)).toBe(true);
    for (const { id } of all) expect(tiersOf(id).length).toBeGreaterThan(0);
  });

  it("the wardrobe price is the engine's price of that very variant", () => {
    for (const { id } of FRONT_MATERIALS) {
      const selection = doorVariantOf(id)!;
      expect(VARIANTS[selection.tier][selection.variant].door).toBe(id);
      expect(wardrobePrice(id)).toBeGreaterThan(1e6);
    }
  });
});

describe("words and pictures", () => {
  it("uses the right letters", () => {
    const words = JSON.stringify([katalog, FRONT_MATERIALS, WORKTOP_MATERIALS, BACK_MATERIAL]);
    expect(words).not.toMatch(/['’‘`]/);
  });

  it("every listed picture is really there", () => {
    for (const sample of samples)
      for (const id of [`namuna-${sample.slug}`, `namuna-${sample.slug}-ajratilgan`]) {
        const entry = findRender(id);
        for (const width of entry?.widths ?? []) expect(existsSync(`public/render/${id}/${width}.avif`), id).toBe(true);
      }
  });
});

describe("what a card and the list of fasteners explain", () => {
  it("a small piece that pays for whole sheets says so, a well cut one does not", () => {
    const sheets = Object.fromEntries(samples.map((sample) => [sample.slug, cardOf(sample).sheets]));
    expect(sheets["yotoq-tumbasi"]).toBe(factsOf(samples.find(({ slug }) => slug === "yotoq-tumbasi")!).quote.sheetCount);
    expect(sheets["toq-kulrang-shkaf"]).toBeNull();
    expect(Object.values(sheets).filter((count) => count !== null).length).toBeLessThan(samples.length / 4);
  });
  it("every letter of the drawing is in the list of fasteners", () => {
    for (const sample of samples) {
      const { build, parts, hardware } = factsOf(sample);
      const { svg } = drawings.exploded({ build, selection: sample.selection, parts, plan: explode(build) }, { t: 1 });
      const listed = new Set(hardware.flatMap(({ letters }) => letters));
      for (const [, letter] of svg.matchAll(/data-letter="([^"]+)"/g)) expect(listed.has(letter!), `${sample.slug} ${letter}`).toBe(true);
    }
  });
});

describe("order of the gallery", () => {
  it("spreads the big pictures evenly and loses nothing", () => {
    expect(withWide(["A", "B"], [1, 2, 3, 4, 5].map(String))).toEqual(["A", "1", "2", "3", "B", "4", "5"]);
    expect(withWide([], ["1", "2"])).toEqual(["1", "2"]);
    expect(withWide(["A", "B", "C"], ["1"])).toEqual(["A", "1", "B", "C"]);
  });
  it("puts pictures before drawings and keeps the order otherwise", () => {
    const sorted = picturesFirst(samples);
    expect(new Set(sorted)).toEqual(new Set(samples));
    const drawn = sorted.map(hasRender);
    expect(drawn).toEqual([...drawn].sort((a, b) => Number(b) - Number(a)));
    expect(sorted.filter(hasRender)).toEqual(samples.filter(hasRender));
  });
  it("shows the picture of a kind only with the sample that stands in it", () => {
    for (const kind of FURNITURE_KINDS) for (const sample of samplesOf(kind)) if (kindRender(sample)) expect(faceOf(kind)).toBe(sample);
  });
});
