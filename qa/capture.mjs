// Captures the QA screenshot set: viewport + full page at each reference width.
// Usage: node qa/capture.mjs [baseUrl] [label]
import fs from 'node:fs';
import { chromium } from 'playwright';

const base = process.argv[2] || 'http://127.0.0.1:4310/';
const label = process.argv[3] || 'final';
const outDir = `qa/screenshots/${label}`;
fs.mkdirSync(outDir, { recursive: true });
const WIDTHS = [[1440, 900], [1024, 768], [768, 1024], [390, 844]];

const browser = await chromium.launch({ channel: 'chrome' });
for (const [w, h] of WIDTHS) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  // walk the page so lazy images load, then return to the top
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 150)); }
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  await page.waitForLoadState('networkidle');
  const pending = await page.evaluate(() => Promise.race([
    Promise.all([...document.images].map((i) => i.complete ? 0 : new Promise((r) => { i.addEventListener('load', r); i.addEventListener('error', r); }))).then(() => []),
    new Promise((r) => setTimeout(() => r([...document.images].filter((i) => !i.complete).map((i) => i.currentSrc || i.src)), 8000)),
  ]));
  if (pending.length) console.log('images still loading:', pending);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${outDir}/home-${w}-viewport.png` });
  await page.screenshot({ path: `${outDir}/home-${w}-full.png`, fullPage: true });
  console.log(`${outDir}/home-${w}-{viewport,full}.png`);
  await page.close();
}
await browser.close();
