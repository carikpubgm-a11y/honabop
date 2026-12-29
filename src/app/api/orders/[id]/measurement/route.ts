import { z } from "zod";
import { DataError } from "@/lib/contracts";
import { limitRate, readJson, respond } from "@/lib/data/server/http";
import { saveMeasurement } from "@/lib/data/server/store";
import { t } from "@/lib/i18n";

const paramsSchema = z.object({ id: z.uuid() });
const bodySchema = z.object({ room: z.unknown(), spec: z.unknown() });

export async function POST(request: Request, { params }: RouteContext<"/api/orders/[id]/measurement">) {
  return respond(async () => {
    const accessToken = request.headers.get("authorization")?.match(/^Bearer ([\w.-]+)$/)?.[1];
    if (!accessToken) throw new DataError("unauthorized", t.maker.data.signInAgain);
    await limitRate(request, "measurement", 60, 600);
    const id = paramsSchema.safeParse(await params);
    if (!id.success) throw new DataError("not-found", t.maker.data.orderNotFound);
    const body = bodySchema.safeParse(await readJson(request, 20_000));
    if (!body.success) throw new DataError("invalid", t.maker.data.badSize);
    return saveMeasurement(id.data.id, accessToken, body.data.room, body.data.spec);
  });
}
