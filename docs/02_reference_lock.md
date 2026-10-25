# 02 — Reference lock

| Field | Record |
| --- | --- |
| Project | Pro Madira Solutions — Phase 1 responsive landing page |
| Reference | `D:\Digital Agency\Pro_Madira\approved-homepage-mockup.png.png` (1672 × 941 px, 2 380 911 bytes) |
| Selected by | Owner (approved design, per Embark Digitals brief of 25 Oct 2026) |
| Intended page | Homepage, single page. All navigation scrolls within the page |
| Factual authority | `Pro Madira- Business Profile___.pdf` (15 pages, latest of three versions, 29 Sep 2026). Contact details cross-checked with the profile's contact page |

## Immovable features (preserved)
Original logo · orange / yellow / silver / charcoal palette · red trackless drill rig as hero subject ·
large flowing flame ribbon with silver ribbon · misty mountains and geological rock textures ·
translucent floating header · dark glass capability panel with four columns · bold two-line headline
(charcoal / orange) · orange primary CTA + light secondary CTA · white editorial services row with four dark photo cards ·
subtle logo watermarks · section order (header → hero → capability panel → services).

## Allowed substitutions (applied and recorded)
| Mockup element | Implementation | Reason |
| --- | --- | --- |
| Photographic mountains, mist, wet ground, rubble | Backdrop photography cut from the owner-approved business profile (cover, p.6) via `scripts/build-hero-photo.mjs` (refinement, 25 Oct 2026; replaced the Phase 1 SVG) | Brand artwork; used as atmosphere, not as a real site |
| 3/4-view red drill rig on wet ground | Side-profile cut-out of the company's own red drill rig, white studio background keyed out | Only the company's real machine may be shown. Source scene matches `source-photos/tmm/…-tmm-red-equipment-01.jpeg` |
| AI-generated service card photos (miners in PPE, underground duct, branded overalls) | Genuine company photos: red drill rig, workshop welding, yellow ducting stock, forklift operations | Mockup imagery is not company evidence |
| "People \| Equipment \| Productivity" | "People \| Equipment \| Solutions" | Profile wording |
| "Reliable solutions / stronger mines" | "Mining / a brighter / tomorrow" | Profile tagline (p. 2) |
| Panel descriptions (e.g. "alternative spares for leading OEMs", "on-site and remote support") | Profile-based descriptions | Unsupported claims removed, see `content-register.md` |
| "Learn More" play-button icon | Down-arrow in the same circular frame; scrolls to About | A play icon implies a video the button does not open |
| Mockup flame | Golden flame cut from the profile cover + shaded silver ribbon | Uses the approved brand artwork itself |

## Known conflicts / pending
- The original logo's flame mark is tall relative to its wordmark, so at header height the wordmark renders smaller than in the mockup. Logo proportions were preserved, not redrawn.
- The hero cut-out comes from `enhanced-review/` and needs owner approval before public use (see asset manifest).
- Notes PDF spells the email `promadirasoulutions`; the business profile's `promadirasolutions.co.za` was used.
