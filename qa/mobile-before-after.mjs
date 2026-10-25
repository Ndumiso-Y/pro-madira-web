// Mobile before/after sheet (previous approved mobile | mockup | new build) and a 2× glass-card close-up.
// Usage: node qa/mobile-before-after.mjs <beforeUrl> <afterUrl> <outDir>
import fs from 'node:fs';
import sharp from 'sharp';
import { chromium } from 'playwright';

const [, , beforeUrl, afterUrl, outDir = 'qa/screenshots/mobile-fidelity'] = process.argv;
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const grab = async (url) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 1100 }, deviceScaleFactor: 2 });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  const card = await page.evaluate(() => { const r = document.querySelector('.cap').getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); });
  const shot = await page.screenshot();
  await page.close();
  return { shot, card };
};
const [b, a] = [await grab(beforeUrl), await grab(afterUrl)];
await browser.close();

const H = 1462;
const lab = (t, w = 780) => Buffer.from(`<svg width="${w}" height="44"><rect width="100%" height="100%" fill="#111"/><text x="14" y="30" font-size="24" font-family="Arial" font-weight="bold" fill="#fff">${t}</text></svg>`);
const top = (buf) => sharp(buf).extract({ left: 0, top: 0, width: 780, height: H }).png().toBuffer();
const ref = await sharp('docs/reference/approved-mobile-mockup-390.png').resize({ width: 780 }).png().toBuffer();
const sheet = await sharp({ create: { width: 780 * 3 + 40, height: H + 44, channels: 3, background: '#f05a00' } }).composite([
  { input: lab('BEFORE — previous mobile build'), left: 0, top: 0 }, { input: await top(b.shot), left: 0, top: 44 },
  { input: lab('APPROVED MOBILE MOCKUP'), left: 800, top: 0 }, { input: ref, left: 800, top: 44 },
  { input: lab('AFTER — fidelity rebuild'), left: 1600, top: 0 }, { input: await top(a.shot), left: 1600, top: 44 },
]).png().toBuffer();
await sharp(sheet).jpeg({ quality: 86 }).toFile(`${outDir}/compare-390-before-mockup-after.jpg`);

// glass close-up: card plus 24px of surrounding background, at 2× device pixels
const cropCard = (s, [x, y, w, h]) => {
  const left = Math.max(0, (x - 12) * 2), topY = Math.max(0, (y - 24) * 2);
  return sharp(s.shot).extract({ left, top: topY, width: Math.min(780 - left, (w + 70) * 2), height: Math.min(2200 - topY, (h + 48) * 2) }).png().toBuffer();
};
const cb = await cropCard(b, b.card), ca = await cropCard(a, a.card);
const [mb, ma] = [await sharp(cb).metadata(), await sharp(ca).metadata()];
const cw = Math.max(mb.width, ma.width);
const glass = await sharp({ create: { width: cw * 2 + 20, height: Math.max(mb.height, ma.height) + 44, channels: 3, background: '#f05a00' } }).composite([
  { input: lab('BEFORE — card glass (2×)', cw), left: 0, top: 0 }, { input: cb, left: 0, top: 44 },
  { input: lab('AFTER — card glass (2×)', cw), left: cw + 20, top: 0 }, { input: ca, left: cw + 20, top: 44 },
]).png().toBuffer();
await sharp(glass).jpeg({ quality: 88 }).toFile(`${outDir}/closeup-glass-card-before-after.jpg`);
console.log(`${outDir}/compare-390-before-mockup-after.jpg\n${outDir}/closeup-glass-card-before-after.jpg`);
