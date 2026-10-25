// Builds the photographic hero layers from the owner-approved business profile artwork.
// The profile PDF is only read. Pages are single flattened rasters (≈1055×1491), so each
// layer is cut from them: the brand flame (cover), rubble and wet ground (cover), and
// misty cliffs (cover + page 6). These are illustrative brand backdrops, not a real site.
// Usage: node scripts/build-hero-photo.mjs [--preview]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';

const PROFILE = process.env.PM_PROFILE || 'D:/Digital Agency/Pro_Madira/Pro Madira- Business Profile___.pdf';
const OUT = path.resolve('src/assets/img');
const PREVIEW = process.argv.includes('--preview') ? path.resolve('qa/hero-layers') : null;
if (PREVIEW) fs.mkdirSync(PREVIEW, { recursive: true });

/* ---------- read page rasters ---------- */
async function pageRaster(doc, n) {
  const page = await doc.getPage(n);
  const ops = await page.getOperatorList();
  const i = ops.fnArray.indexOf(pdfjs.OPS.paintImageXObject);
  const img = await new Promise((res) => page.objs.get(ops.argsArray[i][0], res));
  const channels = img.data.length / (img.width * img.height);
  const raw = { data: Buffer.from(img.data), width: img.width, height: img.height, channels };
  const sha = crypto.createHash('sha256').update(raw.data).digest('hex').slice(0, 16);
  console.log(`profile p${n}: ${img.width}x${img.height}, pixels sha256 ${sha}`);
  return raw;
}
const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(PROFILE)), disableFontFace: true, verbosity: 0 }).promise;
const cover = await pageRaster(doc, 1);
const p6 = await pageRaster(doc, 6);

const toSharp = (r) => sharp(r.data, { raw: { width: r.width, height: r.height, channels: r.channels } });
const crop = async (r, left, top, width, height) => {
  const { data, info } = await toSharp(r).extract({ left, top, width, height }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height, channels: 3 };
};
const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const rgba = (r, alphaAt) => {
  const out = Buffer.alloc(r.width * r.height * 4);
  for (let y = 0; y < r.height; y++) for (let x = 0; x < r.width; x++) {
    const i = y * r.width + x;
    out[i * 4] = r.data[i * 3]; out[i * 4 + 1] = r.data[i * 3 + 1]; out[i * 4 + 2] = r.data[i * 3 + 2];
    out[i * 4 + 3] = Math.round(255 * clamp(alphaAt(x, y, r.data[i * 3], r.data[i * 3 + 1], r.data[i * 3 + 2])));
  }
  return sharp(out, { raw: { width: r.width, height: r.height, channels: 4 } });
};
const hsv = (r, g, b) => {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: mx ? d / mx : 0, v: mx / 255, l: (r + g + b) / 3 };
};
const save = async (img, name, widths, opts = {}) => {
  const buf = await img.png().toBuffer();
  for (const w of widths) {
    const out = path.join(OUT, `${name}-${w}.webp`);
    const info = await sharp(buf).resize({ width: w, withoutEnlargement: true }).webp({ quality: opts.q || 80, alphaQuality: 90 }).toFile(out);
    console.log(`  ${path.basename(out)} ${info.width}x${info.height} ${(info.size / 1024).toFixed(0)} KB`);
  }
  if (PREVIEW) await sharp(buf).png().toFile(path.join(PREVIEW, `${name}.png`));
  return buf;
};

/* ---------- 1. Brand flame + silver ribbon (cover, top-left) ---------- */
async function flame() {
  const r = await crop(cover, 0, 0, 520, 852);
  const W = r.width, H = r.height;
  const alpha = new Float32Array(W * H);
  const px = (x, y) => { const i = (y * W + x) * 3; return hsv(r.data[i], r.data[i + 1], r.data[i + 2]); };
  // golden ribbon: saturated yellow-orange
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = px(x, y);
    const hue = clamp((c.h - 18) / 8) * clamp((66 - c.h) / 8);
    alpha[y * W + x] = clamp((c.s - 0.17) / 0.2) * clamp((c.v - 0.4) / 0.16) * hue;
  }
  // silver ribbon: the light, unsaturated band nearest the left of the golden ribbon on each row
  for (let y = 0; y < H; y++) {
    let xY = -1;
    for (let x = 0; x < W; x++) if (alpha[y * W + x] > 0.5) { xY = x; break; }
    if (xY < 0) continue;
    let x = xY - 1, a = -1, b = -1;
    for (; x >= Math.max(0, xY - 280); x--) {
      const c = px(x, y);
      const light = c.l > 160 && c.s < 0.13;
      if (light && b < 0) b = x;
      if (!light && b >= 0) { a = x + 1; break; }
    }
    if (b >= 0 && a < 0) a = Math.max(0, xY - 280);
    if (b < 0 || b - a < 4 || b - a > 120) continue;
    for (let k = a - 3; k <= b + 3; k++) {
      if (k < 0 || k >= W) continue;
      const c = px(k, y);
      alpha[y * W + k] = Math.max(alpha[y * W + k], clamp((c.l - 128) / 50) * (c.s < 0.18 ? 1 : 0));
    }
  }
  // fade the extreme tip where the cover's own machine roof begins
  for (let y = H - 40; y < H; y++) for (let x = 0; x < W; x++) alpha[y * W + x] *= clamp((H - y) / 40);
  const golden = await rgba(r, (x, y) => alpha[y * W + x]).png().toBuffer();

  // Silver ribbon: the cover's ribbon is translucent over rock, so it cannot be cut out.
  // It is re-rendered along the cover ribbon's path with tube shading and a specular edge.
  const PAD = 170; // canvas extends left of the cover crop so the ribbon can sit beside the flame
  const CW = W + PAD;
  // Crescent geometry from the approved Phase 1 hero (mockup-space units), mapped into this canvas
  // using the hero layout: old art 55.3% wide at -8.5%, new flame 64% wide at -21% of the rig width.
  const toCanvas = (u, v) => {
    const x = -0.085 + (u - 560) * (0.553 / 520), up = 0.085 + (420 - v) * (0.553 / 520);
    return [((x + 0.21) * CW) / 0.64, H - ((up - 0.12) * CW) / 0.64].map((n) => n.toFixed(1)).join(' ');
  };
  const P = (pts) => pts.map(([u, v]) => toCanvas(u, v));
  const outer = P([[470, -320], [520, -170], [545, -70], [585, 0], [640, 70], [720, 140], [800, 200], [860, 245], [920, 290], [965, 340]]);
  const inner = P([[930, 290], [880, 245], [820, 195], [745, 135], [680, 65], [650, 0], [610, -70], [590, -190], [590, -320]]);
  const crescent = `M${outer[0]}C${outer[1]} ${outer[2]} ${outer[3]}C${outer[4]} ${outer[5]} ${outer[6]}C${outer[7]} ${outer[8]} ${outer[9]}C${inner[0]} ${inner[1]} ${inner[2]}C${inner[3]} ${inner[4]} ${inner[5]}C${inner[6]} ${inner[7]} ${inner[8]}Z`;
  const edge = `M${outer[0]}C${outer[1]} ${outer[2]} ${outer[3]}C${outer[4]} ${outer[5]} ${outer[6]}C${outer[7]} ${outer[8]} ${outer[9]}`;
  const ribbon = `<svg xmlns="http://www.w3.org/2000/svg" width="${CW}" height="${H}">
  <defs>
    <linearGradient id="metal" x1="0" y1="1" x2="1" y2="0">
      <stop offset="0" stop-color="#8e9297"/><stop offset=".28" stop-color="#cfd2d5"/><stop offset=".5" stop-color="#ffffff"/>
      <stop offset=".68" stop-color="#e4e6e8"/><stop offset="1" stop-color="#a9adb1"/>
    </linearGradient>
    <filter id="soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation=".7"/></filter>
    <filter id="cast" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="10"/></filter>
  </defs>
  <path d="${crescent}" fill="#2b2f35" opacity=".14" filter="url(#cast)" transform="translate(12 14)"/>
  <g filter="url(#soft)">
    <path d="${crescent}" fill="url(#metal)"/>
    <path d="${edge}" fill="none" stroke="#ffffff" stroke-width="2.2" opacity=".9"/>
    <path d="${edge}" fill="none" stroke="#7d8186" stroke-width="1.2" opacity=".55" transform="translate(-2 2)"/>
  </g>
</svg>`;
  const composite = await sharp({ create: { width: CW, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: Buffer.from(ribbon), left: 0, top: 0 }, { input: golden, left: PAD, top: 0 }])
    .png().toBuffer();
  return save(sharp(composite), 'pro-madira-solutions-hero-flame-profile', [440, 674], { q: 88 });
}

/* ---------- 2. Environment: misty cliffs, mist, wet ground (1672×620) ---------- */
const mask = (w, h, fn) => {
  const b = Buffer.alloc(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) b[y * w + x] = Math.round(255 * clamp(fn(x, y)));
  return sharp(b, { raw: { width: w, height: h, channels: 1 } }).png().toBuffer();
};
const withMask = async (imgBuf, maskBuf) => sharp(imgBuf).removeAlpha().joinChannel(maskBuf).png().toBuffer();
const lerpLine = (pts) => (x) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
  }
  return pts[pts.length - 1][1];
};
const mirrorTile = async (buf, w, h, total) => {
  const flipped = await sharp(buf).flop().png().toBuffer();
  const parts = [];
  for (let x = 0, k = 0; x < total; x += w, k++) parts.push({ input: k % 2 ? flipped : buf, left: x, top: 0 });
  return sharp({ create: { width: Math.ceil(total / w) * w, height: h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(parts).png().toBuffer()
    .then((b) => sharp(b).extract({ left: 0, top: 0, width: total, height: h }).png().toBuffer());
};

// clips an overlay to the canvas so sharp can composite it at any offset
async function place(input, left, top, W, H, blend) {
  const m = await sharp(input).metadata();
  const x0 = Math.max(0, left), y0 = Math.max(0, top);
  const x1 = Math.min(W, left + m.width), y1 = Math.min(H, top + m.height);
  const clipped = await sharp(input).extract({ left: x0 - left, top: y0 - top, width: x1 - x0, height: y1 - y0 }).png().toBuffer();
  return { input: clipped, left: x0, top: y0, ...(blend ? { blend } : {}) };
}

async function environment() {
  const W = 1672, H = 620, HORIZON = 398;
  const sky = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f5f5f5"/><stop offset=".6" stop-color="#ebeced"/><stop offset="1" stop-color="#e2e3e4"/></linearGradient>
    <rect width="100%" height="100%" fill="url(#g)"/></svg>`;

  // right: page-6 cliffs, greyed and lifted so the sky drops out under multiply
  const cw = 315, ch = 380;
  const cliffSrc = await toSharp(await crop(p6, 740, 420, cw, ch)).grayscale().linear(1.5, -4).gamma(1.2).toColourspace('srgb').png().toBuffer();
  const cliffW = 720, cliffH = Math.round(ch * (cliffW / cw));
  const cliff = await sharp(cliffSrc).resize(cliffW, cliffH).blur(0.8).png().toBuffer();
  const cliffMask = await mask(cliffW, cliffH, (x, y) => clamp(x / 340) ** 1.4 * clamp(y / 150) * clamp((cliffH * 0.95 - y) / (cliffH * 0.45)));

  // left: the cover's dark cliff face below its silver ribbon
  const lw = 200, lh = 420;
  const lcSrc = await toSharp(await crop(cover, 0, 590, lw, lh)).grayscale().linear(1.05, 4).toColourspace('srgb').png().toBuffer();
  const ribbonLine = lerpLine([[0, 395 - 590], [130, 560 - 590], [200, 650 - 590], [260, 730 - 590]]);
  const lcScale = 1.25, lcW = Math.round(lw * lcScale), lcH = Math.round(lh * lcScale);
  const lc = await sharp(lcSrc).resize(lcW, lcH).png().toBuffer();
  const lcMask = await mask(lcW, lcH, (x, y) => {
    const sx = x / lcScale, sy = y / lcScale;
    const belowRibbon = clamp((sy - ribbonLine(sx) - 55) / 30); // keep rock clear of the translucent ribbon
    return belowRibbon * clamp((lcW - x) / 120) * clamp((lcH * 0.98 - y) / (lcH * 0.4));
  });

  // wet ground: cover strip right of the cover machine's reflections, mirror-tiled
  const gw = 435, gh = 95;
  const gSrc = await toSharp(await crop(cover, 620, 1050, gw, gh)).modulate({ saturation: 0.55 }).png().toBuffer();
  const gScale = 2.0, gW = Math.round(gw * gScale), gH = Math.round(gh * gScale);
  const gTile = await sharp(gSrc).resize(gW, gH).ensureAlpha().png().toBuffer();
  const ground = await mirrorTile(gTile, gW, gH, W);
  const groundMask = await mask(W, gH, (x, y) => clamp(y / 26));

  const mist = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs><filter id="b" x="-30%" y="-80%" width="160%" height="260%"><feGaussianBlur stdDeviation="30"/></filter></defs>
    <g filter="url(#b)" fill="#f3f3f4">
      <ellipse cx="1180" cy="${HORIZON - 38}" rx="520" ry="50" opacity=".9"/>
      <ellipse cx="1460" cy="${HORIZON - 120}" rx="300" ry="50" opacity=".6"/>
      <ellipse cx="420" cy="${HORIZON - 30}" rx="560" ry="60" opacity=".9"/>
      <ellipse cx="760" cy="300" rx="360" ry="130" opacity=".85"/>
      <ellipse cx="1250" cy="170" rx="260" ry="46" opacity=".35"/>
      <ellipse cx="1262" cy="196" rx="190" ry="72" opacity=".7"/>
    </g>
    <rect y="${HORIZON - 16}" width="${W}" height="22" fill="#eeeff0" filter="url(#b)" opacity=".5"/>
  </svg>`;

  const env = await sharp(Buffer.from(sky)).composite([
    await place(await withMask(cliff, cliffMask), W - cliffW + 40, 70, W, H, 'multiply'),
    await place(await withMask(lc, lcMask), 0, -40, W, H, 'multiply'),
    { input: Buffer.from(mist), left: 0, top: 0 },
    { input: await withMask(ground, groundMask), left: 0, top: HORIZON },
  ]).png().toBuffer();
  return save(sharp(env), 'pro-madira-solutions-hero-environment-profile', [960, 1672], { q: 78 });
}

/* ---------- 3. Foreground rubble from the cover (1672×420, transparent) ---------- */
async function rubble() {
  const W = 1672, H = 420;
  const gold = lerpLine([[0, 1068], [100, 1141], [150, 1166], [200, 1189], [350, 1236], [550, 1291], [600, 1303], [650, 1318], [700, 1333], [750, 1349], [800, 1367], [900, 1404], [1000, 1442], [1055, 1462]]);
  const bandBottom = lerpLine([[0, 1162], [300, 1324], [600, 1414], [850, 1494]]);

  // right pile: rubble above the cover's black band
  const rx = 440, ry = 1110, rw = 615, rh = 381;
  const rSrc = await toSharp(await crop(cover, rx, ry, rw, rh)).modulate({ saturation: 0.6 }).png().toBuffer();
  const rMask = await mask(rw, rh, (x, y) => clamp((gold(x + rx) - 7 - (y + ry)) / 9) * clamp((y + ry - 1125) / 95) * clamp(x / 200));
  const rs = 0.9, rW = Math.round(rw * rs), rH = Math.round(rh * rs);
  const right = await sharp(await withMask(rSrc, rMask)).resize(rW, rH).png().toBuffer();

  // left pile: the out-of-focus foreground rocks below the band
  const lx = 0, ly = 1150, lw = 640, lh = 341;
  const lSrc = await toSharp(await crop(cover, lx, ly, lw, lh)).modulate({ saturation: 0.6 }).png().toBuffer();
  const lMask = await mask(lw, lh, (x, y) => clamp((y + ly - bandBottom(x + lx) - 6) / 10) * clamp((lw - x) / 140));
  const ls = 0.95, lW = Math.round(lw * ls), lH = Math.round(lh * ls);
  const left = await sharp(await withMask(lSrc, lMask)).resize(lW, lH).png().toBuffer();

  // bed: pure rubble strip, mirror-tiled, slightly defocused, under everything
  const bw = 290, bh = 92;
  const bSrc = await toSharp(await crop(cover, 765, 1252, bw, bh)).modulate({ saturation: 0.55, brightness: 0.85 }).png().toBuffer();
  const bs = 1.45, bW = Math.round(bw * bs), bH = Math.round(bh * bs);
  const bTile = await sharp(bSrc).resize(bW, bH).blur(1.1).ensureAlpha().png().toBuffer();
  const bed = await mirrorTile(bTile, bW, bH, W);
  const bedMask = await mask(W, bH, (x, y) => clamp(y / 30));

  const out = await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([
    { input: await withMask(bed, bedMask), left: 0, top: H - bH },
    await place(right, W - rW, H - rH, W, H),
    await place(left, 0, H - lH + 20, W, H),
  ]).png().toBuffer();
  return save(sharp(out), 'pro-madira-solutions-hero-rubble-profile', [960, 1672], { q: 78 });
}

await flame();
await environment();
await rubble();
console.log('done');
