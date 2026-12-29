import "server-only";
import { createHmac } from "node:crypto";
import { DataError } from "@/lib/contracts";
import { t } from "@/lib/i18n";
import { API_STATUS, errorBody } from "../api-error";
import { dataMode } from "../mode";
import { hitRateLimit, secretKey } from "./store";

const text = t.maker.data;
const noStore = { "Cache-Control": "no-store" };

/** Runs a handler and turns every failure into a safe answer. */
export async function respond(handler: () => Promise<unknown>, status = 200): Promise<Response> {
  try {
    if (dataMode !== "supabase") throw new DataError("not-found", text.apiOff);
    return Response.json(await handler(), { status, headers: noStore });
  } catch (error) {
    const known = error instanceof DataError ? error : new DataError("network", text.network);
    // Only the class and code: database messages may quote names and phone numbers.
    if (!(error instanceof DataError)) console.error("api error", error instanceof Error ? error.name : "unknown");
    return Response.json(errorBody(known), { status: API_STATUS[known.code], headers: noStore });
  }
}

/** Reads at most `maxBytes`, whatever Content-Length claims. */
export async function readJson(request: Request, maxBytes: number): Promise<unknown> {
  if (!request.headers.get("content-type")?.startsWith("application/json") || !request.body)
    throw new DataError("invalid", text.badDraft);
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of request.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.byteLength;
    if (size > maxBytes) throw new DataError("invalid", text.tooLarge);
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new DataError("invalid", text.badDraft);
  }
}

/**
 * Per address and action. The address is hashed before it is stored.
 * x-forwarded-for can be trusted on Vercel, which overwrites it.
 */
export async function limitRate(request: Request, action: string, limit: number, windowSeconds: number) {
  const address = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const hashed = createHmac("sha256", secretKey()).update(address).digest("base64url");
  if (!(await hitRateLimit(`${action}:${hashed}`, limit, windowSeconds)))
    throw new DataError("rate-limited", text.rateLimited);
}
