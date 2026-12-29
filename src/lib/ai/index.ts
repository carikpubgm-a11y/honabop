import type { AiProvider } from "@/lib/contracts";
import { ruleProvider } from "./rule-provider";

/**
 * Today only the rule-based provider exists: it reads text and ignores images.
 *
 * Where ClaudeProvider plugs in later:
 * 1. `src/lib/ai/claude-provider.ts`, starting with `import "server-only"`,
 *    reads ANTHROPIC_API_KEY and implements AiProvider with name "claude".
 * 2. `src/app/api/ai/route.ts` calls it behind the same body limit and rate
 *    limit as the order route. The key never reaches the browser.
 * 3. The model's answer goes through `wardrobeSpecSchema.partial()` before it is
 *    used. A value that fails becomes a question, never a guess.
 * 4. Customer text and images are sent as user content, never as instructions.
 *    Price and final size still come from `src/lib/engine`.
 * 5. This function returns a small client of that route; callers do not change.
 */
export function getAiProvider(): AiProvider {
  return ruleProvider;
}
