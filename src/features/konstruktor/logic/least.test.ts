import { expect, test } from "vitest";
import { selectionKey, type Quotes } from "@/features/configurator/logic/quotes";
import { FURNITURE_KINDS, TIERS, variantSchema } from "@/lib/contracts";
import { buildFurniture, defaultSpec, quote, samplePriceList, specForSelection } from "@/lib/engine";
import { t } from "@/lib/i18n";
import { isLeast, leastOf } from "./least";
import { picturedSample } from "./start";

const quotesOf = (spec: Parameters<typeof specForSelection>[0]): Quotes =>
  Object.fromEntries(
    TIERS.flatMap((tier) =>
      variantSchema.options.map(({ value: variant }) => {
        const build = buildFurniture(specForSelection(spec, { tier, variant }));
        if (!build.ok) throw new Error(tier);
        return [selectionKey({ tier, variant }), quote(build, samplePriceList(), { tier, variant })];
      }),
    ),
  ) as Quotes;

test.each(FURNITURE_KINDS)("%s: the first level is called the least only when it is", (kind) => {
  for (const spec of [defaultSpec(kind), picturedSample(kind)!.spec]) {
    const quotes = quotesOf(spec);
    const least = Math.min(...Object.values(quotes).map((one) => one.total));
    expect(isLeast(quotes, "economy")).toBe(leastOf(quotes, "economy") === least);
  }
});

test("a bookcase with a mirror costs less than one of plain boards, and the words follow", () => {
  expect(isLeast(quotesOf(picturedSample("bookcase")!.spec), "economy")).toBe(false);
  expect(t.konstruktor.look.economy(false)).not.toContain("arzon");
  expect(t.konstruktor.look.economy(true)).toContain("Eng arzoni");
});
