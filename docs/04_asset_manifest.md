# 04 — Asset manifest (website use)

Source folder (read-only): `D:\Digital Agency\Pro_Madira\ProMadira_Website_Assets_READY\Website_Assets_SEO_GEO`.
After the build, all 88 source files still matched the SHA-256 values in `_audit/Asset_Manifest.csv` (0 mismatches).
Web derivatives keep the prepared filename and add the pixel width, e.g. `…-tmm-red-equipment-02-800.webp`.

| Page slot | Source file | Status | Treatment | Publishing note |
| --- | --- | --- | --- | --- |
| Header, contact, footer logo | `branding/pro-madira-solutions-transparent-logo.png` | Verified logo | Trimmed padding, WebP 240/480 + PNG 480 | — |
| Watermarks, favicon | same logo, flame mark only | Verified logo | Cropped mark, greyscale and low opacity in CSS | — |
| Hero machine | `enhanced-review/tmm/pro-madira-solutions-red-drill-rig-cutout-wide-03.png` | **Enhanced — review** | White background keyed to transparency; soft floor shadow kept; WebP 720/1100/1600 | **Owner approval required before public use.** Same machine as genuine photo `tmm-red-equipment-01.jpeg` |
| Card: TMM & spares | `source-photos/tmm/…-tmm-red-equipment-02.jpeg` | Source photo | Resize only | Operator visible; confirm consent |
| Card: refurbishment | `source-photos/workshop/…-workshop-welding-01.jpeg` | Source photo | Resize only | Workers masked/helmeted |
| Card: ventilation | `source-photos/ventilation-materials/…-material-yellow-coils-01.jpeg` | Source photo | Resize only | — |
| Card: operational support | `source-photos/operations/…-operations-forklift-01.jpeg` | Source photo | Resize only | Two people visible; also used in profile |
| Detail: mining services | `source-photos/tmm/…-tmm-machine-lowbed-01.jpeg` | Source photo | Resize only | — |
| Detail: spares | `source-photos/spares/…-spares-assorted-01.jpeg` | Source photo | Resize only | — |
| Detail: refurbishment | `source-photos/workshop/…-workshop-bucket-frame-01.jpeg` | Source photo | Resize only | — |
| Detail: equipment capabilities, About | `source-photos/tmm/…-tmm-chassis-yard-03.jpeg` | Source photo | Resize only | — |
| Detail: ventilation | `source-photos/ventilation-materials/…-material-pipes-01.jpeg` | Source photo | Resize only | — |
| Detail: operational support | `source-photos/operations/…-logistics-lowbed-trailer-01.jpeg` | Source photo | Resize only | — |
| Hero mountains, mist, ground, rocks | Generated: `src/assets/svg/hero-terrain-*.svg` | Decorative illustration | Seeded procedural SVG | Not a photograph; depicts no real site |
| Flame, silver ribbon, swooshes | Inline SVG in `index.html` | Brand illustration | Drawn from logo flame language | — |

## Deliberately not used
- `illustrative-review/*` (white mining vehicles): provenance unverified, so not company evidence.
- `enhanced-review/team/*` and `source-photos/team/*`: consent and identity unverified, and the event banner is unrelated.
- `duplicate-scene-variants/*`: repeats of source photos.
- `videos/*`: kept out under Gate 1's minimal-motion rule; candidates for Gate 3.

## Rights
The audit notes that author/rights metadata is not independently verified. Confirm image permissions with the owner before any public release.
