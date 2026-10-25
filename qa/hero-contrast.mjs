// Worst-case contrast of hero copy against the rendered backdrop: hides the text, then finds the
// darkest backdrop pixel behind each rendered text line and checks the WCAG ratio for that line's colour.
// Usage: node qa/hero-contrast.mjs [baseUrl]
import sharp from 'sharp';
import { chromium } from 'playwright';

const base = process.argv[2] || 'http://127.0.0.1:4310/';
const lum = ([r, g, b]) => [r, g, b].map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const browser = await chromium.launch({ channel: 'chrome' });
let fail = 0;
for (const [w, h] of [[1440, 900], [1024, 768], [768, 1024], [600, 960], [430, 932], [390, 844], [360, 800]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const lines = await page.evaluate(() => {
    const out = [];
    for (const sel of ['.hero__eyebrow', '.hero__title', '.hero__lead']) {
      const e = document.querySelector(sel);
      const tw = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
      for (let t = tw.nextNode(); t; t = tw.nextNode()) {
        if (!t.textContent.trim() || t.parentElement.closest('[aria-hidden="true"]')) continue; // decorative separators
        const cs = getComputedStyle(t.parentElement);
        const large = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && Number(cs.fontWeight) >= 700);
        const rgb = cs.color.match(/\d+/g).slice(0, 3).map(Number);
        const r = document.createRange(); r.selectNodeContents(t);
        for (const b of r.getClientRects()) if (b.width > 2) out.push({ sel, rgb, large, x: Math.floor(b.left), y: Math.floor(b.top), w: Math.ceil(b.width), h: Math.ceil(b.height) });
      }
    }
    return out;
  });
  await page.addStyleTag({ content: '.hero__content{visibility:hidden!important}' });
  await page.waitForTimeout(100);
  const { data, info } = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const worst = {};
  for (const l of lines) {
    let min = [255, 255, 255], minL = 2;
    for (let y = l.y; y < Math.min(info.height, l.y + l.h); y++) for (let x = Math.max(0, l.x); x < Math.min(info.width, l.x + l.w); x++) {
      const i = (y * info.width + x) * 3, px = [data[i], data[i + 1], data[i + 2]], L = lum(px);
      if (L < minL) { minL = L; min = px; }
    }
    const r = ratio(l.rgb, min), need = l.large ? 3 : 4.5;
    const key = l.sel.replace('.hero__', '') + (l.large ? '' : ' (small)');
    if (!worst[key] || r < worst[key].r) worst[key] = { r, need };
    if (r < need) fail++;
  }
  console.log(`${w}px  ` + Object.entries(worst).map(([k, v]) => `${k} ${v.r.toFixed(2)}:1${v.r < v.need ? ' FAIL' : ''}`).join('   '));
  await page.close();
}
await browser.close();
process.exit(fail ? 1 : 0);
