// Quick single screenshot helper. Usage: node qa/shot.mjs <url> <out.png> [width] [height] [fullPage]
import { chromium } from 'playwright';

const [, , url, out, w = '1440', h = '900', full = ''] = process.argv;
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) } });
page.on('console', (m) => { if (m.type() === 'error') console.log('console error:', m.text()); });
page.on('pageerror', (e) => console.log('page error:', e.message));
await page.goto(url, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts && document.fonts.ready);
await page.screenshot({ path: out, fullPage: full === 'full' });
await browser.close();
console.log(out);
