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

// Launch mode: `npm run build -- --site=https://domain/`. Without --site, dist/ stays a
// non-indexed preview (what GitHub Pages serves). With it, dist/ becomes the production bundle
// for the client's own Apache/LiteSpeed hosting: indexable, canonical URL, robots.txt,
// sitemap.xml and .htaccess (HTTPS + bare-domain redirect, headers, caching).
const siteArg = process.argv.find((a) => a.startsWith('--site='));
if (siteArg) {
  const site = new URL(siteArg.slice('--site='.length));
  if (site.protocol !== 'https:' || site.pathname !== '/') {
    console.error('Launch build failed: --site must be an https origin, e.g. --site=https://example.co.za/');
    process.exit(1);
  }
  const origin = `${site.origin}/`;
  const indexFile = path.join(DIST, 'index.html');
  const robotsTag = '<meta name="robots" content="noindex, nofollow">';
  const page = fs.readFileSync(indexFile, 'utf8');
  if (!page.includes(robotsTag)) {
    console.error('Launch build failed: preview robots tag not found in index.html');
    process.exit(1);
  }
  fs.writeFileSync(indexFile, page.replace(robotsTag, [
    '<meta name="robots" content="index, follow">',
    `  <link rel="canonical" href="${origin}">`,
    `  <meta property="og:url" content="${origin}">`,
  ].join('\n')));
  fs.writeFileSync(path.join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${origin}sitemap.xml\n`);
  fs.writeFileSync(path.join(DIST, 'sitemap.xml'), [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    `  <url><loc>${origin}</loc><lastmod>${new Date().toLocaleDateString('en-CA')}</lastmod></url>`,
    '</urlset>',
    '',
  ].join('\n'));
  const htaccess = fs.readFileSync(path.resolve('deploy/htaccess'), 'utf8').replaceAll('__HOST__', site.host);
  fs.writeFileSync(path.join(DIST, '.htaccess'), htaccess);
  console.log(`Launch bundle for ${origin}: indexable, canonical set, robots.txt, sitemap.xml and .htaccess written to dist/`);
}
