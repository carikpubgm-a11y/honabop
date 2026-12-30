/**
 * Photographs the constructor for the second step on the home page.
 *
 *   npm run build && npx next start -p 3100 &
 *   node scripts/home-screen.cjs /tmp/konstruktor.png
 *   python -c "from PIL import Image; Image.open('/tmp/konstruktor.png').convert('RGB').save('public/hero/konstruktor.webp', quality=84)"
 */
const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1360, height: 850 }, deviceScaleFactor: 1.25 });
  await page.goto("http://localhost:3100/konstruktor/shkaf", { waitUntil: "load" });
  await page.waitForTimeout(12_000);
  await page.screenshot({ path: process.argv[2], clip: { x: 0, y: 36, width: 1360, height: 814 } });
  await browser.close();
})();
