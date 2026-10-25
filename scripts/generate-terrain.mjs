// Generates the decorative hero terrain (misty mountains, wet ground, rock rubble)
// as deterministic SVG artwork. These are illustrations that recreate the mood of
// the approved mockup; they are not photographs and depict no real site.
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('src/assets/svg');
fs.mkdirSync(OUT, { recursive: true });

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let f = (n) => Math.round(n * 10) / 10;

// Midpoint-displacement ridge line between two points.
function ridge(rand, pts, rough, depth) {
  let line = pts;
  let amp = rough;
  for (let d = 0; d < depth; d++) {
    const next = [];
    for (let i = 0; i < line.length - 1; i++) {
      const [x0, y0] = line[i], [x1, y1] = line[i + 1];
      next.push([x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2 + (rand() - 0.5) * amp]);
    }
    next.push(line[line.length - 1]);
    line = next;
    amp *= 0.55;
  }
  return line;
}
const poly = (pts) => 'M' + pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L') + 'Z';

/* ---------- Mountains, mist and wet ground ---------- */
function mountains() {
  const r = rng(7);
  const W = 1672, H = 620;
  const farRight = ridge(r, [[640, 330], [900, 250], [1120, 175], [1270, 120], [1400, 170], [1520, 240], [1672, 190]], 70, 6);
  const midRight = ridge(r, [[930, 400], [1060, 300], [1180, 250], [1320, 215], [1460, 290], [1580, 260], [1672, 300]], 60, 6);
  const leftCliff = ridge(r, [[0, 0], [150, 30], [215, 110], [265, 220], [300, 330], [340, 440]], 50, 6);
  const leftBack = ridge(r, [[0, 150], [120, 200], [260, 260], [380, 330], [520, 400]], 40, 5);
  const sparkle = [];
  for (let i = 0; i < 46; i++) {
    const x = r() * W, y = 470 + r() * 140, w = 30 + r() * 160;
    sparkle.push(`<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(w)}" ry="${f(1 + r() * 2.5)}" opacity="${f(0.25 + r() * 0.5)}"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice">
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3f3f3"/><stop offset=".55" stop-color="#e9eaeb"/><stop offset="1" stop-color="#dcdddf"/></linearGradient>
  <linearGradient id="rockFar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8f9295"/><stop offset=".6" stop-color="#c3c5c7"/><stop offset="1" stop-color="#e4e5e6"/></linearGradient>
  <linearGradient id="rockMid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6e7174"/><stop offset=".7" stop-color="#aeb0b3"/><stop offset="1" stop-color="#d9dadc"/></linearGradient>
  <linearGradient id="rockLeft" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#34373a"/><stop offset=".55" stop-color="#6c6f73"/><stop offset="1" stop-color="#d0d2d4"/></linearGradient>
  <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d4d5d7"/><stop offset=".35" stop-color="#a9abae"/><stop offset="1" stop-color="#6c6e71"/></linearGradient>
  <filter id="crag" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency=".05 .016" numOctaves="5" seed="3" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 .16  0 0 0 0 .17  0 0 0 0 .19  0 0 0 -2.4 1.25" result="m"/>
    <feComposite in="m" in2="SourceGraphic" operator="in" result="shade"/>
    <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="shade"/></feMerge>
  </filter>
  <filter id="wet" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency=".004 .22" numOctaves="3" seed="9" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 -3.4 1.75" result="m"/>
    <feComposite in="m" in2="SourceGraphic" operator="in" result="s"/>
    <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="s"/></feMerge>
  </filter>
  <filter id="mist" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="28"/></filter>
  <filter id="soft" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="1.4"/></filter>
</defs>
<rect width="${W}" height="${H}" fill="url(#sky)"/>
<path d="${poly([...farRight, [W, 470], [640, 470]])}" fill="url(#rockFar)" filter="url(#crag)" opacity=".7"/>
<g filter="url(#mist)" fill="#f4f4f4"><ellipse cx="1150" cy="330" rx="420" ry="60"/><ellipse cx="1300" cy="200" rx="260" ry="40" opacity=".55"/><ellipse cx="1500" cy="300" rx="260" ry="50" opacity=".8"/></g>
<path d="${poly([...midRight, [W, 470], [930, 470]])}" fill="url(#rockMid)" filter="url(#crag)" opacity=".8"/>
<path d="${poly([[0, 0], ...leftBack, [520, 470], [0, 470]])}" fill="url(#rockFar)" filter="url(#crag)" opacity=".55"/>
<path d="${poly([[0, 0], ...leftCliff, [340, 480], [0, 480]])}" fill="url(#rockLeft)" filter="url(#crag)"/>
<g filter="url(#mist)" fill="#f2f2f3">
  <ellipse cx="420" cy="420" rx="520" ry="70" opacity=".95"/>
  <ellipse cx="1240" cy="430" rx="560" ry="55" opacity=".9"/>
  <ellipse cx="160" cy="300" rx="180" ry="90" opacity=".55"/>
  <ellipse cx="760" cy="300" rx="380" ry="120" opacity=".8"/>
  <ellipse cx="1380" cy="380" rx="380" ry="70" opacity=".75"/>
</g>
<path d="M0 462 L${W} 452 L${W} ${H} L0 ${H}Z" fill="url(#ground)" filter="url(#wet)"/>
<g fill="#ffffff" filter="url(#soft)">${sparkle.join('')}</g>
<rect y="440" width="${W}" height="34" fill="#eceded" filter="url(#mist)" opacity=".9"/>
</svg>`;
}

/* ---------- Foreground rock rubble ---------- */
function rocks() {
  f = Math.round;
  const r = rng(21);
  const W = 1672, H = 420;
  const dark = ['#18191b', '#1f2022', '#26272a', '#2d2e31', '#35363a', '#3e3f43'];
  const items = [];
  const add = (cx, cy, rad, blur = false) => items.push({ cx, cy, rad, blur });
  // scattered rubble band across the full width; denser and bigger towards the viewer
  for (let i = 0; i < 640; i++) {
    const t = Math.pow(r(), 0.6);
    const cy = 235 + t * 200;
    const cx = r() * (W + 80) - 40;
    add(cx, cy, 4 + Math.pow(t, 1.8) * 46 + r() * 6);
  }
  // left-hand pile rising behind the capability panel, as in the mockup
  for (let i = 0; i < 190; i++) {
    const cx = r() * 300 - 30;
    const top = 120 + (cx / 300) * 110;
    const cy = top + r() * (H - top);
    add(cx, cy, 14 + r() * 44, r() < 0.35);
  }
  // right-hand pile
  for (let i = 0; i < 110; i++) {
    const cx = W - r() * 260 + 20;
    const top = 170 + ((W - cx) / 260) * 60;
    add(cx, top + r() * (H - top), 12 + r() * 36);
  }
  items.sort((a, b) => a.cy - b.cy);
  const out = [];
  for (const it of items) {
    const n = 5 + Math.floor(r() * 4);
    const pts = [];
    const rot = r() * Math.PI;
    for (let k = 0; k < n; k++) {
      const a = rot + (k / n) * Math.PI * 2 + (r() - 0.5) * 0.5;
      const rr = it.rad * (0.65 + r() * 0.35);
      pts.push([it.cx + Math.cos(a) * rr, it.cy + Math.sin(a) * rr * 0.62]);
    }
    const fill = `url(#r${Math.floor(r() * dark.length)})`;
    const blur = it.blur ? ' filter="url(#dof)"' : '';
    // upper-left facet catches the light, which reads as a wet, faceted stone
    const top = pts.filter(([, y]) => y < it.cy + it.rad * 0.1);
    const facet = top.length >= 2
      ? `<path d="${poly([...top, [it.cx - it.rad * 0.05, it.cy - it.rad * 0.05]])}" fill="#7a7d82" opacity=".${2 + Math.floor(r() * 3)}"/>`
      : '';
    out.push(blur || facet ? `<g${blur}><path d="${poly(pts)}" fill="${fill}"/>${facet}</g>` : `<path d="${poly(pts)}" fill="${fill}"/>`);
  }
  const bed = ridge(r, [[0, 300], [400, 330], [800, 322], [1200, 330], [W, 300]], 24, 6);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice">
<defs>
  <linearGradient id="bed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2b2e"/><stop offset="1" stop-color="#111214"/></linearGradient>
  ${dark.map((c, i) => `<linearGradient id="r${i}" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#55585d"/><stop offset=".45" stop-color="${c}"/><stop offset="1" stop-color="#0e0f10"/></linearGradient>`).join('')}
  <filter id="dof" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3"/></filter>
</defs>
<path d="${poly([...bed, [W, H], [0, H]])}" fill="url(#bed)"/>
${out.join('\n')}
</svg>`;
}

const m = mountains(), k = rocks();
fs.writeFileSync(path.join(OUT, 'hero-terrain-mountains.svg'), m);
fs.writeFileSync(path.join(OUT, 'hero-terrain-rocks.svg'), k);
console.log('mountains', (m.length / 1024).toFixed(0), 'KB; rocks', (k.length / 1024).toFixed(0), 'KB');
