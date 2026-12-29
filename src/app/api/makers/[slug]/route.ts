import { toPublicMaker } from "@/lib/data/rules";
import { limitRate, respond } from "@/lib/data/server/http";
import { makerBySlug } from "@/lib/data/server/store";

export async function GET(request: Request, { params }: RouteContext<"/api/makers/[slug]">) {
  return respond(async () => {
    await limitRate(request, "read", 300, 600);
    return toPublicMaker(await makerBySlug((await params).slug));
  });
}
