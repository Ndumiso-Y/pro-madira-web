// Build: copies src/ to dist/ and fails if any locally referenced file or anchor is missing.
import fs from 'node:fs';
import path from 'node:path';

const SRC = path.resolve('src');
const DIST = path.resolve('dist');
const errors = [];

const html = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(SRC, 'css/styles.css'), 'utf8');

const refs = new Set();
for (const m of html.matchAll(/\s(?:src|href)="([^"]+)"/g)) refs.add(m[1]);
for (const m of html.matchAll(/(?:srcset|imagesrcset)="([^"]+)"/g)) m[1].split(',').forEach((s) => refs.add(s.trim().split(/\s+/)[0]));
for (const m of css.matchAll(/url\("?([^")]+)"?\)/g)) refs.add(path.posix.join('css', m[1]));

const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
if (dupes.length) errors.push(`duplicate ids: ${[...new Set(dupes)].join(', ')}`);

for (const ref of refs) {
  if (/^(https?:|mailto:|tel:|data:)/.test(ref)) continue;
  if (ref.startsWith('#')) {
    if (ref.length > 1 && !ids.includes(ref.slice(1))) errors.push(`missing anchor target ${ref}`);
    continue;
  }
  const file = path.normalize(path.join(SRC, ref.split('#')[0]));
  if (!fs.existsSync(file)) errors.push(`missing file ${ref}`);
}

if (errors.length) {
  console.error('Build failed:\n  ' + errors.join('\n  '));
  process.exit(1);
}

fs.rmSync(DIST, { recursive: true, force: true });
fs.cpSync(SRC, DIST, { recursive: true });
let bytes = 0, files = 0;
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
  const p = path.join(d, e.name);
  if (e.isDirectory()) walk(p); else { bytes += fs.statSync(p).size; files++; }
});
walk(DIST);
console.log(`Build OK: ${refs.size} references verified, ${ids.length} ids unique, ${files} files (${(bytes / 1048576).toFixed(2)} MB) written to dist/`);
