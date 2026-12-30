import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { t } from "@/lib/i18n";
import "./globals.css";

// The latin subset contains U+02BB and U+02BC, needed for oʻ and gʻ.
const onest = localFont({
  src: "../fonts/onest-latin.woff2",
  weight: "100 900",
  variable: "--font-onest",
  display: "swap",
});

// Condensed display face for headings, sizes and prices. U+02BB was added to it, see scripts/patch-display-font.py.
const display = localFont({
  src: "../fonts/display-latin.woff2",
  weight: "1 1000",
  variable: "--font-xonabop-display",
  display: "swap",
  adjustFontFallback: false,
});

// Customers may type their name in Cyrillic; downloaded only then.
const onestCyrillic = localFont({
  src: "../fonts/onest-cyrillic.woff2",
  weight: "100 900",
  variable: "--font-onest-cyrillic",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116" }],
});

// Ғ Қ Ҳ
const onestCyrillicExt = localFont({
  src: "../fonts/onest-cyrillic-ext.woff2",
  weight: "100 900",
  variable: "--font-onest-cyrillic-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0492-0493, U+049A-049B, U+04B2-04B3" }],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: { default: t.common.metaTitle, template: `%s | ${t.common.brand}` },
  description: t.common.metaDescription,
  openGraph: { title: t.common.metaTitle, description: t.common.metaDescription, locale: "uz_UZ", type: "website" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f6f6f3" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="uz" className={`${onest.variable} ${display.variable} ${onestCyrillic.variable} ${onestCyrillicExt.variable}`}>
      <body>
        <a
          href="#main"
          className="sr-only z-50 rounded-md bg-graphite px-4 py-3 text-paper focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
        >
          {t.common.skipToContent}
        </a>
        {children}
      </body>
    </html>
  );
}
