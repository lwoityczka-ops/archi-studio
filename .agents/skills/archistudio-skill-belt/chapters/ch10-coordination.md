# Chapter 10: BIM coordination, clash and BCF issue management

## Current project capability
Side-by-side source mesh review, BCF 2.1 issues and viewpoints, native local IFC triangle-surface contact/proximity screening after BVH pruning, pair selection, source-fingerprint backup, detached inbound BCF metadata and explicit relink, PDF issue report.

**Boundary:** No solid penetration depth, proven containment, federated multi-model screening, automated intentional-join exclusion, lossless BCF round-trip or regulatory clearance certification. Incomplete run not clear.

## Decision rules
Use actual triangles and recorded class pair/distance, distinguish contact, measured separation, bounds containment unconfirmed and coverage incomplete; broad-phase overlap only candidate, never hard clash proof. Keep thresholds, source frame/hash, unique GUID selection and immutable screenshot/camera tied to issue. Preserve detached BCF topics until explicit relink of actual unique components. Validate ZIP/XML against pinned version, guard archives and export text safely; desktop issue exchange independent.

## Implementation entry points
- `js/ifc-coordination-issues.js`
- `js/ifc-coordination-ui.js`
- `js/ifc-clash-geometry.js`
- `js/ifc-clash-issues.js`
- `js/ifc-clash-pdf.js`
- `js/ifc-clash-ui.js`
- `js/ifc-clash-worker.js`
- `js/ifc-bcf-import.js`
- `js/ifc-review-viewport.js`
- `js/ifc-review-visual-model.js`

Read existing specialised skills before modifying their responsibilities: `openbim-exchange`, `archicad-revit-workflow`, `architectural-rendering`. The belt routes to them, not duplicates or overrides them.

## Acceptance gates
- Exact synthetic triangle separation/contact, containment false-positive case, budget truncation and unrepresented reference coverage.
- Issue pair source/hash and camera/selection, backup source rejection, detached import/relink, archive traversal and schema checks.
- Local actual framebuffer, PDF footprint/metric labels, source unchanged; independently verify BCF source target and no certification.

Relevant existing test scripts: `npm run test:ifc-revision`, `npm run test:ifc-coordination`, `npm run test:ifc-clash`. These are baseline regression hooks; they are not a substitute for the new acceptance cases or a claim that every capability already has independent testing.

## Future opportunity
- Independent solid-geometry/clearance methods, federation with proven shared frame, professional rules and desktop BCF round-trip.

## Research pointers
- [buildingSMART IFC 4.3 geometric model](https://standards.buildingsmart.org/IFC/RELEASE/IFC4_3/HTML/ifcgeometricmodelresource/content.html): Official geometry and topology; match selected schema
- [IfcOpenShell geometry processing](https://docs.ifcopenshell.org/ifcopenshell-cpp/geometry_processing.html): Independent tool reference; upstream README declares LGPL ecosystem, component licence review
- [buildingSMART BCF XML releases](https://github.com/buildingSMART/BCF-XML/releases): Official versioned BCF schemas, 2.1 used in project
- [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh): MIT license file inspected; spatial-query candidate, existing bounded local kernel not replaced

## Milestone 025: multidisciplinary issue register
Route issues from actual project brief, programme, room data requirements, authored occurrence and drawing revisions. Verify named ownership, same-byte evidence review, stale source and explicit rebind. Administrative closure does not change source decisions or certify compliance. See docs/architectural-issue-management-validation.md.

## Milestone 026: document coordination
Keep file revision identity and source scope independently bound. Record manual sheet/detail/clause/row locators and named reviews of exact local bytes; never infer content correctness, completeness, measured quantities or issue closure. Re-review superseded or changed links, retain history, and check actual register outputs. See docs/document-coordination-validation.md.
