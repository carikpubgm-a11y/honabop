import { limitRate, readJson, respond } from "@/lib/data/server/http";
import { saveDemoRequest } from "@/lib/data/server/workshop";

export async function POST(request: Request) {
  return respond(async () => {
    await limitRate(request, "demo-request", 5, 600);
    await saveDemoRequest(await readJson(request, 10_000));
    return { ok: true };
  }, 201);
}
