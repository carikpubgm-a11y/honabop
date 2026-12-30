import { readPricing } from "@/lib/data/rows";
import { quoteVariants } from "@/lib/data/rules";
import { limitRate, readJson, respond } from "@/lib/data/server/http";
import { makerBySlug } from "@/lib/data/server/store";

/** The nine totals for one wardrobe. The body is the spec itself. */
export async function POST(request: Request, { params }: RouteContext<"/api/makers/[slug]/quotes">) {
  return respond(async () => {
    // Asked again after every change of size, by many phones behind one address.
    await limitRate(request, "quotes", 1200, 600);
    const spec = await readJson(request, 5_000);
    return quoteVariants(spec, readPricing(await makerBySlug((await params).slug)));
  });
}
