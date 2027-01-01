# Chapter 8: BIM semantics, quantities, schedules and information quality

## Current project capability
Source occurrence/type property sets, classification/material associations and simple published quantity units, visible class/storey counts and formula-safe CSV / sheet summaries.

**Boundary:** Published values and observed meshes != measured quantities or bill of quantities. Unknown or ambiguous properties never fabricated; preview filters are not physical cuts of quantities.

## Decision rules
Keep raw value, unit, source property/quantity ID, occurrence vs type provenance, coverage and display filter separate. Avoid mixing gross/net, duplicate quantity sets and type sums. Report no quantity rather than using mesh proxy as published; distinguish derived estimates and visible counts. For future IDS, define requirements and schema/version; checking data requirements is separate from geometry and compliance.

## Implementation entry points
- `js/ifc-intelligence.js`
- `js/ifc-intelligence-ui.js`
- `js/ifc-schedule.js`
- `js/ifc-spatial.js`
- `js/ifc-viewer.js`
- `js/sheet-model.js`

Read existing specialised skills before modifying their responsibilities: `openbim-exchange`, `archicad-revit-workflow`. The belt routes to them, not duplicates or overrides them.

## Acceptance gates
- Known source-set, occurrence/type and SI/conversion cases; ambiguous unit/group/coverage tests.
- Visibility/storey filters and duplicate IDs; no clipping-dependent quantity renormalization.
- Check CSV formula-injection protection, PDF source/scope/coverage and independent semantic extraction.

Relevant existing test scripts: `npm run test:ifc-intelligence`, `npm run test:ifc-navigation`, `npm run test:sheets`. These are baseline regression hooks; they are not a substitute for the new acceptance cases or a claim that every capability already has independent testing.

## Future opportunity
- Independent IDS checking, audited derived quantities, schedule comparison and controlled export to professional quantity workflows.

## Research pointers
- [buildingSMART IFC 4.3 geometric model](https://standards.buildingsmart.org/IFC/RELEASE/IFC4_3/HTML/ifcgeometricmodelresource/content.html): Official geometry and topology; match selected schema
- [IfcOpenShell geometry processing](https://docs.ifcopenshell.org/ifcopenshell-cpp/geometry_processing.html): Independent tool reference; upstream README declares LGPL ecosystem, component licence review
- [buildingSMART IDS](https://www.buildingsmart.org/Standards/Bsi-Standards/Information-Delivery-Specification-Ids/): Official model-information requirements standard; no current runtime implementation

Room programme schedule quantities are user planning assumptions; never combine them silently with published IFC quantities. See architectural-room-programme.

## Milestone 016 — BIM space reconciliation
Read bim-space-reconciliation. A bounded separate semantic source reader inventories exact IfcSpace occurrences, even without renderable geometry. Explicit one-to-one occurrence assignment to programme type, scope and area-basis review, positive unambiguous occurrence published net areas only; no measurement or compliance. No automatic matching approval, edit, or inferred missing physical room. Run test:space-reconciliation.

## Milestone 017 — intelligent room data sheets
Read intelligent-room-data-sheets. Explicit project-specific multidisciplinary questions, review ownership, quantities with basis and source revision; stale/removed evidence is clearly labelled, specialist review is not certification. Optional matching user-supplied BIM summary is not verified against IFC and not a quantity source. Export local A4 text/vector PDF, CSV and full JSON. Run test:room-data.

## Milestone 022 — separate IFC identity and programme
Compare exact source hash from exported space review to current IFC receipt only. Do not use filename or shared wall appearance to infer equivalence. Last exported programme-bound review may have missing spaces, null deltas or unresolved scope even when source bytes match. Keep external or stale source visible; no inferred measured quantities or clinical approval.

## 023 — Authored space evidence
Explicit reviewed rectangular concept IfcSpace occurrences, conditional NetFloorArea, NTS vector/CSV and separate QA receipt; keep author confirmations, geometric quantities, programme targets and independent review separate. Rebind source changes and clear confirmations; no inferred enclosure or statutory quantity. Run test:bim-spaces and see docs/semantic-bim-space-validation.md.

## 024 — Space and drawing coordination
Link reviewed authored space occurrences to explicit indoor programme types, preserve count/area unknowns, list unresolved brief/sheet prompts, compare related baselines by stable IDs. Generate a separate measured A3 vector plan/schedule packet, visible tag omissions and exact local PDF QA receipt. Rebind and re-review stale inputs; no inferred physical completeness or specialist approval. Run test:space-coordination; see docs/space-drawing-coordination-validation.md.

## Milestone 025: multidisciplinary issue register
Route issues from actual project brief, programme, room data requirements, authored occurrence and drawing revisions. Verify named ownership, same-byte evidence review, stale source and explicit rebind. Administrative closure does not change source decisions or certify compliance. See docs/architectural-issue-management-validation.md.

## Milestone 026: document coordination
Keep file revision identity and source scope independently bound. Record manual sheet/detail/clause/row locators and named reviews of exact local bytes; never infer content correctness, completeness, measured quantities or issue closure. Re-review superseded or changed links, retain history, and check actual register outputs. See docs/document-coordination-validation.md.
