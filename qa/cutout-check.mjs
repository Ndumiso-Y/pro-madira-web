// Measures cut-out quality: light opaque fringe pixels next to transparency, residual
// opaque near-white background, and how many genuine light machine pixels survive.
// Usage: node qa/cutout-check.mjs <keyed-full.png> [source.png]
import sharp from 'sharp';
const [, , keyedPath, srcPath = 'D:/Digital Agency/Pro_Madira/ProMadira_Website_Assets_READY/Website_Assets_SEO_GEO/enhanced-review/tmm/pro-madira-solutions-red-drill-rig-cutout-wide-03.png'] = process.argv;
const k = await sharp(keyedPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = k.info.width, H = k.info.height, d = k.data;
const A = (x, y) => d[(y * W + x) * 4 + 3];
let fringe = 0, whiteOpaque = 0, lightKept = 0;
for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) {
  const i = (y * W + x) * 4;
  if (d[i + 3] < 128) continue;
  const mn = Math.min(d[i], d[i + 1], d[i + 2]), ch = Math.max(d[i], d[i + 1], d[i + 2]) - mn;
  const light = mn >= 225 && ch <= 15;
  if (!light) continue;
  lightKept++;
  let nearClear = false;
  for (let dy = -3; dy <= 3 && !nearClear; dy++) for (let dx = -3; dx <= 3; dx++) if (A(x + dx, y + dy) < 20) { nearClear = true; break; }
  if (nearClear) fringe++;
  if (mn >= 245) whiteOpaque++;
}
console.log(JSON.stringify({ image: keyedPath.split(/[\/]/).pop(), size: `${W}x${H}`, lightFringeNextToTransparency: fringe, opaqueNearWhite245: whiteOpaque, lightMachinePixelsKept: lightKept }));
