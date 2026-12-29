/** The open sample maker behind /demo. */
export const DEMO_MAKER_SLUG = "namuna-usta";

/**
 * Where "Buyurtma berish" on the landing page leads. On a real server the open
 * sample cannot take orders, so the owner names the maker who receives them.
 */
export const ORDER_PATH = process.env.NEXT_PUBLIC_HOME_MAKER_SLUG ? `/m/${process.env.NEXT_PUBLIC_HOME_MAKER_SLUG}` : "/demo";

/** Absolute origin for links and QR codes. */
export const siteUrl = () =>
  process.env.NEXT_PUBLIC_SITE_URL || (typeof window === "undefined" ? "http://localhost:3000" : window.location.origin);
