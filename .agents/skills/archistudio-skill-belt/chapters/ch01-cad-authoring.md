# Chapter 1: Precision drawing and model authoring

## Current project capability
Metre-based straight-wall editing, hosted doors/windows, grid and endpoint snaps, measurement, undo/save, calibrated raster PDF/image underlays, native analytic planar DXF reference with confirmed units, separate source-frame export and legacy lossy straight-wall import, vertical elevation references.

**Boundary:** No true native arc editor, parametric curved walls, DWG/PLN/RVT parser, automatically semantic vector PDF import or construction-grade section.

## Decision rules
Read precision-vector-drawing first. Use immutable source IDs/units/frame, normalized native CAD primitives and separate view samples; preserve loss counts. Never label a raster underlay calibrated without measured reference. Do not invent BIM types, levels or opening hosts. Version saved-project changes and preview edits; keep one-step undo. Verify orientation, dimensions and source transforms before generating 3D or sheets.

## Implementation entry points
- `js/app.js`
- `js/importers.js`
- `js/native-cad.js`
- `js/exporters.js`
- `js/layoutgen.js`

Read existing specialised skills before modifying their responsibilities: `precision-vector-drawing`, `archicad-revit-workflow`. The belt routes to them, not duplicates or overrides them.

## Acceptance gates
- Synthetic mm/metre/unitless and mirrored/bulged DXF; preserve source and block false fixed scales.
- Known wall/opening dimensions and rollback after invalid edit; save/reload and old-project migration.
- Round-trip independently read native geometry and layers where supported; report unsupported entities.

Relevant existing test scripts: `npm run test:bim`, `npm run test:sheets`, `npm run test:precision-skill`, `npm run test:native-cad`. These are baseline regression hooks; they are not a substitute for the new acceptance cases or a claim that every capability already has independent testing.

## Future opportunity
- Build on the separate analytic reference: registration, editable native geometry, robust intersections, vector reference sheets, associative dimensions and editable parametric objects. Native geometry passed independent DXF readback; the browser acceptance gate remains pending.

## Research pointers
- [Prior precision vector drawing source register](https://github.com/lwoityczka-ops/archi-studio/blob/f0e7995dd4e20367fbc8f55b18e1e3029509b3a7/.agents/skills/precision-vector-drawing/sources.md): Prior project skill, includes Autodesk DXF and Graphisoft GDL, geometry
- [Graphisoft GDL 2D shapes](https://gdl.graphisoft.com/reference-guide/2d-shapes/): Official CAD/vector and parametric reference
- [Architectural Graphic Standards, 12th ed.](https://www.wiley.com/en-us/Architectural%2BGraphic%2BStandards-p-9781118909508): Book catalog only; drawing conventions, details; check local standards
- [PDF.js getting started](https://mozilla.github.io/pdf.js/getting_started/): Official rendering API overview, not semantic vector extraction

## Milestone 021 — analytic view geometry
For concept-shell boxes use depth-aware projected visible intervals, exact strict interior cut-plane intersections and merged boundary strokes. Model-axis side changes view orientation, not source geometry. Prefer exact model-unit coordinates and explicit section scope over screenshot tracing; reject stale/provisional captures and bounded-work excess. Verify diagonal intersections and crossing-depth cases as well as independent axis-aligned GLB oracle. Distinguish schematic opening detail and true cut-only linework from native CAD/BIM drawing generation.

## 024 — Space and drawing coordination
Link reviewed authored space occurrences to explicit indoor programme types, preserve count/area unknowns, list unresolved brief/sheet prompts, compare related baselines by stable IDs. Generate a separate measured A3 vector plan/schedule packet, visible tag omissions and exact local PDF QA receipt. Rebind and re-review stale inputs; no inferred physical completeness or specialist approval. Run test:space-coordination; see docs/space-drawing-coordination-validation.md.

## Milestone 026: document coordination
Keep file revision identity and source scope independently bound. Record manual sheet/detail/clause/row locators and named reviews of exact local bytes; never infer content correctness, completeness, measured quantities or issue closure. Re-review superseded or changed links, retain history, and check actual register outputs. See docs/document-coordination-validation.md.
