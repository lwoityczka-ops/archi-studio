# Chapter 11: Technical plans, presentation sheets and reliable exports

## Current project capability
A1–A4 local multipage PDF, true-scale vector concept plan, raster 3D/IFC NTS snapshots, published schedule coverage/revision/title block, PNG/DXF/GLB and review reports, separate native reference DXF and omission inventory (excluded from concept sheets).

**Boundary:** No real cut-derived construction elevations or sections, perfectly faithful native vector round-trip or unlimited capture; captured raster orthographic views remain NTS.

## Decision rules
Establish drawing purpose, revision, view source and scale status, exact paper dimensions, source geometry versus raster. At 1:100 a 5 m line is 50 mm; independently inspect vector paths, page size, clip and print Actual size. Reject oversize or provisional fixed-scale plan, never resize silently. Keep title blocks editable, counts and units traceable, raster NTS. Validate GLB with independent glTF validator and viewer; materials/units/geometry compare with source.

## Implementation entry points
- `js/sheet-model.js`
- `js/sheet-pdf.js`
- `js/sheet-ui.js`
- `js/exporters.js`
- `js/native-cad.js`
- `js/revisions.js`
- `js/ifc-clash-pdf.js`
- `js/viewer3d.js`

Read existing specialised skills before modifying their responsibilities: `precision-vector-drawing`, `architectural-rendering`, `openbim-exchange`. The belt routes to them, not duplicates or overrides them.

## Acceptance gates
- Actual PDF MediaBox, physical length, hosted opening gaps, fixed-scale block and Fit NTS.
- Representative sheets rendered/read at full size for legibility, no clipping, source/revision caption and quantity coverage.
- Read DXF/GLB independently; export size/device caps and no hidden client location or unsupported claims.

Relevant existing test scripts: `npm run test:sheets`, `npm run test:ifc-clash`, `npm run test:bim`, `npm run test:precision-skill`. These are baseline regression hooks; they are not a substitute for the new acceptance cases or a claim that every capability already has independent testing.

## Future opportunity
- Vector section/elevation derivation, associativity and sheet templates, checked independent GLB and real printer validation.

## Research pointers
- [Prior precision vector drawing source register](https://github.com/lwoityczka-ops/archi-studio/blob/f0e7995dd4e20367fbc8f55b18e1e3029509b3a7/.agents/skills/precision-vector-drawing/sources.md): Prior project skill, includes Autodesk DXF and Graphisoft GDL, geometry
- [Architectural Graphic Standards, 12th ed.](https://www.wiley.com/en-us/Architectural%2BGraphic%2BStandards-p-9781118909508): Book catalog only; drawing conventions, details; check local standards
- [Khronos glTF Validator](https://github.com/KhronosGroup/glTF-Validator): Apache-2.0 license inspected; independent validation candidate, not bundled
- [jsPDF](https://github.com/parallax/jsPDF): Existing vendored library reference; versioned PDF independent verification still needed
- [PDF.js getting started](https://mozilla.github.io/pdf.js/getting_started/): Official rendering API overview, not semantic vector extraction
- [Khronos glTF format](https://github.com/KhronosGroup/glTF): Official interchange specification; verify extension support

## Milestone 017 — intelligent room data sheets
Read intelligent-room-data-sheets. Explicit project-specific multidisciplinary questions, review ownership, quantities with basis and source revision; stale/removed evidence is clearly labelled, specialist review is not certification. Optional matching user-supplied BIM summary is not verified against IFC and not a quantity source. Export local A4 text/vector PDF, CSV and full JSON. Run test:room-data.

## Milestone 018 — visual interchange
The new textured shell GLB is separate from Classic GLB and vector/BIM documents. It is visual-only, with no source IFC entities, quantity/approval claim or scenes/lights. Follow rendering-priority-roadmap.md before advancing to verified technical elevations, sections, associative dimensions and coordinated issue sheets.

## Milestone 019 — scene presentation
Detached visual-scene GLB explicitly separates source shell and staged objects; no dimensions, semantic room or furniture takeoff, site survey or construction material changes. Record source hash, camera, mood and offline runner settings; review actual output and image bounds. Classic and textured shell exports remain separate.

## Milestone 021 — actual vector elevation/section sheets
Capture source-bound model-axis elevations and axis-coordinate cut-only sections from the same concept shell used by 3D. Preserve physical mm paper scales and explicit datum, overall dimensions, differentiated stroke weights, clipped cut hatch and traceable section references. Guard stale/mixed capture sources and provisional units; avoid automatic scale changes. Separate model-metre DXF is view-coordinate linework only. Use `npm run test:technical` and independent PDF/DXF/GLB readback per docs/technical-drawing-validation.md. No behind-plane projection, detailed associative annotation, native IFC or construction issuance.

## Milestone 022 — coordinated issue evidence
Full captured plan (labels included), technical source, layout, physical scale and omitted/unlinked scope reviewed in QA. Exact prepared PDF receipt and re-selected byte match are separate from print/geometry/legibility acceptance. Captures from a previous project load must be cleared. Do not claim raster/schedule views share the model frame; no construction issue approval.

## 023 — Authored space evidence
Explicit reviewed rectangular concept IfcSpace occurrences, conditional NetFloorArea, NTS vector/CSV and separate QA receipt; keep author confirmations, geometric quantities, programme targets and independent review separate. Rebind source changes and clear confirmations; no inferred enclosure or statutory quantity. Run test:bim-spaces and see docs/semantic-bim-space-validation.md.

## 024 — Space and drawing coordination
Link reviewed authored space occurrences to explicit indoor programme types, preserve count/area unknowns, list unresolved brief/sheet prompts, compare related baselines by stable IDs. Generate a separate measured A3 vector plan/schedule packet, visible tag omissions and exact local PDF QA receipt. Rebind and re-review stale inputs; no inferred physical completeness or specialist approval. Run test:space-coordination; see docs/space-drawing-coordination-validation.md.

## Milestone 025: multidisciplinary issue register
Route issues from actual project brief, programme, room data requirements, authored occurrence and drawing revisions. Verify named ownership, same-byte evidence review, stale source and explicit rebind. Administrative closure does not change source decisions or certify compliance. See docs/architectural-issue-management-validation.md.

## Milestone 026: document coordination
Keep file revision identity and source scope independently bound. Record manual sheet/detail/clause/row locators and named reviews of exact local bytes; never infer content correctness, completeness, measured quantities or issue closure. Re-review superseded or changed links, retain history, and check actual register outputs. See docs/document-coordination-validation.md.
