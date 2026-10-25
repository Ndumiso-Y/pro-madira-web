// Side-by-side: approved mobile mockup (390px reference) | live 390px render, plus key element boxes.
// Usage: node qa/mobile-vs-mockup.mjs [url] [out.jpg]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { chromium } from 'playwright';

const [, , url = 'http://127.0.0.1:4310/', out = 'qa/screenshots/mobile-fidelity/compare-390-mockup.jpg'] = process.argv;
const REF = 'docs/reference/approved-mobile-mockup-390.png';
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await page.goto(url, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(300);
const boxes = await page.evaluate(() => {
  const g = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round).join(','); };
  return {
    header: g('.site-header__bar'), logo: g('.brand img'), menu: g('.nav-toggle'), eyebrow: g('.hero__eyebrow'),
    title: g('.hero__title'), lead: g('.hero__lead'), cta: g('.hero__actions .btn--primary'), machine: g('.hero__machine'),
    flame: g('.hero__flame'), card1: g('.cap'), card2: g('.cap:nth-child(2)'), dots: g('.cap-dots'), hero: g('.hero'),
  };
});
console.log(JSON.stringify(boxes));
const shot = await sharp(await page.screenshot()).resize({ width: 780 }).extract({ left: 0, top: 0, width: 780, height: 1462 }).png().toBuffer();
await browser.close();
const ref = await sharp(REF).resize({ width: 780 }).png().toBuffer();
const lab = (t) => Buffer.from(`<svg width="780" height="44"><rect width="100%" height="100%" fill="#111"/><text x="14" y="30" font-size="24" font-family="Arial" font-weight="bold" fill="#fff">${t}</text></svg>`);
const sheet = await sharp({ create: { width: 780 * 2 + 20, height: 1462 + 44, channels: 3, background: '#f05a00' } }).composite([
  { input: lab('APPROVED MOBILE MOCKUP'), left: 0, top: 0 }, { input: ref, left: 0, top: 44 },
  { input: lab('LIVE BUILD — 390px'), left: 800, top: 0 }, { input: shot, left: 800, top: 44 },
]).png().toBuffer();
fs.mkdirSync(path.dirname(out), { recursive: true });
await sharp(sheet).jpeg({ quality: 86 }).toFile(out);
console.log(out);
