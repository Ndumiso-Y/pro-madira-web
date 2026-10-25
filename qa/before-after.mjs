// Hero refinement QA: captures AFTER shots, builds mockup / before / after sheets, and
// pixel-compares everything below the hero against the pre-change full-page capture.
// Usage: node qa/before-after.mjs [baseUrl] [beforeDir] [afterDir] [fullPageBaselineDir]
import fs from 'node:fs';
import sharp from 'sharp';
import { chromium } from 'playwright';

const base = process.argv[2] || 'http://127.0.0.1:4311/';
const BEFORE = process.argv[3] || 'hero-before', AFTER = process.argv[4] || 'hero-after', BASELINE = process.argv[5] || 'final';
const DIR = 'qa/screenshots';
const MOCKUP = 'D:/Digital Agency/Pro_Madira/approved-homepage-mockup.png.png';
const SIZES = [[1440, 900], [1024, 768], [390, 844]];
fs.mkdirSync(`${DIR}/${AFTER}`, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome' });
const heroBottom = {};
for (const [w, h] of SIZES) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  heroBottom[w] = await page.evaluate(() => Math.round(document.querySelector('.hero').getBoundingClientRect().bottom));
  await page.screenshot({ path: `${DIR}/${AFTER}/hero-${w}.png` });
  if (w !== 1024) {
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 120)); }
      window.scrollTo({ top: 0, behavior: 'instant' });
    });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${DIR}/${AFTER}/home-${w}-full.png`, fullPage: true });
  }
  await page.close();
}
await browser.close();

const label = (text, w) => Buffer.from(`<svg width="${w}" height="34"><rect width="100%" height="100%" fill="#111"/><text x="12" y="23" font-size="16" font-family="Arial" font-weight="bold" fill="#fff">${text}</text></svg>`);
async function sheet(w, out) {
  const tiles = [];
  if (w >= 1024) tiles.push(['APPROVED MOCKUP', await sharp(MOCKUP).resize({ width: w }).png().toBuffer()]);
  const crop = async (f) => {
    const m = await sharp(f).metadata();
    return sharp(f).extract({ left: 0, top: 0, width: w, height: Math.min(m.height, w >= 1024 ? Math.round(w * 941 / 1672) + 40 : m.height) }).png().toBuffer();
  };
  tiles.push([`BEFORE (${BEFORE})`, await crop(`${DIR}/${BEFORE}/hero-${w}.png`)]);
  tiles.push([`AFTER (${AFTER})`, await crop(`${DIR}/${AFTER}/hero-${w}.png`)]);
  const vertical = w >= 1024;
  const metas = await Promise.all(tiles.map(([, b]) => sharp(b).metadata()));
  const W = vertical ? w : metas.reduce((s, m) => s + m.width + 12, -12);
  const H = vertical ? metas.reduce((s, m) => s + m.height + 34 + 8, -8) : Math.max(...metas.map((m) => m.height)) + 34;
  const comps = [];
  let x = 0, y = 0;
  tiles.forEach(([t, b], i) => {
    comps.push({ input: label(t, metas[i].width), left: x, top: y });
    comps.push({ input: b, left: x, top: y + 34 });
    if (vertical) y += metas[i].height + 34 + 8; else x += metas[i].width + 12;
  });
  await sharp({ create: { width: W, height: H, channels: 3, background: '#f05a00' } }).composite(comps).jpeg({ quality: 84 }).toFile(out);
  console.log(out);
}
for (const [w] of SIZES) await sheet(w, `${DIR}/${AFTER}/compare-${w}-mockup-before-after.jpg`);

// below-hero regression: compare pixels after the hero against the Phase 1 full-page capture
for (const w of [1440, 390]) {
  const before = `${DIR}/${BASELINE}/home-${w}-full.png`, after = `${DIR}/${AFTER}/home-${w}-full.png`;
  const [mb, ma] = await Promise.all([sharp(before).metadata(), sharp(after).metadata()]);
  const top = heroBottom[w] + 2, height = Math.min(mb.height, ma.height) - top;
  const grab = (f) => sharp(f).extract({ left: 0, top, width: w, height }).removeAlpha().raw().toBuffer();
  const [a, b] = await Promise.all([grab(before), grab(after)]);
  let diff = 0;
  for (let i = 0; i < a.length; i += 3) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) diff++;
  const pct = (100 * diff) / (a.length / 3);
  console.log(`below-hero ${w}px: page height ${mb.height}→${ma.height}, ${diff} px differ (${pct.toFixed(3)}%) from y=${top}`);
}
