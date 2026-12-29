import { DataError, makerSchema } from "@/lib/contracts";
import { toPublicMaker } from "@/lib/data/rules";
import { limitRate, respond } from "@/lib/data/server/http";
import { findMaker } from "@/lib/data/server/store";
import { t } from "@/lib/i18n";

export async function GET(request: Request, { params }: RouteContext<"/api/makers/[slug]">) {
  return respond(async () => {
    await limitRate(request, "read", 300, 600);
    const slug = makerSchema.shape.slug.safeParse((await params).slug);
    const found = slug.success ? await findMaker({ slug: slug.data }) : null;
    if (!found) throw new DataError("not-found", t.maker.data.makerNotFound);
    return toPublicMaker(found.maker);
  });
}
