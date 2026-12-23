# V3.3.0-beta.1 — screenshot intake estimate
## Acceptance
- Private local original one-day screenshot: browser OCR read four time labels and scale, recovered two curves; two candidate intake periods calculated. Three-day screenshot rejected on its time axis. No cloud OCR, no uploads or external requests to OCR services.
- Chromium 143 desktop 1280px and mobile 390px viewport: consent gate before any OCR, decline, file selection, two estimates, optional time sliders, confirmation, saved history, repeat save deduplication, reload, three-day rejection, no horizontal overflow and no page errors.
- Existing baseline tide/calendar/weather/layout/version/cache tests pass. tests/water-beta-browser.cjs supports private local fixtures via environment variables; never commit real screenshots, URLs, keys or official records.
## Status and accuracy
Experimental personal retrospective estimates only. Prototype lab tests of synthetic data and one real one-day screenshot are not sufficient to validate water volume or gate operation time. The 1% target (image-derived estimate compared with source-series estimate) has not been achieved across all simulated cases. The actual approved formula and gate records are authoritative. Automatic drainage/actual opening degree is deliberately not inferred. Multiple response changes may be flagged but are not proven gate changes. User can correct start/end visually, optionally confirm checked times, and separately save a local estimate.
No telemetry or background collection; new validation samples must be voluntarily supplied and kept private. Screenshot bytes discarded after local processing. Dates on the graph lack year; the year is inferred against the current date and displayed. Historic screenshots with uncertain date/low resolution should not be treated as precise.
OCR runtime is pinned, same-source and lazy loaded; first use needs connectivity to load bundled code/model. Browser/mobile viewport tests are not iPhone physical tests; actual Safari/WeChat test remains pending.
## Release boundary
This candidate is not deployed. Publishing requires separate user confirmation.
- Service-worker test in mobile Chromium: OCR assets absent before opt-in; four same-origin OCR resources cached after recognition; repeated recognition succeeded offline after reloading.

- Risk UI refinement: first entry shows only consent/decline; screenshot instructions, image picker, results and local history unlock after explicit consent. Leaving or locking the page restores the gate. Desktop and mobile acceptance with real private fixtures rerun successfully.
