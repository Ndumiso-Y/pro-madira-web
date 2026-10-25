// Proves sections below the hero are unchanged between two builds: forces the same integer hero
// height in both (so sub-pixel hero fractions cannot shift the page), then pixel-diffs everything below.
// Usage: node qa/below-hero-diff.mjs <beforeUrl> <afterUrl> [width...]
import sharp from 'sharp';
import { chromium } from 'playwright';

const [, , beforeUrl, afterUrl, ...ws] = process.argv;
const widths = ws.length ? ws.map(Number) : [390, 360];
const HERO = 1400;
const browser = await chromium.launch({ channel: 'chrome' });
const grab = async (url, w) => {
  const page = await browser.newPage({ viewport: { width: w, height: 844 } });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: `.hero{height:${HERO}px!important;box-sizing:border-box}.site-header{position:absolute!important}` });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 100)); }
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(500);
  const buf = await page.screenshot({ fullPage: true });
  await page.close();
  return sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true });
};
let total = 0;
for (const w of widths) {
  const [b, a] = [await grab(beforeUrl, w), await grab(afterUrl, w)];
  const rows = Math.min(b.info.height, a.info.height) - HERO;
  let d = 0;
  for (let i = HERO * w * 3; i < (HERO + rows) * w * 3; i++) if (b.data[i] !== a.data[i]) d++;
  total += d;
  console.log(`${w}px: page below hero ${b.info.height - HERO}→${a.info.height - HERO}px tall, differing channel values: ${d}`);
}
await browser.close();
process.exit(total ? 1 : 0);
