// Captures viewport + full-page baselines at the four reference widths.
// Usage: node qa/baseline.mjs <baseUrl> <outDir>
import fs from 'node:fs';
import { chromium } from 'playwright';

const [, , base = 'http://127.0.0.1:4311/', outDir = 'qa/screenshots/baseline'] = process.argv;
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
for (const [w, h] of [[1440, 900], [1024, 768], [768, 1024], [390, 844]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 100)); }
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(400);
  const heroBottom = await page.evaluate(() => Math.round(document.querySelector('.hero').getBoundingClientRect().bottom + window.scrollY));
  await page.screenshot({ path: `${outDir}/home-${w}-viewport.png` });
  await page.screenshot({ path: `${outDir}/home-${w}-full.png`, fullPage: true });
  fs.writeFileSync(`${outDir}/home-${w}-hero-bottom.txt`, String(heroBottom));
  console.log(`${outDir}/home-${w}  heroBottom=${heroBottom}`);
  await page.close();
}
await browser.close();
