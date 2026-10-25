# 05 — Visual diff log

Method: real Chrome captures via Playwright (`qa/shot.mjs`, `qa/capture.mjs`), compared with the
mockup scaled to 1440 px wide and stacked above the capture (`qa/compare.mjs`). Each pass records the three
largest differences, the fix, and the observed result. No pixel-perfect claim is made: photography,
font and machine angle differ by design (see reference lock).

## Pass 0 — first build (1440 × 810)
Port 4173 was already serving another local project, so the first capture showed the wrong site.
Moved Pro Madira to port 4310. The first valid capture followed.

## Pass 1
| # | Difference | Fix | Result |
| --- | --- | --- | --- |
| 1 | Mountains dark and smudgy, overpowering mist; tagline unreadable over them | Lower crag-texture contrast, more mist bands | Tagline readable; mountains became too faint (carried to pass 2) |
| 2 | Flame saturated orange with hard, stripe-like folds | Lighter, more golden gradients; dark crease opacity .55→.32 | Closer to mockup's golden flame |
| 3 | Hero ~110 px too tall; lead 4 lines vs 3 | Lead width 31→35vw; title size reduced | Lead still 4 lines (carried) |

## Pass 2
| # | Difference | Fix | Result |
| --- | --- | --- | --- |
| 1 | Hero still too tall; panel descriptions 3 lines | Shorter verified lead tail; tighter panel padding; shorter descriptions | Lead 3 lines ✓ |
| 2 | Mountains too faint; mockup's dark left cliff missing (cropped by cover scaling) | Restored texture strength; moved cliff inward in the SVG | Left cliff visible ✓ |
| 3 | Logo wordmark much smaller than mockup | **Not changed.** Original logo proportions preserved | Recorded as limitation |

## Pass 3
| # | Difference | Fix | Result |
| --- | --- | --- | --- |
| 1 | Headline block 120 px tall vs ~97 px | Title 3.82vw, line-height .99 | Title 112 px; line wraps match mockup ✓ |
| 2 | TMM Spares description wraps to 3 lines | Shorter verified wording | All four descriptions 2 lines; panel 103 px = mockup ✓ |
| 3 | Machine ~60 px lower than mockup | Follows from 1 and 2 | Machine x-span identical; panel 42 px lower than mockup |

## Responsive / full-page findings fixed during QA
- 768 and 390: flame rose behind the headline and lead, putting orange text on orange. Masked the flame's upper portion into the mist and shifted it right. Text fully legible ✓
- 390: machine cab cropped at left. Visual resized to 104vw ✓
- 1024: drill boom clipped at right edge. Visual repositioned ✓
- Service-card photos ignored `aspect-ratio` because of their `height` attribute (`img { height: auto }` added) ✓
- "Additional services" card stretched into an empty grey box. Restyled as a charcoal brand panel with watermark ✓
- Capture artefacts (lazy images missing, smooth-scroll offset) fixed in the capture script, not the site.

## Final state (qa/screenshots/final)
Closely matches: header proportions and nav order · two-line headline wrap and colour split · CTA styling ·
glass panel structure, size and position along x · machine placement · flame and silver ribbon composition ·
watermark · white services row with four dark cards.

Remaining visible differences:
1. **Background realism:** photographic mountains and rubble in the mockup vs stylised SVG illustration (truthful substitute).
2. **Machine:** side profile of the company's real rig vs the mockup's dramatic 3/4 render; no wet-ground reflection of comparable richness.
3. **Logo wordmark** reads smaller at header size (original proportions kept). Hero is ~40 px taller than the mockup at 1440.

---

# Hero realism refinement (owner request, 25 Oct 2026)

Scope: hero background, rocks, flame and machine integration only. Rollback tag: `checkpoint/before-hero-realism`.
Captures: `qa/screenshots/hero-before/`, `qa/screenshots/hero-after/` (+ `compare-{1440,1024,390}-mockup-before-after.jpg`).

## Inspection: what was illustration vs photograph (before)
| Layer | Before | After |
| --- | --- | --- |
| Mountains, mist, wet ground | Procedural SVG (illustration) | Profile-cover / page-6 cliff photography + mist, wet ground from the cover |
| Foreground rocks | Procedural SVG polygons | Cover rubble photography, masked and tiled |
| Brand flame + silver ribbon | Inline SVG gradients | Golden flame cut from the profile cover (unaltered pixels); shaded metallic silver ribbon |
| Drill rig | Company photo cut-out (only photograph in hero) | Same photo; leftover studio floor removed; reflection, contact shadow, ambient occlusion |

No high-resolution or vector flame source exists in the project. The profile PDFs embed a single ≈1055×1491 raster per page,
and the transparent logo holds only the small flame mark. The cover raster is therefore the best available source.

## Passes
| # | Difference | Fix | Result |
| --- | --- | --- | --- |
| 1 | Machine sat on a flat white studio plate; floor looked pasted | Second, floor-zone-limited background key in `build-images.mjs` | Wheels stand on the photographic ground ✓ |
| 2 | Wet-ground horizon sat behind the rig's cab, so the rig floated on rock | Horizon raised (430→398), ground feathered | Rig grounded ✓ |
| 3 | First silver ribbon read as a pipe, not the brand ribbon | Rebuilt as the Phase 1 crescent with metallic gradient and specular edge | Brand silhouette restored ✓ |
| 4 | Photo flame read as narrow vs mockup | Flame 64–66% of rig width, rendered at 75% height (the mockup's broader ribbon) | Closer silhouette; very slight vertical compression |
| 5 | 768/390: cliff layer showed a hard top-left block; ground horizon fell below the rig | Feathered cliff edges; per-breakpoint `--ground-shift` puts the horizon 17–46 px above the wheels at 360–1023 px | Rig grounded on tablet and mobile ✓ |

## Evaluation against the mockup (1440)
1. Photographic realism: rocks, cliffs and wet ground are now photographic texture, with no polygons.
2. Flame dimensionality: real folds, highlights and gradients from the brand artwork. Softer than the mockup because of its low source resolution.
3. Rocks / mountains: natural mineral texture. Cliffs are lighter and mistier than the mockup's dramatic peaks.
4. Machinery integration: contact shadow, soft reflection and occlusion. The side-profile angle stays (factual photo).
5. Lighting: neutral diffuse light on backdrop and rig. The mockup's warm rim lights and headlamp glow are not reproduced.
6. Depth: three planes (cliffs, ground, rubble foreground) plus mist.
7. Brand fidelity: the flame is the owner-approved profile artwork itself.
8. Mobile: the rig sits on wet ground with rubble below the panel.

Regression: below the hero, 0 px differ from the Phase 1 full-page capture at 1440 and 390 (page heights identical). 56/56 functional checks pass.

---

# Hero precision cleanup (owner request, 25 Oct 2026)

Rollback tag: `checkpoint/before-hero-cleanup`. Evidence: `qa/screenshots/cleanup-before/`, `cleanup-after/`, `cleanup-closeups/`.
Before close-ups were rendered from the checkpoint tree (exported and served separately; it matched the recorded before capture with 0 differing values).

## 1. Machine cut-out (`scripts/build-images.mjs`)
The source cut-out is a sharpened studio photo with white background trapped inside the machine. The old key only flood-filled from the image edge.
New key, in order:
- Enclosed near-white regions ≥40 px are background (17 gaps: cab window, hose-loop interiors, the wedge behind the feed cylinder, under the boom).
- Light-grey gaps framed by cable (8-connected, darker-neutral ring, ≥1 core-black neighbour) are background. This added 114 slivers between hydraulic hoses.
- The sharpening halo ring next to background is absorbed. The floor-shadow rim in the contact band is grown by colour only.
- Edge pixels within 3 px of background are matted against white (colour-to-alpha), so anti-aliased edges keep their true colour with no white halo.
- Protected zones (hand-checked source rectangles) keep genuine light parts: feed-beam rails, labels and drill head, feed cylinder chrome rods, boom rod, extinguisher label, work lights.

Machine pixels are never recoloured or redrawn.

Measured on the 1600 px web asset (`qa/cutout-check.mjs`): opaque near-white pixels went from 18,385 to 955. The remaining 71 light pixels at the alpha edge are chrome rods and rail edges against open air.

## 2. Flame and ribbon (`scripts/build-hero-photo.mjs`)
- Old faults: speckled fragments, a stray grey line and a translucent grey patch, all left over from the cover's own see-through ribbon; plus a flat-cut ribbon top.
- The flame layer now keeps only the largest connected flame body with its interior holes filled. Its edge is anti-aliased from a smoothed mask, and edge colours are decontaminated from the flame interior. The flame's own pixels are unchanged.
- The silver ribbon is one continuous vector crescent. Its ends start above the canvas, and its Bézier joins are made tangent-continuous, so there is no kink.
- Its upper part leans right, and the CSS flame position was nudged so no decorative pixel sits behind hero text (`qa/text-clearance.mjs`: 0 px at 1440/1024/768/390).
- On mobile and tablet the flame fades out above the buttons.

## 3. Rocks and atmosphere
Root cause found: the mask helper passed a 1-channel PNG to `joinChannel`, which sharp decodes as sRGB, so **no feathering mask had ever been applied**. This is why the cliff boxes, the hard ground slab and the rubble band edges were visible. Masks are now interleaved as raw RGBA.

With working masks:
- The cliffs fade softly. Their strength was retuned to match the approved look.
- The wet ground now reaches the canvas bottom with cross-faded tiles instead of a hard mirror seam.
- A soft horizon haze was added.
- The rubble piles start below the cover's own ground strip, and their edges are softened.

## Verification
56/56 regression checks pass. Below the hero, 0 px differ at 1440 and 390 (page heights unchanged). The build is OK.
Layers are still independent: environment, rubble, flame, machine + reflection, glass panel, live text.

## Remaining
- A hair-thin light sliver beside the right cab pillar (source ≈ x 718–722, y 258–300) sits inside the work-light protected zone. If wanted, correct it by hand.
- The cut-out's chrome rods against open air keep a faint light edge. That is genuine metal, not background.

---

# Mobile hero implementation (owner request, 25 Oct 2026)

Rollback tag: `checkpoint/before-mobile-hero`. Scope: ≤640 px only. Desktop (≥1024) and tablet (641–1023) are locked.

**Design authority:** the brief refers to a "selected winning mobile mockup", but no mobile mockup file exists in the project folder.
The only mockup present is the approved desktop one. This build follows the brief's written direction; compare it against the mockup once that file is supplied.

## What changed at ≤640 px
- **CTA:** one CTA ("Our Services"). The secondary "Learn More" is hidden on mobile only, and stays in the DOM for desktop.
- **Machine stage:** the rig is rendered at 152vw (≈1.5× the previous size). It bleeds off the right edge, so the drill feed runs out of frame.
  The profile flame (46% of the rig width) rises behind the cab, with its top fading out under the CTA.
- **Backdrop:** pinned to the hero bottom edge at a fixed 1100px height, so the photographic horizon sits 30px above the wheels at every phone width (≈50px at 600–640).
  The crop is shifted right (90%) to bring the cliffs in. It is transparent behind the copy block, so the text reads on light mist.
- **Capability carousel:** the four existing cards become a native scroll-snap track.
  - Each card is a glass card at 80% width, so card 2 peeks.
  - Each card carries an icon, title, summary and an arrow cue. The whole card is the tap target, linking to its service detail.
  - Four pagination dots (32×32 targets): the active dot follows swipes, tapping a dot scrolls its card into place, and the end of the track selects the last dot.
  - Reduced motion: dot scrolling is instant. Keyboard: tabbing to a card brings it into view, with a visible focus ring.
- **Layers kept separate for future motion:** environment, rubble, flame, machine + reflection, glass cards, text, CTA.

## Verification
- **Desktop and tablet unchanged:**
  - 1024 and 768: full page identical, 0 px differ.
  - 1440: 0 px differ on a repeat capture. A first capture differed in one service-card image that decoded late; the same build captured twice also differed, proving it was capture timing.
- **Mobile below the hero unchanged** (`qa/below-hero-diff.mjs`, hero height normalised in both builds): 0 differing values at 390, 360 and 430.
- **Functional:** 71/71 pass (56 original + 15 new carousel/breakpoint checks). No horizontal overflow from 360 to 1920.
- **Flame behind text** (`qa/text-clearance.mjs`): 0 px at 1440/1024/768/390.
- **Hero copy contrast** (`qa/hero-contrast.mjs`, worst backdrop pixel per text line), mobile 390/360: eyebrow 5.46:1, title 3.26:1 (large), lead 7.90–9.10:1.

## Found, not changed (outside scope)
The 768 px tablet headline ("Built for Performance", large orange) measures 2.97:1 against the 3:1 large-text minimum, where a cliff passes behind it.
This is identical in the approved build and needs a tablet-only backdrop fade if it is to be fixed.

---

# Mobile fidelity rebuild (owner request, 26 Oct 2026)

**Design authority:** `docs/reference/approved-mobile-mockup.png` (supplied by the owner). It is measured on a 390px crop
(`docs/reference/approved-mobile-mockup-390.png`, 2.051 mockup px per CSS px). Comparisons: `qa/screenshots/mobile-fidelity/`.
Scope: ≤640px only. Desktop and tablet are pixel-identical to the previous approved build: 0 differing values at 1440, 1024 and 768.
(At 1024 a first capture differed only in late-loading service-card photos; a repeat capture is identical.)

| Element | Mockup (390) | Build (390) |
| --- | --- | --- |
| Header | full-bleed, 75px, rounded bottom; logo 25–127; menu 324–371 | full-bleed, 76px, 22px radius; logo 25–123; menu 324–371 |
| Eyebrow / title / lead | y 104 / 128 / 247 | y 104 / 130 / 252 |
| CTA | 25–193 × 329–366 | 24–190 × 338–382 (44px touch height) |
| Machine | whole rig, 12–389, roof 398, wheels 479 | whole rig, 12–389, roof 404, wheels 479 |
| Card 1 / card 2 | 15–320 × 540–684 / starts 329 | 15–320 × 537–686 / starts 329 |
| Dots | y 701, round, orange active | y 700–724, round, orange active |

## What changed
- **Header:** full-bleed white bar (76px, rounded bottom), larger logo, and a 47×45 soft-white menu button. The footer logo is unchanged.
- **Copy:** 24px gutter, no orange rule, a tighter eyebrow, and a 38px/800 headline locked to three lines ("Built for" / "Performance") at every phone width.
  The lead is 13.5px; the 12.8px mockup size was raised for readability. There is one CTA.
- **Machine:** the full company rig at 96.7vw (12px in from the left, reaching the right edge), 22px under the CTA.
  The reflection is stronger (80% opacity, unblurred) on darker wet ground.
- **Flame:** the profile-cover flame, 352px tall, rises from under the header down behind the rig. It is rotated 5° and positioned so its gold stays clear of the orange headline line (WCAG check below).
- **New mobile-only foreground** (`…-hero-rockfield-mobile-profile-{700,1000}.webp`), built from cover photography:
  wet ground with its specular sheen, sharp mid rubble, then out-of-focus foreground rocks.
  Each band is a single cover region scaled once, with no tiling or mirror seams. It is anchored to the rig, so the ground starts at the wheels and dark rock sits behind the cards.
  It is a CSS background inside the mobile media query, so desktop never downloads it.
- **Backdrop:** the right-hand cliffs are visible from the header down behind the flame. The copy area stays light.
- **Cards:** smoky frosted glass (white tint at 15→4.5→8%, blur 14px, saturation 1.3, edge highlight, deep shadow) over the dark rock.
  Layout: a 54px icon box, kicker, two-line headline, three-line description, and a 37px arrow at the right middle. Card 78% wide (305px), 9px gap, 15px snap padding.
  Inherited row gap removed. Kickers use the full width, so all four cards are 149px (mockup 144).
- **Dots:** round, 8px grey / 9px orange active, 24px targets.

## Card copy
The mockup's card copy ("Quality spares for underground mining equipment to keep you moving") is not supported by the profile.
Mobile cards use verified wording instead: see `content-register.md`.

## Checks
- **Functional:** 71/71.
- **Hero contrast** (`qa/hero-contrast.mjs`, worst backdrop pixel per line) at 600, 430, 390 and 360: eyebrow 4.68:1, title 3.12:1 (large), lead ≥6.84:1.
- **Mobile sections below the hero:** unchanged (0 values at 390, 360 and 430, hero height normalised).
- **Flame-behind-text** (`qa/text-clearance.mjs`): now covers ≥641px only, because the mockup places the flame behind the dark headline by design. Mobile legibility is enforced by the contrast check.

## Remaining gap
- **Machine angle:** the mockup's rig is a 3/4 render. Ours is the real side-on photo.
- **Mountains:** the mockup has dark mountains flanking both sides of the stage. Ours shows the right side only; the left is mist, because the available cliff photography is light and limited.
- **Reflections:** the mockup's wet-ground reflection has stronger red streaks and specular sparkle than the cover ground can provide.
- **Flame position:** the flame sits further right than in the mockup, which keeps its gold off the orange headline.
- **Dots:** there are four dots (four capabilities); the mockup shows three.
