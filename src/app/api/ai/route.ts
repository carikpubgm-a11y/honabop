import { z } from "zod";
import { FURNITURE_KINDS, kindOf, furnitureSpecSchema } from "@/lib/contracts";
import { claudeAssistant } from "@/lib/ai/claude-assistant";
import { allow } from "@/lib/ai/rate";
import { readJson } from "@/lib/data/server/http";
import { readyKinds } from "@/lib/engine";

const bodySchema = z.object({
  kind: z.enum(FURNITURE_KINDS),
  turns: z.array(z.object({ role: z.enum(["customer", "assistant"]), text: z.string().trim().min(1).max(600) })).min(1).max(16),
  current: furnitureSpecSchema,
});
const answer = (body: object, status: number) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** The browser falls back to its own rules on anything but 200. */
export async function POST(request: Request) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return answer({ error: "off" }, 404);
  const address = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!allow(address, Date.now())) return answer({ error: "rate-limited" }, 429);
  let body: unknown;
  try {
    body = await readJson(request, 20_000);
  } catch {
    return answer({ error: "invalid" }, 400);
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return answer({ error: "invalid" }, 400);
  const { kind, turns, current } = parsed.data;
  if (kindOf(current) !== kind || !readyKinds.includes(kind) || turns.at(-1)?.role !== "customer") return answer({ error: "invalid" }, 400);
  return answer(await claudeAssistant(key).reply({ kind, turns, current }), 200);
}
