# Chapter 14: Product engineering, accessibility, privacy and release assurance

## Current project capability
Local offline-first authoring, saved projects, Node test suites, targeted browser and independent fixtures, bounded IFC workers and rendering, explicit import/export controls; network site lookup and optional speech exceptions.

**Boundary:** No universal browser/device performance guarantee, accessibility certification, comprehensive security audit, cloud sync/auth or production-grade statutory compliance.

## Decision rules
Use Spec Kit and test-first incremental development, update belt for new module. Inspect AGENTS and repository branch; preserve working features. Threat-model untrusted files/archives/provenance, type/size/schema limits, cancellation, sanitize transport/CSV/XML, no external processing without explicit approval/rights. Validate save/migration and rollback, use version-pinned dependency review (license, supply chain, transitive cost, performance). Measure tested device targets and p50/p95; keyboard operability, focus, contrast/non-color cues, status messages and usable small screens. Document independent or browser gates not run; no main merge or live deploy without approval.

## Implementation entry points
- `js/app.js`
- `js/viewer3d.js`
- `js/importers.js`
- `js/ifc-worker.js`
- `js/ifc-clash-worker.js`
- `index.html`
- `css/styles.css`
- `scripts/dev.js`
- `package.json`

Read existing specialised skills before modifying their responsibilities: `architectural-rendering`, `openbim-exchange`, `precision-vector-drawing`. The belt routes to them, not duplicates or overrides them.

## Acceptance gates
- Regression suites plus targeted actual browser/independent tool checks on representative synthetic fixtures; verify feature claims.
- Limits and cancellation, malformed ZIP/PDF/IFC/JSON, lost GPU context, repeated open/close and offline mode.
- Keyboard/mouse and mobile flows, accessible focus/status, privacy/rights and safe export, dependency/license audit; no new spend.

Relevant existing test scripts: `npm run test:research`, `npm run test:bim`, `npm run test:ifc-geometry`, `npm run test:ifc-navigation`, `npm run test:ifc-intelligence`, `npm run test:ifc-presentation`, `npm run test:ifc-render-studio`, `npm run test:sheets`, `npm run test:ifc-revision`, `npm run test:ifc-coordination`, `npm run test:ifc-clash`, `npm run test:precision-skill`. These are baseline regression hooks; they are not a substitute for the new acceptance cases or a claim that every capability already has independent testing.

## Future opportunity
- Automate representative-device performance, WCAG review, security/threat-model checks, reproducible releases and controlled desktop acceptance.

## Research pointers
- [MDN SpeechRecognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition): Browser support and online-recognition privacy
- [OWASP File Upload Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html): Untrusted file handling reference, adapt to offline browser
- [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/): Accessibility acceptance reference; not certification
- [Playwright trace viewer](https://playwright.dev/docs/trace-viewer): Browser acceptance evidence reference; no new install
- [South African Protection of Personal Information Act](https://www.gov.za/documents/protection-personal-information-act): Privacy design reference; no legal certification
- [GitHub Spec Kit](https://github.com/github/spec-kit): Previously reviewed templates; use project workflow without installing new CLI
- [Book-to-Skill pinned source](https://github.com/virgiliojr94/book-to-skill/tree/263b0dfa0409ebd077659d126eb2e7769aa338c5): Local no-install technical extraction, original notes only

## Milestone 018 — desktop-first rendering gate
Use scripts/test-render-performance-browser.py for small and medium synthetic shell cases in classic draft, studio draft and studio high; record actual renderer, hardware/software hint, framebuffer, draw/triangle and memory counts, p50/p95 CPU and cadence, optional non-disjoint GPU query samples. Review same-camera screenshots and all prior browser/independent gates. Do not merge merely because CPU tests or Blender proof pass.

## Milestone 019 — scene studio
Bound source snapshot and scene counts, validate source on edit/export, preserve stale scenes but block their application to another geometry revision. Local scene GLB only, no arbitrary external asset URIs or scripts; import with reviewed Blender and disabled autoexec. New focused regression and browser script; no new install. Record visual limitations and desktop gate.

## Milestone 020 — cinematic gates
Keep saved sequence bound to the entire normalized visual scene, explicit stale replacement, no source edits or upload. Verify pure path/cut/budget logic, actual GLB source buffers, local renderer and encoded frame count. Browser UX and representative hardware remain desktop gates.

## Milestone 021 — technical drawing gates
Run focused geometry, scale, cross-reference and stale-source tests, all npm suites, independent GLB/PDF/DXF measurement and visual sheet review. Check actual exported line weights, metres, hatch containment and print at 100%. Record browser/device status separately; Chromium missing in this environment. Keep session-only captures and unsupported construction, IFC sections and associative dimension scope visible. Do not release merely because the synthetic fixture passed.

## Milestone 022 — integrated QA
Route project QA through all relevant lanes with `npm run skill:belt -- --control btnQAOpen`. Evaluate live source state by scoped validators; separate input binding from portable actual byte SHA, explicit receipt re-selection and independent content acceptance. Never promote an old export or external IFC based on a matching name. Session-only registry, late-result cancellation, 64 MiB hash cap, reset on project load; no external upload. Report no all-clear score, preserve unknown counts and specialist/desktop gates. Run test:project-qa and independent example validator per docs/project-qa-validation.md; browser/device acceptance remains pending.

## 023 — Authored space evidence
Explicit reviewed rectangular concept IfcSpace occurrences, conditional NetFloorArea, NTS vector/CSV and separate QA receipt; keep author confirmations, geometric quantities, programme targets and independent review separate. Rebind source changes and clear confirmations; no inferred enclosure or statutory quantity. Run test:bim-spaces and see docs/semantic-bim-space-validation.md.

## 024 — Space and drawing coordination
Link reviewed authored space occurrences to explicit indoor programme types, preserve count/area unknowns, list unresolved brief/sheet prompts, compare related baselines by stable IDs. Generate a separate measured A3 vector plan/schedule packet, visible tag omissions and exact local PDF QA receipt. Rebind and re-review stale inputs; no inferred physical completeness or specialist approval. Run test:space-coordination; see docs/space-drawing-coordination-validation.md.

## Milestone 025: multidisciplinary issue register
Route issues from actual project brief, programme, room data requirements, authored occurrence and drawing revisions. Verify named ownership, same-byte evidence review, stale source and explicit rebind. Administrative closure does not change source decisions or certify compliance. See docs/architectural-issue-management-validation.md.

## Milestone 026: document coordination
Keep file revision identity and source scope independently bound. Record manual sheet/detail/clause/row locators and named reviews of exact local bytes; never infer content correctness, completeness, measured quantities or issue closure. Re-review superseded or changed links, retain history, and check actual register outputs. See docs/document-coordination-validation.md.
