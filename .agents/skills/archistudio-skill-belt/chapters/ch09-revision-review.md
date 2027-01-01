# Chapter 9: Drawing and BIM revision evidence

## Current project capability
Pixel-based PDF/JPG/PNG old/new overlay with manual alignment and change boxes, marker DXF/PNG/PDF/CSV; IFC revision screening by unique related GlobalIds, source fingerprints, bounds/area and supported semantic indicators.

**Boundary:** Pixel differences are not semantic changes. Bounds/area and status colors are not exact shape equivalence or confirmed construction changes; absent identity and unknown frames must stay unresolved.

## Decision rules
Archive both source fingerprints/page choice/units/alignment, filters, threshold and review state. Disable stale export after change. Label manual alignment and scale in markers; DXF unitless when not confirmed. Match unique related GUIDs only within confirmed lineage; do not compare positions before shared frame confirmation. Preserve immutable source geometry and independent preview framing; reviewer confirms classifications.

## Implementation entry points
- `js/revisions.js`
- `js/ifc-revision.js`
- `js/ifc-revision-source.js`
- `js/ifc-revision-worker.js`
- `js/ifc-revision-ui.js`
- `js/ifc-identity.js`
- `js/ifc-review-visual-model.js`
- `js/ifc-review-viewport.js`

Read existing specialised skills before modifying their responsibilities: `openbim-exchange`, `precision-vector-drawing`. The belt routes to them, not duplicates or overrides them.

## Acceptance gates
- Known added/removed/modified raster fixture plus alignment/noise and unconfirmed scale; count cap and stale-export checks.
- IFC unique/duplicate/unrelated identity, changed geometry and placement, mismatched frame, incomplete coverage.
- Independently inspect images/PDF/CSV/marker layers and real mesh pick pairing; preserve source files unchanged.

Relevant existing test scripts: `npm run test:ifc-revision`, `npm run test:ifc-coordination`, `npm run test:bim`. These are baseline regression hooks; they are not a substitute for the new acceptance cases or a claim that every capability already has independent testing.

## Future opportunity
- Independent vector revision matching and richer topology/semantic comparisons, no fuzzy identity auto-match.

## Research pointers
- [Prior precision vector drawing source register](https://github.com/lwoityczka-ops/archi-studio/blob/f0e7995dd4e20367fbc8f55b18e1e3029509b3a7/.agents/skills/precision-vector-drawing/sources.md): Prior project skill, includes Autodesk DXF and Graphisoft GDL, geometry
- [buildingSMART IFC 4.3 geometric model](https://standards.buildingsmart.org/IFC/RELEASE/IFC4_3/HTML/ifcgeometricmodelresource/content.html): Official geometry and topology; match selected schema
- [IfcOpenShell geometry processing](https://docs.ifcopenshell.org/ifcopenshell-cpp/geometry_processing.html): Independent tool reference; upstream README declares LGPL ecosystem, component licence review
- [buildingSMART BCF XML releases](https://github.com/buildingSMART/BCF-XML/releases): Official versioned BCF schemas, 2.1 used in project

## Milestone 025: multidisciplinary issue register
Route issues from actual project brief, programme, room data requirements, authored occurrence and drawing revisions. Verify named ownership, same-byte evidence review, stale source and explicit rebind. Administrative closure does not change source decisions or certify compliance. See docs/architectural-issue-management-validation.md.

## Milestone 026: document coordination
Keep file revision identity and source scope independently bound. Record manual sheet/detail/clause/row locators and named reviews of exact local bytes; never infer content correctness, completeness, measured quantities or issue closure. Re-review superseded or changed links, retain history, and check actual register outputs. See docs/document-coordination-validation.md.
