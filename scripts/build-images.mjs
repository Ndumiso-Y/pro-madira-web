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

// Removes the plain white studio background by flood-filling from the image edges.
// Background pixels are un-blended from white, so the soft floor shadow survives as
// a translucent shadow instead of a grey box.
async function hero() {
  const src = path.join(SOURCE, HERO);
  const { data, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const n = W * H;
  const rgba = Buffer.alloc(n * 4);
  const bg = new Uint8Array(n);
  const isBgCandidate = (i) => {
    const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
    const mn = Math.min(r, g, b), mx = Math.max(r, g, b);
    return mn >= 188 && mx - mn <= 18;
  };
  const stack = [];
  for (let x = 0; x < W; x++) { stack.push(x, (H - 1) * W + x); }
  for (let y = 0; y < H; y++) { stack.push(y * W, y * W + W - 1); }
  while (stack.length) {
    const i = stack.pop();
    if (bg[i] || !isBgCandidate(i)) continue;
    bg[i] = 1;
    const x = i % W, y = (i / W) | 0;
    if (x > 0) stack.push(i - 1);
    if (x < W - 1) stack.push(i + 1);
    if (y > 0) stack.push(i - W);
    if (y < H - 1) stack.push(i + W);
  }
  // Second pass for the warm-tinted studio floor trapped between wheels and hoses.
  // Limited to the floor zone so the light boom rails higher up are never touched.
  const FLOOR_Y = Math.floor(H * 0.55);
  const isFloor = (i) => {
    const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
    const mn = Math.min(r, g, b), mx = Math.max(r, g, b);
    return mn >= 150 && mx - mn <= 42;
  };
  for (let i = FLOOR_Y * W; i < n; i++) if (bg[i]) stack.push(i);
  const seen = new Uint8Array(n);
  while (stack.length) {
    const i = stack.pop();
    if (seen[i]) continue;
    seen[i] = 1;
    if (!bg[i] && !isFloor(i)) continue;
    bg[i] = 1;
    const x = i % W, y = (i / W) | 0;
    if (x > 0) stack.push(i - 1);
    if (x < W - 1) stack.push(i + 1);
    if (y > FLOOR_Y) stack.push(i - W);
    if (y < H - 1) stack.push(i + W);
  }
  for (let i = 0; i < n; i++) {
    const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
    if (bg[i]) {
      // treat as black shadow over white: alpha = darkness
      const lum = (r + g + b) / 3;
      let a = Math.max(0, (250 - lum) / 250);
      a = Math.min(0.55, a * 1.6);
      rgba[i * 4] = 20; rgba[i * 4 + 1] = 20; rgba[i * 4 + 2] = 22;
      rgba[i * 4 + 3] = Math.round(a * 255);
    } else {
      rgba[i * 4] = r; rgba[i * 4 + 1] = g; rgba[i * 4 + 2] = b; rgba[i * 4 + 3] = 255;
    }
  }
  // soften the 1px fringe where the machine meets keyed background
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (bg[i]) continue;
      if (bg[i - 1] || bg[i + 1] || bg[i - W] || bg[i + W]) {
        const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
        if (Math.min(r, g, b) > 170) rgba[i * 4 + 3] = 150;
      }
    }
  }
  const keyed = sharp(rgba, { raw: { width: W, height: H, channels: 4 } });
  const trimmed = await keyed.png().toBuffer().then((b) => sharp(b).trim({ threshold: 1 }).png().toBuffer());
  for (const w of HERO_WIDTHS) {
    const out = path.join(OUT, `${base(HERO)}-${w}.webp`);
    const info2 = await sharp(trimmed).resize({ width: w }).webp({ quality: 82, alphaQuality: 90 }).toFile(out);
    log.push([path.basename(out), info2.width, info2.height, info2.size]);
  }
}

await photos();
await logo();
await hero();
for (const [f, w, h, s] of log) console.log(`${f.padEnd(78)} ${w}x${h}  ${(s / 1024).toFixed(0)} KB`);
