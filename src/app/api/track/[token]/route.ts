import { DataError } from "@/lib/contracts";
import { limitRate, respond } from "@/lib/data/server/http";
import { findOrderByToken } from "@/lib/data/server/store";
import { t } from "@/lib/i18n";

export async function GET(request: Request, { params }: RouteContext<"/api/track/[token]">) {
  return respond(async () => {
    await limitRate(request, "read", 300, 600);
    const { token } = await params;
    const order = /^[\w-]{32,64}$/.test(token) ? await findOrderByToken(token) : null;
    if (!order) throw new DataError("not-found", t.maker.data.orderNotFound);
    return order;
  });
}
