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

/* ---------- 1. Brand flame (cover, top-left) + one continuous silver ribbon ---------- */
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
  // keep only the flame body: largest connected region, with its interior highlight
  // streaks (pale, low-saturation folds) filled back in. Cover rock, the cover's own
  // translucent silver ribbon and isolated specks are dropped.
  const n = W * H, on = new Uint8Array(n);
  for (let i = 0; i < n; i++) on[i] = alpha[i] > 0.5 ? 1 : 0;
  const comp = new Int32Array(n).fill(-1);
  let best = -1, bestSize = 0;
  const flood = (seed, id, test) => {
    const st = [seed]; comp[seed] = id; let size = 0;
    while (st.length) {
      const j = st.pop(); size++;
      const x = j % W, y = (j / W) | 0;
      for (const k of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, y > 0 ? j - W : -1, y < H - 1 ? j + W : -1]) {
        if (k >= 0 && comp[k] === -1 && test(k)) { comp[k] = id; st.push(k); }
      }
    }
    return size;
  };
  for (let i = 0; i < n; i++) if (on[i] && comp[i] === -1) {
    const size = flood(i, i, (k) => on[k]);
    if (size > bestSize) { bestSize = size; best = i; }
  }
  const body = new Uint8Array(n);
  for (let i = 0; i < n; i++) body[i] = comp[i] === best ? 1 : 0;
  // fill holes: background regions not reachable from the crop border
  const outside = new Uint8Array(n), st = [];
  for (let x = 0; x < W; x++) st.push(x, (H - 1) * W + x);
  for (let y = 0; y < H; y++) st.push(y * W, y * W + W - 1);
  while (st.length) {
    const j = st.pop();
    if (outside[j] || body[j]) continue;
    outside[j] = 1;
    const x = j % W, y = (j / W) | 0;
    if (x > 0) st.push(j - 1); if (x < W - 1) st.push(j + 1); if (y > 0) st.push(j - W); if (y < H - 1) st.push(j + W);
  }
  for (let i = 0; i < n; i++) if (!outside[i]) body[i] = 1;
  // smooth, anti-aliased edge from the clean mask (no hue-noise jaggies)
  const maskBuf = Buffer.from(body.map((v) => v * 255));
  const soft = await sharp(maskBuf, { raw: { width: W, height: H, channels: 1 } }).blur(0.9).extractChannel(0).raw().toBuffer();
  for (let i = 0; i < n; i++) alpha[i] = clamp((soft[i] / 255 - 0.5) * 2.4 + 0.5);
  // edge colour decontamination: pixels near the edge take the flame's own interior colour,
  // so no dark rock or white page colour from the cover survives at the silhouette
  const interior = new Uint8Array(n);
  for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) {
    let all = 1;
    for (let dy = -3; dy <= 3 && all; dy++) for (let dx = -3; dx <= 3; dx++) if (!body[(y + dy) * W + x + dx]) { all = 0; break; }
    interior[y * W + x] = all;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (interior[i] || alpha[i] === 0) continue;
    let sr = 0, sg = 0, sb = 0, c = 0;
    for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
      const k = yy * W + xx;
      if (!interior[k]) continue;
      sr += r.data[k * 3]; sg += r.data[k * 3 + 1]; sb += r.data[k * 3 + 2]; c++;
    }
    if (c) { r.data[i * 3] = sr / c; r.data[i * 3 + 1] = sg / c; r.data[i * 3 + 2] = sb / c; }
  }
  const golden = await rgba(r, (x, y) => alpha[y * W + x]).png().toBuffer();

  // Silver ribbon: the cover's ribbon is translucent over rock, so it cannot be cut out cleanly.
  // It is one continuous vector crescent with a metallic gradient and a specular edge.
  const PAD = 170; // canvas extends left of the cover crop so the ribbon can sit beside the flame
  const CW = W + PAD;
  // Crescent geometry from the approved Phase 1 hero (mockup-space units), mapped into this canvas
  // using the hero layout: old art 55.3% wide at -8.5%, new flame 64% wide at -21% of the rig width.
  const toCanvas = (u, v) => {
    const x = -0.085 + (u - 560) * (0.553 / 520), up = 0.085 + (420 - v) * (0.553 / 520);
    return [((x + 0.21) * CW) / 0.64, H - ((up - 0.12) * CW) / 0.64].map((n) => n.toFixed(1)).join(' ');
  };
  // the upper ribbon leans right (0 at the tip, RIBBON_LEAN units at the top) so it clears the headline
  const RIBBON_LEAN = 70;
  const P = (pts) => pts.map(([u, v]) => toCanvas(u + RIBBON_LEAN * clamp((300 - v) / 640), v));
  // both ends start above the canvas so the ribbon never shows a flat cut; control points
  // either side of each join are collinear so the outline has no kinks
  const outer = P([[452, -400], [520, -170], [545, -70], [585, 0], [627, 73], [712, 142], [800, 200], [860, 245], [920, 290], [965, 340]]);
  const inner = P([[930, 290], [880, 245], [820, 195], [745, 135], [680, 65], [650, 0], [610, -70], [590, -190], [586, -400]]);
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
  </g>
</svg>`;
  const composite = await sharp({ create: { width: CW, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: Buffer.from(ribbon), left: 0, top: 0 }, { input: golden, left: PAD, top: 0 }])
    .png().toBuffer();
  return save(sharp(composite), 'pro-madira-solutions-hero-flame-profile', [440, 674], { q: 88 });
}

/* ---------- 2. Environment: misty cliffs, mist, wet ground (1672×620) ---------- */
// Masks are raw single-channel buffers, applied by interleaving RGBA explicitly (sharp's
// joinChannel with a 1-channel PNG gains sRGB bands instead of a single alpha band).
const mask = (w, h, fn) => {
  const data = Buffer.alloc(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data[y * w + x] = Math.round(255 * clamp(fn(x, y)));
  return { data, w, h };
};
const withMask = async (imgBuf, m) => {
  const { data, info } = await sharp(imgBuf).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  if (info.width !== m.w || info.height !== m.h) throw new Error(`mask ${m.w}x${m.h} does not match image ${info.width}x${info.height}`);
  const out = Buffer.alloc(m.w * m.h * 4);
  for (let i = 0; i < m.w * m.h; i++) {
    out[i * 4] = data[i * 3]; out[i * 4 + 1] = data[i * 3 + 1]; out[i * 4 + 2] = data[i * 3 + 2]; out[i * 4 + 3] = m.data[i];
  }
  return sharp(out, { raw: { width: m.w, height: m.h, channels: 4 } }).png().toBuffer();
};
const lerpLine = (pts) => (x) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
  }
  return pts[pts.length - 1][1];
};
// Tiles alternating normal / mirrored copies with a soft cross-fade over `overlap` px, so
// neither a hard seam nor an obvious mirror axis shows.
const blendTile = async (buf, w, h, total, overlap) => {
  const flipped = await sharp(buf).flop().png().toBuffer();
  const step = w - overlap;
  const fade = await mask(w, h, (x) => smooth(x / overlap));
  const parts = [];
  for (let x = 0, k = 0; x < total; x += step, k++) {
    const tile = k % 2 ? flipped : buf;
    parts.push({ input: k ? await withMask(tile, fade) : tile, left: x, top: 0 });
  }
  const wide = await sharp({ create: { width: parts.at(-1).left + w, height: h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(parts).png().toBuffer();
  return sharp(wide).extract({ left: 0, top: 0, width: total, height: h }).png().toBuffer();
};
const smooth = (t) => { const c = clamp(t); return c * c * (3 - 2 * c); };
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
  const CLIFF_TOP = 70;
  const cliffMask = await mask(cliffW, cliffH, (x, y) =>
    smooth(x / 300) * smooth(y / 110) * smooth((HORIZON - CLIFF_TOP + 6 - y) / 90));

  // left: the cover's dark cliff face below its silver ribbon
  const lw = 200, lh = 420;
  const lcSrc = await toSharp(await crop(cover, 0, 590, lw, lh)).grayscale().linear(1.05, 4).toColourspace('srgb').png().toBuffer();
  const ribbonLine = lerpLine([[0, 395 - 590], [130, 560 - 590], [200, 650 - 590], [260, 730 - 590]]);
  const lcScale = 1.25, lcW = Math.round(lw * lcScale), lcH = Math.round(lh * lcScale);
  const lc = await sharp(lcSrc).resize(lcW, lcH).png().toBuffer();
  const lcMask = await mask(lcW, lcH, (x, y) => {
    const sx = x / lcScale, sy = y / lcScale;
    const belowRibbon = (sy - ribbonLine(sx) - 55) / 90; // keep rock clear of the translucent ribbon
    return smooth(belowRibbon) * smooth((lcW * 0.95 - x) / (lcW * 0.42)) * smooth((lcH * 0.92 - y) / (lcH * 0.32));
  });

  // wet ground: cover strip right of the cover machine's reflections, mirror-tiled
  const gw = 435, gh = 95;
  const gSrc = await toSharp(await crop(cover, 620, 1050, gw, gh)).modulate({ saturation: 0.55 }).png().toBuffer();
  const GROUND_TOP = HORIZON - 14;
  const gW = Math.round(gw * 2.0), gH = H - GROUND_TOP; // reaches the canvas bottom
  const gTile = await sharp(gSrc).resize(gW, gH).ensureAlpha().png().toBuffer();
  const ground = await blendTile(gTile, gW, gH, W, Math.round(gW * 0.4));
  const groundMask = await mask(W, gH, (x, y) => smooth(y / 48));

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
  </svg>`;
  // soft haze sitting on the horizon, laid over the ground so its top edge melts into the mist
  const haze = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs><filter id="h" x="-5%" y="-200%" width="110%" height="500%"><feGaussianBlur stdDeviation="9"/></filter></defs>
    <rect y="${HORIZON - 12}" width="${W}" height="22" fill="#eeeff0" filter="url(#h)" opacity=".75"/>
  </svg>`;

  const env = await sharp(Buffer.from(sky)).composite([
    await place(await withMask(cliff, cliffMask), W - cliffW + 40, CLIFF_TOP, W, H, 'multiply'),
    await place(await withMask(lc, lcMask), 0, -40, W, H, 'multiply'),
    { input: Buffer.from(mist), left: 0, top: 0 },
    { input: await withMask(ground, groundMask), left: 0, top: GROUND_TOP },
    { input: Buffer.from(haze), left: 0, top: 0 },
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
  // starts below the cover's own wet-ground strip; soft left and top edges
  const rMask = await mask(rw, rh, (x, y) => clamp((gold(x + rx) - 7 - (y + ry)) / 9) * smooth((y + ry - 1190) / 70) * smooth(x / 260));
  const rs = 0.9, rW = Math.round(rw * rs), rH = Math.round(rh * rs);
  const right = await sharp(await withMask(rSrc, rMask)).resize(rW, rH).png().toBuffer();

  // left pile: the out-of-focus foreground rocks below the band
  const lx = 0, ly = 1150, lw = 640, lh = 341;
  const lSrc = await toSharp(await crop(cover, lx, ly, lw, lh)).modulate({ saturation: 0.6 }).png().toBuffer();
  const lMask = await mask(lw, lh, (x, y) => smooth((y + ly - bandBottom(x + lx) - 6) / 46) * smooth((lw - x) / 240));
  const ls = 0.95, lW = Math.round(lw * ls), lH = Math.round(lh * ls);
  const left = await sharp(await withMask(lSrc, lMask)).resize(lW, lH).png().toBuffer();

  // bed: pure rubble strip, mirror-tiled, slightly defocused, under everything
  const bw = 290, bh = 92;
  const bSrc = await toSharp(await crop(cover, 765, 1252, bw, bh)).modulate({ saturation: 0.55, brightness: 0.85 }).png().toBuffer();
  const bs = 1.45, bW = Math.round(bw * bs), bH = Math.round(bh * bs);
  const bTile = await sharp(bSrc).resize(bW, bH).blur(1.1).ensureAlpha().png().toBuffer();
  const bed = await mirrorTile(bTile, bW, bH, W);
  const bedMask = await mask(W, bH, (x, y) => smooth(y / (bH * 0.7)));

  const out = await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([
    { input: await withMask(bed, bedMask), left: 0, top: H - bH },
    await place(right, W - rW, H - rH, W, H),
    await place(left, 0, H - lH + 20, W, H),
  ]).png().toBuffer();
  return save(sharp(out), 'pro-madira-solutions-hero-rubble-profile', [960, 1672], { q: 78 });
}

/* ---------- 4. Mobile foreground: wet ground + dense rock field (1000×640, transparent top) ----------
   Used only by the ≤640px layout (CSS background inside the mobile media query), so desktop never
   loads it. Three cover regions, all real photography: right-hand wet ground with its specular
   sheen, sharp mid-ground rubble, and the out-of-focus foreground rocks below the cover's band. */
async function rockfield() {
  const W = 1000, H = 709;
  // each band is ONE cover region scaled to the full layer width: no tiling, seams or mirror axes
  const band = async (x, y, w, h, top, fadeTop, { sat = 0.6, bright = 1, blur = 0, contrast = 1 } = {}) => {
    const th = Math.round(h * (W / w));
    let img = toSharp(await crop(cover, x, y, w, h)).modulate({ saturation: sat, brightness: bright })
      .linear(contrast, 128 * (1 - contrast)).resize(W, th);
    if (blur) img = img.blur(blur);
    const rows = Math.min(th, H - top);
    const buf = await img.extract({ left: 0, top: 0, width: W, height: rows }).png().toBuffer();
    return { input: await withMask(buf, mask(W, rows, (_, yy) => smooth(yy / fadeTop))), left: 0, top };
  };
  const out = await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([
    await band(620, 1058, 435, 86, 60, 44, { bright: 0.6, contrast: 1.55 }),   // wet ground: darker, sheen kept as highlights
    await band(700, 1232, 355, 74, 140, 50, { bright: 0.7 }),                  // sharp mid rubble (above the cover's gold line)
    await band(700, 1240, 355, 100, 240, 90, { bright: 0.55, blur: 1.6 }),     // out-of-focus foreground (same rubble, nearer)
    await band(0, 1400, 380, 91, 470, 60, { bright: 0.5, blur: 3 }),           // deepest foreground (below the cover's band), covers tall heroes
  ]).png().toBuffer();
  return save(sharp(out), 'pro-madira-solutions-hero-rockfield-mobile-profile', [700, 1000], { q: 80 });
}

await flame();
await environment();
await rubble();
await rockfield();
console.log('done');
