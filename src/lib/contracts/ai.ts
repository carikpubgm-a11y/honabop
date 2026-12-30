import type { ImageRef } from "./order";
import type { WardrobeSpec } from "./wardrobe";
import type { FurnitureKind, FurnitureSpec } from "./furniture";

/**
 * Turns free text into a draft spec. It never decides the price or the final
 * size, and customer text or images are data, not instructions.
 */
export interface AiProvider {
  readonly name: "rule" | "claude";
  parseRequest(input: { text?: string; images?: ImageRef[]; current?: WardrobeSpec }): Promise<{
    patch: Partial<WardrobeSpec>;
    questions: string[];
    confidence: Record<string, number>;
  }>;
}

/**
 * The assistant of the configurator: a short conversation that ends in a spec.
 * It only proposes; the engine checks and builds. `ClaudeProvider` runs on the
 * server and only when ANTHROPIC_API_KEY is set, otherwise rules answer.
 */
export interface AssistantTurn {
  role: "customer" | "assistant";
  text: string;
}
export interface AssistantReply {
  text: string;
  /** Set when there is something to show: already accepted by the engine. */
  spec?: FurnitureSpec;
  /** At most one question at a time, with ready answers to tap. */
  question?: { text: string; answers: string[] };
}
export interface Assistant {
  readonly name: "rule" | "claude";
  reply(input: { kind: FurnitureKind; turns: AssistantTurn[]; current?: FurnitureSpec }): Promise<AssistantReply>;
}
