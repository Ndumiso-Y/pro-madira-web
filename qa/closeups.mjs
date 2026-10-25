// Close-up evidence for the hero: renders at 2× device pixels (200%) and crops regions
// relative to the machine and flame, then upscales the key crops again for 400% views.
// Usage: node qa/closeups.mjs <beforeUrl> <afterUrl> <outDir>
import fs from 'node:fs';
import sharp from 'sharp';
import { chromium } from 'playwright';

const [, , beforeUrl, afterUrl, outDir = 'qa/screenshots/cleanup-closeups'] = process.argv;
fs.mkdirSync(outDir, { recursive: true });

// regions as fractions of the machine box (x0, y0, x1, y1); ribbon regions use the hero box
const MACHINE = {
  'hose-loop': [0.44, 0.35, 0.62, 1.12],
  'boom-feed-gap': [0.74, 0.25, 0.92, 1.05],
  'feed-front': [0.86, 0.0, 1.01, 0.9],
  'carrier-underside': [0.02, 0.55, 0.45, 1.12],
};
const HERO = {
  'ribbon-headline': [0.3, 0.06, 0.62, 0.62],
  'flame-machine-join': [0.42, 0.25, 0.66, 0.75],
};

async function capture(url, tag) {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const boxes = await page.evaluate(() => {
    const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; };
    return { machine: r('.hero__machine'), hero: r('.hero') };
  });
  const shot = await page.screenshot();
  await browser.close();
  const out = {};
  const cut = async (name, [fx0, fy0, fx1, fy1], [L, T, Wd, Ht]) => {
    const left = Math.max(0, Math.round((L + fx0 * Wd) * 2)), top = Math.max(0, Math.round((T + fy0 * Ht) * 2));
    const width = Math.round((fx1 - fx0) * Wd * 2), height = Math.min(1800 - top, Math.round((fy1 - fy0) * Ht * 2));
    out[name] = await sharp(shot).extract({ left, top, width, height }).png().toBuffer();
  };
  for (const [k, v] of Object.entries(MACHINE)) await cut(k, v, boxes.machine);
  for (const [k, v] of Object.entries(HERO)) await cut(k, v, boxes.hero);
  return out;
}

const label = (t, w) => Buffer.from(`<svg width="${w}" height="30"><rect width="100%" height="100%" fill="#111"/><text x="10" y="21" font-size="15" font-family="Arial" font-weight="bold" fill="#fff">${t}</text></svg>`);
const pair = async (name, a, b, scale, suffix) => {
  const up = async (buf) => {
    const m = await sharp(buf).metadata();
    return sharp(buf).resize({ width: Math.round(m.width * scale), kernel: 'nearest' }).png().toBuffer();
  };
  const [A, B] = scale === 1 ? [a, b] : [await up(a), await up(b)];
  const m = await sharp(A).metadata();
  const W = m.width * 2 + 12, H = m.height + 30;
  await sharp({ create: { width: W, height: H, channels: 3, background: '#f05a00' } }).composite([
    { input: label(`BEFORE — ${name} (${suffix})`, m.width), left: 0, top: 0 }, { input: A, left: 0, top: 30 },
    { input: label(`AFTER — ${name} (${suffix})`, m.width), left: m.width + 12, top: 0 }, { input: B, left: m.width + 12, top: 30 },
  ]).jpeg({ quality: 88 }).toFile(`${outDir}/${name}-${suffix}.jpg`);
  console.log(`${outDir}/${name}-${suffix}.jpg`);
};

const before = await capture(beforeUrl, 'before');
const after = await capture(afterUrl, 'after');
for (const k of Object.keys(before)) await pair(k, before[k], after[k], 1, '200pct');
// 400%: centre crops of the densest cable areas, doubled again with nearest-neighbour
for (const k of ['hose-loop', 'boom-feed-gap', 'feed-front', 'ribbon-headline']) {
  const crop = async (buf) => {
    const m = await sharp(buf).metadata();
    const w = Math.round(m.width * 0.5), h = Math.round(m.height * 0.5);
    return sharp(buf).extract({ left: Math.round(m.width * 0.25), top: Math.round(m.height * 0.25), width: w, height: h }).png().toBuffer();
  };
  await pair(k, await crop(before[k]), await crop(after[k]), 2, '400pct');
}
