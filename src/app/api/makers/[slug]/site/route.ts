import { limitRate, respond } from "@/lib/data/server/http";
import { siteBySlug } from "@/lib/data/server/workshop";

/** The public face of a maker's shop, or null. */
export async function GET(request: Request, { params }: RouteContext<"/api/makers/[slug]/site">) {
  return respond(async () => {
    await limitRate(request, "read", 300, 600);
    return siteBySlug((await params).slug);
  });
}
