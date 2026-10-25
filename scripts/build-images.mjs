// Generates optimised web derivatives from the prepared asset folder.
// Source files are only ever read; every output is a new file in src/assets/img.
// Output names keep the prepared base filename and append the pixel width.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const SOURCE = process.env.PM_ASSETS ||
  'D:/Digital Agency/Pro_Madira/ProMadira_Website_Assets_READY/Website_Assets_SEO_GEO';
const OUT = path.resolve('src/assets/img');
fs.mkdirSync(OUT, { recursive: true });

const PHOTOS = [
  'source-photos/tmm/pro-madira-solutions-tmm-red-equipment-02.jpeg',
  'source-photos/tmm/pro-madira-solutions-tmm-chassis-yard-03.jpeg',
  'source-photos/tmm/pro-madira-solutions-tmm-machine-lowbed-01.jpeg',
  'source-photos/workshop/pro-madira-solutions-workshop-welding-01.jpeg',
  'source-photos/workshop/pro-madira-solutions-workshop-bucket-frame-01.jpeg',
  'source-photos/ventilation-materials/pro-madira-solutions-material-yellow-coils-01.jpeg',
  'source-photos/ventilation-materials/pro-madira-solutions-material-pipes-01.jpeg',
  'source-photos/operations/pro-madira-solutions-operations-forklift-01.jpeg',
  'source-photos/operations/pro-madira-solutions-logistics-lowbed-trailer-01.jpeg',
  'source-photos/spares/pro-madira-solutions-spares-assorted-01.jpeg',
];
const PHOTO_WIDTHS = [480, 800, 1200];

const LOGO = 'branding/pro-madira-solutions-transparent-logo.png';
const LOGO_BOX = { left: 380, top: 225, width: 830, height: 515 }; // measured alpha bbox + padding
const MARK_BOX = { left: 386, top: 225, width: 302, height: 515 }; // flame symbol only

const HERO = 'enhanced-review/tmm/pro-madira-solutions-red-drill-rig-cutout-wide-03.png';
const HERO_WIDTHS = [720, 1100, 1600];

const base = (p) => path.basename(p).replace(/\.[^.]+$/, '');
const log = [];

async function photos() {
  for (const rel of PHOTOS) {
    const src = path.join(SOURCE, rel);
    const meta = await sharp(src).rotate().metadata();
    for (const w of PHOTO_WIDTHS) {
      if (w > meta.width) continue;
      const out = path.join(OUT, `${base(rel)}-${w}.webp`);
      const info = await sharp(src).rotate().resize({ width: w }).webp({ quality: 76 }).toFile(out);
      log.push([path.basename(out), info.width, info.height, info.size]);
    }
  }
}

async function logo() {
  const src = path.join(SOURCE, LOGO);
  for (const w of [240, 480]) {
    const out = path.join(OUT, `${base(LOGO)}-${w}.webp`);
    const info = await sharp(src).extract(LOGO_BOX).resize({ width: w }).webp({ quality: 90, alphaQuality: 100 }).toFile(out);
    log.push([path.basename(out), info.width, info.height, info.size]);
  }
  // PNG fallback for social previews / email clients
  const png = path.join(OUT, `${base(LOGO)}-480.png`);
  await sharp(src).extract(LOGO_BOX).resize({ width: 480 }).png({ compressionLevel: 9 }).toFile(png);
  // Flame mark alone, for watermarks and favicons
  const mark = path.join(OUT, `${base(LOGO)}-mark-400.webp`);
  const mi = await sharp(src).extract(MARK_BOX).resize({ height: 400 }).webp({ quality: 90 }).toFile(mark);
  log.push([path.basename(mark), mi.width, mi.height, mi.size]);
  const square = await sharp(src).extract(MARK_BOX)
    .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  await sharp(square).resize(32, 32).png().toFile(path.resolve('src/favicon-32.png'));
  await sharp(square).resize(180, 180).flatten({ background: '#ffffff' }).png().toFile(path.resolve('src/apple-touch-icon.png'));
}

// Removes the plain white studio background from the drill-rig cut-out.
// 1. Background = smooth, near-pure-white regions. Regions touching the image edge are
//    background; enclosed regions (gaps between hoses, boom and feed) count too once they
//    reach ENCLOSED_MIN_AREA, so specular highlights and labels on the machine are kept.
// 2. The floor zone grows into the soft grey floor shadow, which is un-blended from white
//    into a translucent shadow.
// 3. Edge pixels are matted against white (colour-to-alpha) so anti-aliased edges keep
//    their true colour without a white halo. Machine pixels are never recoloured otherwise.
const ENCLOSED_MIN_AREA = 40;
// Hand-checked zones (source pixels) holding genuine light machine parts: the feed beam
// (rails, labels, drill head), the feed cylinder with its chrome rods, the rod under the boom,
// the fire extinguisher label and the two work lights. The cable-gap rule never acts there.
const PROTECTED = [
  [1040, 262, 1940, 372], [1540, 398, 1725, 452], [1100, 500, 1320, 530],
  [555, 370, 662, 412], [755, 258, 820, 297],
];
async function hero() {
  const src = path.join(SOURCE, HERO);
  const { data, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const n = W * H;
  const mn = new Uint8Array(n), chroma = new Uint8Array(n), lum = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
    mn[i] = Math.min(r, g, b); chroma[i] = Math.max(r, g, b) - mn[i]; lum[i] = (r + g + b) / 3;
  }
  // local 5×5 standard deviation of luminance (integral images)
  const I = new Float64Array((W + 1) * (H + 1)), I2 = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) {
    let s1 = 0, s2 = 0;
    for (let x = 0; x < W; x++) {
      const v = lum[y * W + x]; s1 += v; s2 += v * v;
      I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + s1;
      I2[(y + 1) * (W + 1) + x + 1] = I2[y * (W + 1) + x + 1] + s2;
    }
  }
  const std = new Float32Array(n);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const x0 = Math.max(0, x - 2), x1 = Math.min(W, x + 3), y0 = Math.max(0, y - 2), y1 = Math.min(H, y + 3);
    const k = (x1 - x0) * (y1 - y0);
    const at = (A, yy, xx) => A[yy * (W + 1) + xx];
    const s1 = at(I, y1, x1) - at(I, y0, x1) - at(I, y1, x0) + at(I, y0, x0);
    const s2 = at(I2, y1, x1) - at(I2, y0, x1) - at(I2, y1, x0) + at(I2, y0, x0);
    std[y * W + x] = Math.sqrt(Math.max(0, s2 / k - (s1 / k) ** 2));
  }
  const nb = (i, fnc) => {
    const x = i % W, y = (i / W) | 0;
    if (x > 0) fnc(i - 1); if (x < W - 1) fnc(i + 1); if (y > 0) fnc(i - W); if (y < H - 1) fnc(i + W);
  };

  // 1. label smooth near-white components
  const white = (i) => mn[i] >= 236 && chroma[i] <= 12 && std[i] <= 3.5;
  const label = new Int32Array(n).fill(-1);
  const comps = [];
  for (let i = 0; i < n; i++) {
    if (label[i] !== -1 || !white(i)) continue;
    const id = comps.length, c = { id, area: 0, edge: false, x0: W, y0: H, x1: 0, y1: 0 };
    const st = [i]; label[i] = id;
    while (st.length) {
      const j = st.pop(); c.area++;
      const x = j % W, y = (j / W) | 0;
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) c.edge = true;
      if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y;
      nb(j, (k) => { if (label[k] === -1 && white(k)) { label[k] = id; st.push(k); } });
    }
    comps.push(c);
  }
  const keep = comps.map((c) => c.edge || c.area >= ENCLOSED_MIN_AREA);
  const bg = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (label[i] >= 0 && keep[label[i]]) bg[i] = 1;
  const enclosed = comps.filter((c) => !c.edge && keep[c.id]);
  heroReport.enclosed = enclosed.map((c) => ({ area: c.area, bbox: [c.x0, c.y0, c.x1, c.y1] }));
  heroReport.rejectedSmallWhite = comps.filter((c) => !c.edge && !keep[c.id]).length;

  // grow into the soft white falloff next to every background region (tight rule, all zones)
  const grow = (pred, from) => {
    const st = [];
    for (let i = 0; i < n; i++) if (bg[i] && from(i)) st.push(i);
    while (st.length) { const j = st.pop(); nb(j, (k) => { if (!bg[k] && pred(k)) { bg[k] = 1; st.push(k); } }); }
  };
  grow((k) => mn[k] >= 226 && chroma[k] <= 14 && std[k] <= 5, () => true);
  // the source was sharpened: a bright ring sits beside every dark edge, so near-white
  // pixels touching background are background regardless of local texture
  grow((k) => mn[k] >= 238 && chroma[k] <= 12, () => true);
  // gaps between cables: light, neutral regions framed by dark cable. The source shades these
  // gaps light grey, so they are not near-white. Regions bordered by red paint or grey metal
  // stay machine, and labels / lamp lenses framed by black sit inside PROTECTED zones.
  // 8-connected: diagonal cables leave gaps that touch only at pixel corners
  const nb8 = (i, fnc) => {
    const x = i % W, y = (i / W) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if ((dx || dy) && x + dx >= 0 && x + dx < W && y + dy >= 0 && y + dy < H) fnc(i + dy * W + dx);
    }
  };
  const isl = new Int32Array(n).fill(-1);
  const light = (k) => !bg[k] && mn[k] >= 190 && chroma[k] <= 16;
  const inProtected = (k) => { const x = k % W, y = (k / W) | 0; return PROTECTED.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d); };
  let cableGaps = 0, keptIslands = 0;
  for (let i = 0; i < n; i++) {
    if (isl[i] !== -1 || !light(i)) continue;
    const members = [i], st = [i]; isl[i] = i;
    while (st.length) {
      const j = st.pop();
      nb8(j, (k) => { if (isl[k] === -1 && light(k)) { isl[k] = i; members.push(k); st.push(k); } });
    }
    // ring: open background, or cable (neutral and darker than the gap, incl. anti-aliased edges)
    let ring = 0, dark = 0, open = 0, core = 0;
    for (const j of members) nb8(j, (k) => {
      if (isl[k] === i) return;
      ring++;
      if (bg[k]) open++;
      else if (mn[k] < 190 && chroma[k] < 45) { dark++; if (mn[k] < 60) core++; }
    });
    if (members.length >= 3 && core > 0 && !members.some(inProtected) && (dark + open) / ring >= 0.85 && dark / ring >= 0.3) {
      for (const j of members) bg[j] = 1; cableGaps++;
    } else keptIslands++;
  }
  heroReport.cableGapSlivers = cableGaps;
  heroReport.lightIslandsKept = keptIslands;
  // 2. floor shadow (lower part only, so light boom rails higher up are never reached)
  const FLOOR_Y = Math.floor(H * 0.55);
  grow((k) => k >= FLOOR_Y * W && mn[k] >= 140 && chroma[k] <= 40 && std[k] <= 9, (i) => i >= FLOOR_Y * W);
  // contact band: the rim of the soft floor shadow is a gradient (high local contrast), so it
  // is grown by colour only. Tyres and rims are fenced off by dark rubber and never reached.
  const CONTACT_Y = Math.floor(H * 0.64);
  grow((k) => k >= CONTACT_Y * W && mn[k] >= 150 && chroma[k] <= 40, (i) => i >= CONTACT_Y * W);

  // distance (≤3) from background, for the edge matte
  const dist = new Uint8Array(n).fill(9);
  for (let i = 0; i < n; i++) if (bg[i]) dist[i] = 0;
  for (const d of [1, 2, 3]) for (let i = 0; i < n; i++) if (dist[i] === 9) {
    let near = false; nb(i, (k) => { if (dist[k] === d - 1) near = true; });
    if (near) dist[i] = d;
  }

  const rgba = Buffer.alloc(n * 4);
  const floorShadow = (i) => Math.min(0.55, Math.max(0, (250 - lum[i]) / 250) * 1.6);
  for (let i = 0; i < n; i++) {
    const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
    const y = (i / W) | 0;
    if (bg[i]) {
      rgba[i * 4] = 20; rgba[i * 4 + 1] = 20; rgba[i * 4 + 2] = 22;
      rgba[i * 4 + 3] = y >= FLOOR_Y ? Math.round(255 * floorShadow(i)) : 0;
      continue;
    }
    let a = 1, cr = r, cg = g, cb = b;
    const halo = dist[i] === 1 || (dist[i] <= 3 && mn[i] >= 196 && chroma[i] <= 18);
    if (halo) {
      // colour-to-alpha against white; nearly opaque pixels stay untouched
      const raw = Math.max(255 - r, 255 - g, 255 - b) / 255;
      a = Math.min(1, raw * 1.12);
      if (a >= 0.96) a = 1;
      else if (a > 0.004) {
        const un = (c) => Math.max(0, Math.min(255, Math.round((c - (1 - a) * 255) / a)));
        cr = un(r); cg = un(g); cb = un(b);
      }
      if (y >= FLOOR_Y) a = Math.max(a, floorShadow(i)); // edges sitting in shadow keep the shadow
    }
    rgba[i * 4] = cr; rgba[i * 4 + 1] = cg; rgba[i * 4 + 2] = cb; rgba[i * 4 + 3] = Math.round(a * 255);
  }

  const keyed = await sharp(rgba, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
  const trimmed = await sharp(keyed).trim({ threshold: 1 }).png().toBuffer();
  if (process.env.PM_HERO_DEBUG) {
    fs.mkdirSync(process.env.PM_HERO_DEBUG, { recursive: true });
    fs.writeFileSync(path.join(process.env.PM_HERO_DEBUG, 'cutout-full.png'), keyed);
    fs.writeFileSync(path.join(process.env.PM_HERO_DEBUG, 'cutout-report.json'), JSON.stringify(heroReport, null, 1));
  }
  for (const w of HERO_WIDTHS) {
    const out = path.join(OUT, `${base(HERO)}-${w}.webp`);
    const info2 = await sharp(trimmed).resize({ width: w }).webp({ quality: 82, alphaQuality: 95 }).toFile(out);
    log.push([path.basename(out), info2.width, info2.height, info2.size]);
  }
  console.log(`hero key: ${enclosed.length} enclosed gaps + ${heroReport.cableGapSlivers} cable slivers removed; ${heroReport.lightIslandsKept} light machine islands kept`);
}
const heroReport = {};

await photos();
await logo();
await hero();
for (const [f, w, h, s] of log) console.log(`${f.padEnd(78)} ${w}x${h}  ${(s / 1024).toFixed(0)} KB`);
