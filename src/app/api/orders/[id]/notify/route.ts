import { z } from "zod";
import { DataError } from "@/lib/contracts";
import { limitRate, respond } from "@/lib/data/server/http";
import { announceStatus } from "@/lib/data/server/telegram";
import { t } from "@/lib/i18n";

/** The maker's browser calls it after moving an order: the move itself goes straight to the database. */
export async function POST(request: Request, { params }: RouteContext<"/api/orders/[id]/notify">) {
  return respond(async () => {
    const accessToken = request.headers.get("authorization")?.match(/^Bearer ([\w.-]+)$/)?.[1];
    if (!accessToken) throw new DataError("unauthorized", t.maker.data.signInAgain);
    await limitRate(request, "notify", 120, 600);
    const id = z.uuid().safeParse((await params).id);
    if (!id.success) throw new DataError("not-found", t.maker.data.orderNotFound);
    await announceStatus(id.data, accessToken);
    return { ok: true };
  });
}
