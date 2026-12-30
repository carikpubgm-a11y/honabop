import { z } from "zod";
import { DataError } from "@/lib/contracts";
import { t } from "@/lib/i18n";

/** How a DataError travels from our API to the browser. */
export const API_STATUS: Record<DataError["code"], number> = {
  invalid: 400,
  unauthorized: 401,
  "not-found": 404,
  "price-changed": 409,
  conflict: 409,
  "rate-limited": 429,
  "storage-full": 507,
  network: 503,
};

const bodySchema = z.object({ error: z.object({ code: z.enum(Object.keys(API_STATUS) as [DataError["code"]]), message: z.string() }) });

export const errorBody = (error: DataError) => ({ error: { code: error.code, message: error.message } });

export function errorFromBody(body: unknown): DataError {
  const result = bodySchema.safeParse(body);
  if (!result.success) return new DataError("network", t.maker.data.network);
  return new DataError(result.data.error.code, result.data.error.message);
}
