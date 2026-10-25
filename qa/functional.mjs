// Functional, accessibility and layout checks in real Chrome.
// Usage: node qa/functional.mjs [baseUrl]   (exit code 1 on any failure)
import fs from 'node:fs';
import { chromium } from 'playwright';

const base = process.argv[2] || 'http://127.0.0.1:4310/';
const results = [];
const check = (name, pass, detail = '') => { results.push({ name, pass: !!pass, detail }); };

const browser = await chromium.launch({ channel: 'chrome' });

async function open(width, height = 900) {
  const page = await browser.newPage({ viewport: { width, height } });
  const consoleErrors = [], failed = [], requests = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => consoleErrors.push(e.message));
  page.on('requestfailed', (r) => failed.push(r.url()));
  page.on('response', (r) => { if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`); });
  page.on('request', (r) => requests.push(r));
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  return { page, consoleErrors, failed, requests };
}
const loadAllImages = (page) => page.evaluate(async () => {
  for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 120)); }
  window.scrollTo({ top: 0, behavior: 'instant' });
  await Promise.race([
    Promise.all([...document.images].map((i) => i.complete ? 0 : new Promise((r) => { i.addEventListener('load', r); i.addEventListener('error', r); }))),
    new Promise((r) => setTimeout(r, 8000)),
  ]);
});
const waitScroll = (page) => page.waitForFunction(() => new Promise((r) => {
  let last = -1, still = 0;
  const tick = () => { const y = window.scrollY; still = y === last ? still + 1 : 0; last = y; if (still > 5) r(true); else requestAnimationFrame(tick); };
  tick();
}));
const inView = (page, sel) => page.evaluate((s) => {
  const r = document.querySelector(s).getBoundingClientRect();
  const header = document.querySelector('.site-header__bar').getBoundingClientRect().bottom;
  return { top: Math.round(r.top), ok: r.top >= header - 2 && r.top < window.innerHeight * 0.5 };
}, sel);

/* ---------- Desktop 1440 ---------- */
{
  const { page, consoleErrors, failed, requests } = await open(1440);
  await loadAllImages(page);
  const imgs = await page.evaluate(() => [...document.images].map((i) => ({ src: i.currentSrc || i.src, ok: i.complete && i.naturalWidth > 0, alt: i.getAttribute('alt') })));
  const broken = imgs.filter((i) => !i.ok);
  check('All images load (1440)', broken.length === 0, `${imgs.length} images${broken.length ? '; broken: ' + broken.map((b) => b.src).join(', ') : ''}`);
  check('Every <img> has an alt attribute', imgs.every((i) => i.alt !== null), `${imgs.filter((i) => i.alt === null).length} missing`);
  check('No failed network requests', failed.length === 0, failed.join(', '));
  check('No console errors', consoleErrors.length === 0, consoleErrors.join(' | '));

  const sem = await page.evaluate(() => {
    const hs = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) => Number(h.tagName[1]));
    let skip = null;
    hs.forEach((l, i) => { if (i && l > hs[i - 1] + 1) skip = `h${hs[i - 1]}→h${l}`; });
    return {
      h1: document.querySelectorAll('h1').length, skip,
      lang: document.documentElement.lang,
      landmarks: ['header', 'nav', 'main', 'footer'].every((t) => document.querySelector(t)),
      title: document.title, desc: document.querySelector('meta[name=description]')?.content.length || 0,
      jsonld: (() => { try { return !!JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent).name; } catch { return false; } })(),
      labels: [...document.querySelectorAll('input,select,textarea')].every((f) => document.querySelector(`label[for="${f.id}"]`)),
    };
  });
  check('Exactly one h1', sem.h1 === 1, `found ${sem.h1}`);
  check('Heading levels do not skip', !sem.skip, sem.skip || 'h1→h2→h3 order');
  check('html lang set', !!sem.lang, sem.lang);
  check('Landmarks header/nav/main/footer present', sem.landmarks);
  check('SEO title + meta description present', sem.title.length > 20 && sem.desc > 70, `title ${sem.title.length} chars, description ${sem.desc} chars`);
  check('JSON-LD structured data parses', sem.jsonld);
  check('Every form control has a <label>', sem.labels);

  const anchors = await page.evaluate(() => [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href')).filter((h) => h.length > 1 && !document.querySelector(h)));
  check('All in-page links have targets', anchors.length === 0, anchors.join(', '));

  for (const [label, sel, target] of [
    ['Nav: Services', '.site-nav__list a[href="#services"]', '#services'],
    ['Nav: Capabilities', '.site-nav__list a[href="#capabilities"]', '#capabilities'],
    ['Nav: About', '.site-nav__list a[href="#about"]', '#about'],
    ['Nav: Contact', '.site-nav__list a[href="#contact"]', '#contact'],
    ['CTA: Get a Quote', '.site-nav__cta', '#contact'],
    ['CTA: Our Services', '.hero__actions .btn--primary', '#services'],
    ['CTA: Learn More', '.hero__actions .btn--ghost', '#about'],
    ['Card: Ventilation Materials', '.service-card__link[href="#detail-ventilation"]', '#detail-ventilation'],
    ['Nav: Home', '.site-nav__list a[href="#home"]', '#home'],
  ]) {
    await page.click(sel);
    await waitScroll(page);
    const hash = await page.evaluate(() => location.hash);
    const v = target === '#home' ? { ok: await page.evaluate(() => window.scrollY < 5), top: 0 } : await inView(page, target);
    check(`${label} scrolls to ${target}`, hash === target && v.ok, `hash ${hash}, target top ${v.top}px`);
  }
  await page.evaluate(() => window.scrollTo({ top: document.querySelector('#about').offsetTop, behavior: 'instant' }));
  await page.waitForTimeout(150);
  const current = await page.evaluate(() => document.querySelector('.site-nav__list a[aria-current="true"]')?.getAttribute('href'));
  check('Scroll-spy marks the section in view', current === '#about', `aria-current on ${current}`);

  const tel = await page.getAttribute('a[href^="tel:"]', 'href');
  const mail = await page.getAttribute('a[href^="mailto:"]', 'href');
  check('Click-to-call link', tel === 'tel:+27148800550', tel);
  check('Email link', mail === 'mailto:info@promadirasolutions.co.za', mail);

  // keyboard: first Tab reaches skip link, which moves focus into main
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.keyboard.press('Tab');
  const first = await page.evaluate(() => document.activeElement.className);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const hash = await page.evaluate(() => location.hash);
  check('Keyboard: first Tab focuses skip link and it works', first.includes('skip-link') && hash === '#main', `focused .${first}, hash ${hash}`);
  const focusRing = await page.evaluate(() => {
    const a = document.querySelector('.site-nav__list a'); a.focus({ focusVisible: true });
    const s = getComputedStyle(a); return `${s.outlineStyle} ${s.outlineWidth}`;
  });
  check('Visible focus style on links', /solid 3px/.test(focusRing), focusRing);

  // form preview: never sends, validates, announces status
  await page.evaluate(() => document.querySelector('#contact').scrollIntoView({ behavior: 'instant' }));
  await page.waitForLoadState('networkidle');
  const urlBefore = page.url();
  const reqStart = requests.length;
  await page.click('.enquiry__submit');
  const invalid = await page.evaluate(() => [...document.querySelectorAll('[aria-invalid="true"]')].map((f) => f.name));
  check('Form: empty submit flags required fields', invalid.join() === 'name,email,message', invalid.join());
  await page.fill('#f-name', 'Test Person');
  await page.fill('#f-email', 'test@example.com');
  await page.fill('#f-message', 'Testing the preview form.');
  await page.click('.enquiry__submit');
  const status = await page.textContent('[data-enquiry-status]');
  const sent = requests.slice(reqStart).filter((r) => r.method() !== 'GET' || ['fetch', 'xhr', 'document', 'ping', 'eventsource', 'websocket'].includes(r.resourceType()));
  const url = page.url();
  check('Form: valid submit states nothing was sent', /nothing has been sent/i.test(status) && !/success|thank you/i.test(status), status.trim());
  check('Form: no data request or navigation on submit', sent.length === 0 && url === urlBefore, `${sent.length} POST/fetch/xhr/document requests, url unchanged: ${url === urlBefore}`);
  check('Form: labelled "not sent" before use', /not sent/i.test(await page.textContent('.badge')));
  await page.close();
}

/* ---------- Overflow at every width ---------- */
for (const w of [1920, 1440, 1280, 1024, 768, 600, 390, 360]) {
  const { page } = await open(w);
  await loadAllImages(page);
  const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  check(`No horizontal overflow at ${w}px`, o.sw <= o.cw, `scrollWidth ${o.sw} / clientWidth ${o.cw}`);
  await page.close();
}

/* ---------- Mobile navigation 390 ---------- */
{
  const { page, consoleErrors } = await open(390, 844);
  const toggle = '[data-nav-toggle]';
  const vis = () => page.isVisible('.site-nav__list a[href="#about"]');
  check('Mobile: menu button visible, links hidden', (await page.isVisible(toggle)) && !(await vis()));
  const size = await page.evaluate(() => { const r = document.querySelector('[data-nav-toggle]').getBoundingClientRect(); return [r.width, r.height]; });
  check('Mobile: menu button is touch-sized (≥44px)', size[0] >= 44 && size[1] >= 44, `${size[0]}×${size[1]}`);
  await page.click(toggle);
  check('Mobile: menu opens, aria-expanded=true', (await vis()) && (await page.getAttribute(toggle, 'aria-expanded')) === 'true');
  const focused = await page.evaluate(() => document.activeElement.getAttribute('href'));
  check('Mobile: focus moves into the open menu', focused === '#home', `focused ${focused}`);
  // only rendered controls (the secondary hero CTA is intentionally hidden on mobile)
  const targets = await page.evaluate(() => [...document.querySelectorAll('.site-nav a, .hero__actions a')].filter((a) => a.getClientRects().length).map((a) => Math.round(a.getBoundingClientRect().height)));
  check('Mobile: menu links and hero buttons ≥44px tall', targets.every((h) => h >= 44), targets.join(','));
  await page.keyboard.press('Escape');
  const afterEsc = await page.evaluate(() => document.activeElement.hasAttribute('data-nav-toggle'));
  check('Mobile: Escape closes menu and returns focus', !(await vis()) && afterEsc);
  await page.click(toggle);
  await page.click('.site-nav__list a[href="#contact"]');
  await waitScroll(page);
  const v = await inView(page, '#contact');
  check('Mobile: menu link navigates and closes menu', !(await vis()) && v.ok, `contact top ${v.top}px`);
  await page.click(toggle);
  await page.mouse.click(200, 700);
  check('Mobile: tapping outside closes menu', !(await vis()));
  check('Mobile: no console errors', consoleErrors.length === 0, consoleErrors.join(' | '));
  await page.close();
}

/* ---------- Mobile hero: single CTA + capability carousel (390) ---------- */
{
  const { page, consoleErrors } = await open(390, 844);
  const vis = (sel) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').length, sel);
  check('Mobile hero: exactly one visible CTA ("Our Services")', (await vis('.hero__actions .btn')) === 1 && (await page.isVisible('.hero__actions .btn--primary')));
  const geo = await page.evaluate(() => {
    const t = document.querySelector('[data-cap-carousel]'), cs = getComputedStyle(t);
    const c = [...t.children].map((e) => e.getBoundingClientRect());
    return { snap: cs.scrollSnapType, scrollable: t.scrollWidth > t.clientWidth, c1: [c[0].left, c[0].right], c2: [c[1].left, c[1].right], vw: innerWidth };
  });
  check('Carousel: horizontal scroll-snap track', geo.scrollable && /x/.test(geo.snap) && /mandatory/.test(geo.snap), geo.snap);
  check('Carousel: card 1 fully visible', geo.c1[0] >= 0 && geo.c1[1] <= geo.vw, geo.c1.map(Math.round).join('..'));
  check('Carousel: card 2 peeks in from the right', geo.c2[0] < geo.vw - 40 && geo.c2[1] > geo.vw, geo.c2.map(Math.round).join('..'));
  check('Carousel: 4 pagination dots visible, first active', (await vis('[data-cap-dots] button')) === 4 &&
    (await page.getAttribute('[data-cap-dots] button:nth-child(1)', 'aria-current')) === 'true');
  const dotSize = await page.evaluate(() => { const r = document.querySelector('[data-cap-dots] button').getBoundingClientRect(); return [r.width, r.height]; });
  check('Carousel: dot targets ≥24px (WCAG 2.2 target size)', dotSize[0] >= 24 && dotSize[1] >= 24, dotSize.join('×'));
  // dot tap → card 3 snaps in, dot 3 active
  await page.click('[data-cap-dots] button:nth-child(3)');
  await page.waitForFunction(() => { const t = document.querySelector('[data-cap-carousel]'); return Math.abs(t.children[2].getBoundingClientRect().left - 16) < 3; }, null, { timeout: 4000 }).catch(() => {});
  const third = await page.evaluate(() => Math.round(document.querySelector('[data-cap-carousel]').children[2].getBoundingClientRect().left));
  check('Carousel: tapping dot 3 brings card 3 into place', Math.abs(third - 16) < 3 && (await page.getAttribute('[data-cap-dots] button:nth-child(3)', 'aria-current')) === 'true', `card 3 left ${third}px`);
  // horizontal swipe gesture (trackpad/wheel delta) → snaps to a card and the dots follow
  await page.evaluate(() => document.querySelector('[data-cap-carousel]').scrollTo({ left: 0, behavior: 'instant' }));
  await page.waitForTimeout(200);
  const box = await page.locator('[data-cap-carousel]').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(220, 0);
  await page.waitForTimeout(900);
  const swiped = await page.evaluate(() => {
    const t = document.querySelector('[data-cap-carousel]');
    const idx = [...document.querySelectorAll('[data-cap-dots] button')].findIndex((d) => d.getAttribute('aria-current') === 'true');
    const snappedTo = [...t.children].findIndex((c) => Math.abs(c.getBoundingClientRect().left - 16) < 3);
    return { idx, snappedTo, left: Math.round(t.scrollLeft) };
  });
  check('Carousel: swipe snaps to the next card and moves the active dot', swiped.snappedTo === 1 && swiped.idx === 1, JSON.stringify(swiped));
  // end of track selects the last dot
  await page.evaluate(() => { const t = document.querySelector('[data-cap-carousel]'); t.scrollTo({ left: t.scrollWidth, behavior: 'instant' }); });
  await page.waitForTimeout(300);
  check('Carousel: end of track activates the last dot', (await page.getAttribute('[data-cap-dots] button:nth-child(4)', 'aria-current')) === 'true');
  // card explore link
  await page.evaluate(() => document.querySelector('[data-cap-carousel]').scrollTo({ left: 0, behavior: 'instant' }));
  // tap the card body (over its title): the stretched explore link makes the whole card the target
  await page.locator('.cap:nth-child(1)').click({ position: { x: 60, y: 90 } });
  await waitScroll(page);
  const v = await inView(page, '#detail-spares');
  check('Carousel: tapping a card explores its service detail', (await page.evaluate(() => location.hash)) === '#detail-spares' && v.ok, `top ${v.top}px`);
  // keyboard: tabbing to a card link keeps it in view
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.focus('.cap:nth-child(4) .cap__go');
  await page.waitForTimeout(400);
  const kb = await page.evaluate(() => { const r = document.querySelector('.cap:nth-child(4)').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), innerWidth]; });
  check('Carousel: keyboard focus scrolls the focused card into view', kb[0] >= 0 && kb[1] <= kb[2] + 1, kb.join(','));
  check('Carousel: no console errors', consoleErrors.length === 0, consoleErrors.join(' | '));
  await page.close();
}

/* ---------- Desktop / tablet keep the approved layout ---------- */
for (const w of [1440, 1024, 768]) {
  const { page } = await open(w);
  const r = await page.evaluate(() => ({
    hiddenExtras: [...document.querySelectorAll('.cap__go, .cap-dots')].every((e) => !e.getClientRects().length),
    ctas: [...document.querySelectorAll('.hero__actions .btn')].filter((e) => e.getClientRects().length).length,
    grid: getComputedStyle(document.querySelector('.cap-panel')).display,
  }));
  check(`${w}px: approved capability panel, both CTAs, no carousel controls`, r.hiddenExtras && r.ctas === 2 && r.grid === 'grid', JSON.stringify(r));
  await page.close();
}

/* ---------- Colour contrast of key token pairs ---------- */
{
  const lum = (hex) => {
    const c = hex.match(/\w\w/g).map((h) => parseInt(h, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const [name, fg, bg, min] of [
    ['Body text #3a3c41 on white', '3a3c41', 'ffffff', 4.5],
    ['Hero lead #3a3c41 on mist #ebebec', '3a3c41', 'ebebec', 4.5],
    ['Headline orange #cf6206 on mist (large text)', 'cf6206', 'ebebec', 3],
    ['Small orange text #b4520a on white', 'b4520a', 'ffffff', 4.5],
    ['Button white on #a94c04 (gradient end)', 'ffffff', 'a94c04', 4.5],
    ['Button white on #c9650a (gradient start, bold)', 'ffffff', 'c9650a', 3],
    ['Panel text #d3d4d7 on #2c2d30', 'd3d4d7', '2c2d30', 4.5],
    ['Gold #f6ad2a on charcoal #131417', 'f6ad2a', '131417', 4.5],
    ['Eyebrow #5b5e64 on white', '5b5e64', 'ffffff', 4.5],
  ]) {
    const r = ratio(fg, bg);
    check(`Contrast: ${name}`, r >= min, `${r.toFixed(2)}:1 (needs ${min}:1)`);
  }
}

await browser.close();
const failedChecks = results.filter((r) => !r.pass);
const lines = results.map((r) => `${r.pass ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  — ${r.detail}` : ''}`);
console.log(lines.join('\n'));
console.log(`\n${results.length - failedChecks.length}/${results.length} checks passed`);
fs.mkdirSync('qa', { recursive: true });
fs.writeFileSync('qa/functional-results.txt', `${new Date().toISOString()}  ${base}\n\n${lines.join('\n')}\n\n${results.length - failedChecks.length}/${results.length} checks passed\n`);
process.exit(failedChecks.length ? 1 : 0);
