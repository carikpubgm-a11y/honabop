import type { Design } from "@/lib/contracts";
import { encodeDesign } from "@/lib/share";

export type ArWay = "iphone" | "android" | "none";

/** Opens the page with the camera sheet, e.g. from the QR code on a computer. */
export const AR_HASH = "#xona";
/** Android comes back here when the phone has no app that can show it. */
export const AR_MISSING_HASH = "#xona-yoq";

/** What this device can open. Asked only in the browser. */
export function arWay(): ArWay {
  const link = document.createElement("a");
  if (link.relList.supports?.("ar")) return "iphone";
  return /android/i.test(navigator.userAgent) ? "android" : "none";
}

export const glbPath = (design: Design) => `/api/ar/mebel.glb?d=${encodeDesign(design)}`;

/**
 * Google's Scene Viewer. https://developers.google.com/ar/develop/scene-viewer
 * The size is real, so it must not be changed by two fingers.
 */
export function sceneViewerUrl({ origin, design, title, back }: { origin: string; design: Design; title: string; back: string }): string {
  const query = new URLSearchParams({ file: origin + glbPath(design), mode: "ar_preferred", resizable: "false", title: title.slice(0, 60) });
  // An intent is not a form: a space is %20 there, not a plus.
  const parts = query.toString().replaceAll("+", "%20");
  return `intent://arvr.google.com/scene-viewer/1.1?${parts}#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;S.browser_fallback_url=${encodeURIComponent(back)};end;`;
}

/** Safari shows its camera view only for a link with rel="ar" and one picture inside. */
export function openQuickLook(url: string) {
  const link = document.createElement("a");
  link.rel = "ar";
  link.href = `${url}#allowsContentScaling=0`;
  link.download = "mebel.usdz";
  link.append(document.createElement("img"));
  link.style.display = "none";
  document.body.append(link);
  link.click();
  link.remove();
}
