import { limitRate, readJson, respond } from "@/lib/data/server/http";
import { placeOrder } from "@/lib/data/server/store";
import { announceNewOrder } from "@/lib/data/server/telegram";

/** Three photos of 600 kB in base64, plus the form. Vercel stops at 4.5 MB. */
const MAX_BYTES = 2_500_000;

export async function POST(request: Request) {
  return respond(async () => {
    // Mobile operators put many phones behind one address, so not too strict.
    await limitRate(request, "order", 10, 600);
    const order = await placeOrder(await readJson(request, MAX_BYTES));
    announceNewOrder(order);
    return order;
  }, 201);
}
