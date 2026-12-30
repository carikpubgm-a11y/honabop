import type { Drawing } from "@/lib/contracts";
import { downloadFile } from "@/features/maker/csv";

const FAMILY = "Xonabop Display";

/** The display face as a data URL, found in the styles of the page itself. */
async function fontData(): Promise<string | null> {
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-xonabop-display").split(",")[0]?.replaceAll(/["']/g, "").trim();
  if (!family) return null;
  for (const sheet of document.styleSheets) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue; // Styles of another origin.
    }
    for (const rule of rules) {
      if (!(rule instanceof CSSFontFaceRule) || rule.style.getPropertyValue("font-family").replaceAll(/["']/g, "") !== family) continue;
      const url = /url\(["']?([^"')]+)/.exec(rule.style.getPropertyValue("src"))?.[1];
      if (!url) continue;
      const blob = await (await fetch(new URL(url, sheet.href ?? location.href))).blob();
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });
    }
  }
  return null;
}

/** An SVG that looks the same on any computer: the letters travel inside the file. */
export async function downloadDrawing(name: string, { svg }: Drawing) {
  const font = await fontData().catch(() => null);
  const style = font ? `<style>@font-face{font-family:"${FAMILY}";src:url(${font}) format("woff2");font-weight:1 1000}</style>` : "";
  const content = svg.replace(/^<svg[^>]*>/, (open) => `${open}${style}`);
  const url = URL.createObjectURL(new Blob([content], { type: "image/svg+xml" }));
  downloadFile(name, url);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
