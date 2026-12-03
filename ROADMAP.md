# Invoify migration roadmap

## Objective and constraints
Ship the four mandatory Invoify functions for Star Hunter 2026, tier C, prioritizing excellent-grade reliability. Deadline: 2026-12-10 23:59:59 +08:00. Extra fees: CNY 0. Only Codex was used; no other agents/models, paid APIs, global configuration changes, other-project changes or VM downloads.

## Decisions and provenance
- Official sources: [project list](https://github.com/0x00-Migration/enroll/blob/main/projects.json), [rules](https://0x00.community/zh-CN/events/star-hunter/), [guide and README template](https://0x00.community/zh-CN/events/star-hunter/guide/).
- Base template: `012af5ac25528815c247f9185ca9ee96a22cca04`. Upstream: MIT, package 0.1.0, fixed SHA `3859b3cbae28ca4ec559db5ef87e41b798740340`. All 208 upstream snapshot files matched the inspected source byte for byte before staging.
- Preserve the upstream React UI, data model, 13 templates and translations. Apply 23 reviewable patches to the immutable source snapshot at build time; native platform adapters live in `src/platform/`. No submodule requirement.
- Vite static package, no backend. Use per-app durable localStorage because stable runtime lacks WebCrypto. This is explicitly plaintext. Native `acde:fs` writes uniquely named files only to Downloads.
- Replace Puppeteer/Chromium with html2canvas + jsPDF. A narrow pinned-library build transform skips iframe cloning and renders an isolated copy of the same upstream template. Actual PDF and generated-page previews share identical page images. Fonts, including Simplified Chinese, and currency data are bundled. Raster text is not searchable/selectable.
- Standardize two-decimal line/stage rounding in upstream discount → tax → shipping order. Validate inputs and recompute derived amounts for UI saves and Actions. Preserve logo/signature when loading; reject failed persistence before reporting success.
- Initially preserved the official CI at 0.1.3. After the user explicitly authorized the single version-line change on 2026-12-04, CI now pins acdev 1.2.3, matching local development and SDK 1.2.3. Every original check, build step and failure condition is retained; CLI and SDK are separate components.

## Milestones
- [x] M0 — investigated source, license, official rules, stable SDK and platform limits; existing doctor/GPU test passed.
- [x] M1 — implemented static migration; dependencies locked; Linux config/build and TypeScript checks passed. Meaningful commit/push and clean-checkout check are the release steps below.
- [x] M2 — five unit tests passed; two real-runtime UI tests passed; the enriched two-round case passed 29 assertions, and empty-input/mobile checks also passed. Core test completes two rounds using saved first-round data, compares invoice and JSON fields, checks downloaded PDF signatures, and records zero console errors / failed requests. PDF generation measured 1.25–2.2 seconds on this host. Empty input gives focused, linked validation feedback; 375px dark and 812px landscape were checked.
- [x] M2 persistence — independent runtime processes fully exited between launches; invoice data, theme setting and rendered theme matched exactly. Reproducible command: `bun run test:relaunch`; evidence: `.acde/relaunch-check/result.json`. Reload alone was not counted.
- [x] M3 implementation — five Actions reuse real validation/storage/export logic; successful calls and missing/duplicate-ID errors tested. Chinese README follows the public template; upstream/font/dependency licenses retained. No separate new-business-feature bonus claimed; existing upstream features are not relabeled as new. React/UX review fixed button ref forwarding, dialog nesting, input bounds and error-summary focus.
- [x] M3 release — clean source checkout, frozen install, typecheck and Linux check/build passed. First meaningful main push: `e86d9d8`. Final application commit `b233aaa` also passed clean-checkout validation. The initial old-tool CI FAIL and subsequent authorized 1.2.3 CI PASS are documented below.
- [ ] M4 — BLOCKED for local target-OS prevalidation: one read-only `acdev vm status` found no image and no running guest. No download attempted. Formal acceptance remains UNVERIFIED; public rules reserve the formal environment for judging and rebuild the final main commit.

## Evidence and acceptance scope (2026-12-04)
| Check | Host result | Formal Dopame OS |
|---|---|---|
| Information/items and calculated totals | PASS | UNVERIFIED |
| Live preview | PASS | UNVERIFIED |
| Genuine readable PDF download | PASS; independent Poppler parse/render and visual Chinese/Unicode/amount check | UNVERIFIED |
| Saved-list loading and JSON export | PASS, both rounds | UNVERIFIED |
| Excellent A: clean install | PASS for isolated source checkout/build; target OS installation not claimed | UNVERIFIED |
| Excellent B: full exit/relaunch persistence | PASS, invoice + theme | UNVERIFIED |
| Excellent C: two consecutive core rounds | PASS, zero uncaught/front-end console errors | UNVERIFIED |
| Excellent D: truthful README | Reviewed against implementation and explicit limitations | UNVERIFIED by judges |
| Five Actions | PASS in local runtime | Natural-language routing/approval UNVERIFIED |
| Steward semantic operation | Named controls and roles tested | UNVERIFIED |

## Limits and recovery
PDF is raster-based; long invoices can split rows and do not repeat table headers. Maximum 200 items and 18,000 CSS-pixel capture height; extremely long data is rejected. App storage has approximately 5 MiB quota; export JSON backups. SMTP, print/new-tab PDF and CSV/XML exports were removed from the exposed migration UI. Arbitrary scripts/languages/emoji and every template/input combination are not certified.

A user-requested reboot pause preserved all work on 2026-12-04; the user subsequently resumed. No rollback or first-push placeholder commit was used. Earlier failed runs exposed iframe cloning, upstream HTML/ref warnings and summary-focus issues; fixes were verified in subsequent runs. Keep edits in native adapters or canonical patches, not `.invoify-src/`; `bun run prepare:source` regenerates upstream-derived files.

## Release record
- Final application code: `b233aaa07ed5ce7a6e4d48065de76686f1251e8a`. Clean checkout had no materialized source directories or node_modules; `bun install --frozen-lockfile`, automatic patch replay, typecheck, Linux check and build all passed; working tree stayed clean. Generated static assets are approximately 8.3 MB.
- Cold-start Actions were delayed until the editor mounts; a complete exit/relaunch test now immediately loads a saved invoice through its Action and verifies the visible sender field. PASS. Both saved-data rounds also preserved non-empty logo and signature fields; the final PDF signature text was visually checked.
- First main push: `e86d9d8e3d834d66d4540ed6262a7489a8d80ec4`, confirmed remote. [Official CI run](https://github.com/0x00-Migration/app-invoify-craby2006/actions/runs/47168334040): FAIL at `acdev check --platform linux`; build never ran. That initial workflow used CLI 0.1.3, whose checker rejects `acde:actions` as an unknown system module. Its version diagnostic also reports missing `libgstvideo-1.0.so.0`; that is not the immediate failing check. This is explicitly not a CI PASS. Stable 1.2.3 checks/builds pass, as required for the target; no import obfuscation, fake service or safety-check bypass was introduced to hide the old-tool mismatch.
- This final documentation commit contains the same application code as the validated application commit. The final main commit's CI result is reported separately at handoff, avoiding a self-referential documentation commit loop.
- M4 remains BLOCKED for lack of an existing VM image, and all formal acceptance remains UNVERIFIED. No further no-increment environment investigation is planned. No promise of excellent grade, contest score or completion prize is made; external judging and competitive award rules apply.
- Actual extra fees: CNY 0. No task runtime or background service is intentionally left running.

## CI repair — 2026-12-04
- Public contest rules, contestant guide and migration restrictions were checked; no prohibition of this toolchain-version update was found. The user explicitly approved changing only Invoify's `ACDEV_VERSION` from 0.1.3 to 1.2.3. No corresponding change was made to Raneto.
- Preserved the user's intervening README commit `a815694`; rebased only the unpushed CI fix and pushed normally, without force.
- Fix commit: `478ebfa3735ff82b1d786968901c15c5353c4418`. Its workflow diff is exactly one replaced version line. Application sources, dependencies, checks, build steps, artifact upload and failure behavior are unchanged.
- [Verified CI run](https://github.com/0x00-Migration/app-invoify-craby2006/actions/runs/47171494359): **PASS** on Ubuntu 24.04, using acdev/SDK 1.2.3. Frozen dependency install, Linux configuration check, application build and package artifact upload all completed successfully.
- The screenshot's `acde:actions is not a system module` error is resolved in the actual Linux CI. This does not establish formal Dopame OS runtime acceptance. M4 remains BLOCKED by the previously established absence of an existing VM image; no repeated environment investigation or download was performed. Extra fees remain CNY 0.
