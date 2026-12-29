import type { ImageRef } from "./order";
import type { WardrobeSpec } from "./wardrobe";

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
