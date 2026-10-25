# 03 — Design tokens

Sampled from the mockup with region sampling (darkest / most saturated pixels), then adjusted only
where WCAG AA required it. Source of truth: `:root` in `src/css/styles.css`.

## Colour
| Token | Value | Mockup sample | Use |
| --- | --- | --- | --- |
| `--ink` | #1c1e22 | headline ≈ #181820–#27292e | Headlines, nav |
| `--ink-2` | #3a3c41 | body ≈ #3a3a3f | Body, lead |
| `--ink-3` | #5b5e64 | eyebrow ≈ #5d5f63 | Eyebrows, labels |
| `--orange` | #cf6206 | headline orange common #d06000 | Large accent text (3.26:1 on mist) |
| `--orange-text` | #b4520a | nav active ≈ #d05000 | Small orange text (5.06:1 on white) |
| `--orange-bright` | #f08a10 | panel icons ≈ #f08000–#f09000 | Icons, rules, bullets |
| Button gradient | #c9650a → #a94c04 | CTA common #b05000–#d08000 | Primary buttons (white text 3.9–5.6:1) |
| Flame | #ffd650 / #fec23a / #fdb52a / #f59c16 / #e9870d | flame #fea204, #f0c030 | Hero flame layers |
| Silver | #ffffff → #e3e5e7 → #a7aaae | — | Silver ribbon |
| `--mist` | #ebebec | hero mist ≈ #e9e9ea | Hero base |
| Glass panel | rgba(44,45,48,.66) → rgba(22,23,25,.74), 1px rgba(255,255,255,.42), blur 14px | panel ≈ #232425–#555657 | Capability panel |
| `--charcoal` | #131417 | card bar ≈ #1e1e1d | Contact, service cards (#1c1d20) |
| `--gold` | #fdb72a | — (profile contact page) | Contact accents |

## Typography
Plus Jakarta Sans (variable 200–800, OFL, self-hosted woff2). It is the closest free geometric
grotesque to the mockup's headline face; the mockup font is unidentified.

| Role | Desktop (1440) | Mobile (390) |
| --- | --- | --- |
| H1 | 3.82vw ≈ 55px, 780 weight, −0.035em, lh .99 (2 lines, same wrap as mockup) | 34–39px, 3 lines |
| Lead | 1.25vw ≈ 18px, lh 1.4, max 35vw (3 lines, same as mockup) | 16px |
| Eyebrow | 11px, 600, 0.38em tracking, uppercase, orange 52×3px rule above | 10.5px |
| Section title | 2.55vw ≈ 37px, 750 | 30px |
| Nav | 14.5px, 500 | 17px (menu panel) |

## Layout
Container 85vw (≥1200; matches the mockup's 7.5% gutters), 100vw−64px (1024–1199), 100vw−32px (≤640).
Hero rhythm at 1440, measured in Chrome (mockup scaled to 1440 → build): eyebrow rule 120→118 px · title top ~155→166 px ·
buttons 363–407→399–447 px · machine x 551–1361→552–1361 px · panel 460–563→502–605 px (same 103 px height, same x-extent) ·
hero bottom 603→644 px.
Hero machine: 56.2vw wide at 38.3vw from the left (mockup 640–1580 / 1672). The flame is positioned relative to the machine so its tip always sits behind the cab.
Breakpoints: 1921+, ≤1199, ≤1023 (menu button, stacked hero, 2×2 panel), ≤640 (single column).

## Components
Header 76px, radius 0 0 16 16, white 64% + blur 16px · Buttons 48px (44px header), radius 6px ·
Panel radius 14px · Cards radius 8px (service), 12px (detail) · Icons: 24px line icons, 1.6–2px stroke ·
Focus: 3px #f08a10 outline, 3px offset.

## Motion
Minimal per Gate 1: colour/shadow hover transitions only, smooth anchor scrolling. All disabled under `prefers-reduced-motion`.
