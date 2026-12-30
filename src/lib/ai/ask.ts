import { z } from "zod";
import { furnitureSpecSchema, type Assistant, type AssistantReply } from "@/lib/contracts";
import { buildFurniture } from "@/lib/engine";
import { ruleAssistant } from "./rule-assistant";

const replySchema = z.object({
  text: z.string().min(1).max(2000),
  spec: furnitureSpecSchema.optional(),
  question: z.object({ text: z.string(), answers: z.array(z.string()).max(6) }).optional(),
});

/** From the browser: Claude when the server has a key, the rules otherwise or when it fails. */
export async function askAssistant(input: Parameters<Assistant["reply"]>[0], claude: boolean): Promise<AssistantReply> {
  if (claude) {
    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...input, turns: input.turns.slice(-12).map((turn) => ({ ...turn, text: turn.text.slice(0, 600) })) }),
        signal: AbortSignal.timeout(30_000),
      });
      const reply = response.ok ? replySchema.safeParse(await response.json()) : null;
      if (reply?.success && (!reply.data.spec || buildFurniture(reply.data.spec).ok)) return reply.data;
    } catch {
      // Offline or too slow: the rules below need no network.
    }
  }
  return ruleAssistant.reply(input);
}
