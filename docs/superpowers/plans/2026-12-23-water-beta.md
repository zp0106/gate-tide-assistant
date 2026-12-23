# Water screenshot beta implementation
**Goal:** Add a local-only, opt-in retrospective intake estimate beta to the existing PWA without changing the official release.
**Architecture:** Numeric OCR and chart extraction isolated from candidate analysis and local record UI. Lazy same-origin pinned OCR runtime, no uploads.
**Spec:** docs/superpowers/specs/2026-12-23-water-beta.md
## Tasks
1. RED: pure core tests for chart time-axis validation, 288 point sample requirement, intake-only detection, volume calculation from reconstructed workbook formula, partial/invalid input rejection, historical dedup. Implement modules and GREEN.
2. RED: test grid/time parsing and real/synthetic screenshot browser recognition; vendor official Tesseract package with licenses, numeric OCR only, geometry extraction, quality rejection including three day chart and screenshot blocking. GREEN with local-only fixtures.
3. RED: beta UI regression test risk gate, selection, display, optional graphical time correction, confirm local records and date summary. Integrate in water module with no new settings steps. Update version/caches; lazy OCR cache after use, no app startup download. GREEN.
4. Run all existing tests adjusted only for intentional beta version identifiers, run Chromium desktop and mobile viewport, confirm data not transmitted, document limitations; no real data in repo, no publish.
