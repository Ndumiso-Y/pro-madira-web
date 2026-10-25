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
