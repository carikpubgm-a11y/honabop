import { designSchema, KIND_SLUGS, kindOf, type Design } from "@/lib/contracts";

/** Longest link part that is read. A real design takes under 2 KB. */
const MAX_LENGTH = 8000;

/** A design as text that is safe inside an address. */
export function encodeDesign({ spec, selection }: Design): string {
  return btoa(JSON.stringify({ spec, selection })).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

/** null for anything that is not a design: a link may come from anyone. */
export function decodeDesign(text: string | null | undefined): Design | null {
  if (!text || text.length > MAX_LENGTH) return null;
  try {
    const parsed = designSchema.safeParse(JSON.parse(atob(text.replaceAll("-", "+").replaceAll("_", "/"))));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Address that opens the design in the constructor. */
export const designPath = (design: Design) => `/konstruktor/${KIND_SLUGS[kindOf(design.spec)]}?d=${encodeDesign(design)}`;
