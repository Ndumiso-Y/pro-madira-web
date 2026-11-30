# Pro Madira Solutions — Phase 1 landing page

Static, responsive one-page website built by Embark Digitals from the owner-approved mockup
(`D:\Digital Agency\Pro_Madira\approved-homepage-mockup.png.png`), following the
Embark Digitals Living Web Experience Playbook v1.0 (ED-WEB-001), Gates 1–2.

No framework, CMS, database, analytics or live form delivery. The site itself has zero runtime
dependencies. Node is only used for dev tooling.

## Run it

```
npm install            # dev tooling only: sharp, playwright, font package
npm run dev            # serves src/  at http://localhost:4310/
npm run build          # verifies every file/anchor reference, copies src/ -> dist/
npm run build -- --site=https://domain/   # launch bundle: indexable, canonical, robots.txt, sitemap.xml, .htaccess
npm run preview        # serves dist/ at http://localhost:4310/
npm run qa:test        # 71 functional / a11y / overflow / contrast / carousel checks in Chrome
npm run qa:screens     # screenshots at 1440, 1024, 768, 390 into qa/screenshots/final
```

`npm run assets` regenerates the web images and the hero photo layers. It reads the prepared asset folder and the business profile PDF
read-only (override the path with `PM_ASSETS`) and writes new files only into `src/assets/`.

## Layout

| Path | Purpose |
| --- | --- |
| `src/index.html` | All page content and markup (sections 01–07) |
| `src/css/styles.css` | Tokens, components, responsive rules |
| `src/js/main.js` | Mobile menu, scroll-spy, header state, non-sending form preview |
| `src/assets/img` | Optimised WebP derivatives (prepared filenames + width suffix) |
| `src/assets/img/*-hero-*-profile-*` | Hero photo layers cut from the business profile (`scripts/build-hero-photo.mjs`) |
| `scripts/` | Image pipeline, hero photo-layer builder, build check, static server |
| `qa/` | Playwright capture, comparison and functional test scripts + results |
| `docs/` | Playbook records: reference lock, tokens, asset manifest, diff log, content register |
