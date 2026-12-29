/** The open sample maker behind /demo. */
export const DEMO_MAKER_SLUG = "namuna-usta";

/** Absolute origin for links and QR codes. */
export const siteUrl = () =>
  process.env.NEXT_PUBLIC_SITE_URL || (typeof window === "undefined" ? "http://localhost:3000" : window.location.origin);
