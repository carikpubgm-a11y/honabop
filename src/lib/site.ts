/** The open sample maker behind /demo. */
export const DEMO_MAKER_SLUG = "namuna-usta";

/**
 * Who receives the orders made on our own pages. On a real server the open
 * sample cannot take orders, so the owner names a maker.
 */
export const HOME_MAKER_SLUG = process.env.NEXT_PUBLIC_HOME_MAKER_SLUG || DEMO_MAKER_SLUG;

/** Where "Buyurtma berish" on our own pages leads. */
export const ORDER_PATH = "/konstruktor/shkaf";

/** Absolute origin for links and QR codes. */
export const siteUrl = () =>
  process.env.NEXT_PUBLIC_SITE_URL || (typeof window === "undefined" ? "http://localhost:3000" : window.location.origin);
