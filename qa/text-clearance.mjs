// Checks that the decorative flame/ribbon layer does not sit behind hero text.
// Renders the hero with and without the flame and counts changed pixels inside each rendered
// text line and button (4px side margin).
// Usage: node qa/text-clearance.mjs [baseUrl]
import sharp from 'sharp';
import { chromium } from 'playwright';

const base = process.argv[2] || 'http://127.0.0.1:4310/';
const TEXT = ['.hero__eyebrow', '.hero__title', '.hero__lead', '.hero__actions', '.hero__tagline'];
const browser = await chromium.launch({ channel: 'chrome' });
let worst = 0;
// ≤640px is excluded: the approved mobile mockup places the flame behind the dark headline on
// purpose. Mobile legibility is enforced by qa/hero-contrast.mjs instead (WCAG per text line).
for (const [w, h] of [[1440, 900], [1024, 768], [768, 1024]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  // tight boxes: each rendered text line (Range client rects) and each button
  const boxes = await page.evaluate((sels) => sels.flatMap((s) => {
    const e = document.querySelector(s);
    if (!e || getComputedStyle(e).display === 'none') return [];
    let rects;
    if (s === '.hero__actions') rects = [...e.querySelectorAll('.btn')].map((x) => x.getBoundingClientRect());
    else {
      // text nodes only: a range over the element would also return block-level child boxes
      rects = [];
      const tw = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
      for (let t = tw.nextNode(); t; t = tw.nextNode()) {
        if (!t.textContent.trim()) continue;
        const r = document.createRange(); r.selectNodeContents(t); rects.push(...r.getClientRects());
      }
    }
    return rects.filter((r) => r.width > 2).map((r) => ({ s, x: Math.max(0, Math.floor(r.left) - 4), y: Math.max(0, Math.floor(r.top)), w: Math.ceil(r.width) + 8, h: Math.ceil(r.height) }));
  }), TEXT);
  const a = await page.screenshot();
  await page.addStyleTag({ content: '.hero__flame{visibility:hidden!important}' });
  await page.waitForTimeout(100);
  const b = await page.screenshot();
  const [A, B] = await Promise.all([a, b].map((x) => sharp(x).removeAlpha().raw().toBuffer({ resolveWithObject: true })));
  const W = A.info.width;
  const per = {};
  boxes.forEach(({ s, x, y, w: bw, h: bh }) => {
    let d = 0;
    for (let yy = y; yy < Math.min(A.info.height, y + bh); yy++) for (let xx = x; xx < Math.min(W, x + bw); xx++) {
      const i = (yy * W + xx) * 3;
      if (Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]) > 12) d++;
    }
    per[s] = (per[s] || 0) + d;
  });
  worst = Math.max(worst, ...Object.values(per));
  console.log(`${w}px  flame pixels behind text → ${Object.entries(per).map(([k, v]) => `${k.replace('.hero__', '')}:${v}`).join('  ')}`);
  await page.close();
}
await browser.close();
process.exit(worst > 0 ? 1 : 0);
