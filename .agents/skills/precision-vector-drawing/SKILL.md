---
name: precision-vector-drawing
description: Use when ArchiStudio needs exact CAD drawing or editing, DXF linework and curves, snaps, trimming, offsets, coordinate transforms, associative dimensions, vector PDF sheets, plans, elevations, sections, or geometric validation.
---

# Precision vector drawing

**Core principle:** store true model geometry in metres with traceable source coordinates; derive views, display meshes and printed marks from it. A picture, a tessellated curve and a semantic BIM object are three different things.

## Before implementation

Run Spec Kit (specify → plan → tasks → implement). Check the active spec, the following current implementation boundaries, and the relevant chapter. Do not add dependencies, modify real client models, or claim desktop compatibility from a local preview.

| Existing area | Read before changes | Current boundary |
|---|---|---|
| DXF/PDF import | `js/importers.js`, `js/native-cad.js` | legacy wall segments (lossy), separate analytic supported 2D native reference; PDF is a raster underlay |
| 2D authoring | `js/app.js` | metre-based straight walls and hosted openings; new primitive types need a migration/undo plan |
| Export | `js/exporters.js`, `js/native-cad.js` | concept DXF geometry separate from analytic reference DXF in confirmed source frame; not whole-file reconstruction |
| Sheets | `js/sheet-model.js`, `js/sheet-pdf.js`, `scripts/test-sheets.mjs` | actual paper-space vector plan; raster views NTS; fixed scale blocked for provisional input |
| BIM | `js/bim.js`, `js/ifc-geometry.js` | concept IFC export and read-only imported mesh; raw CAD linework is not semantic BIM |

## On-demand references

- [Coordinate systems and provenance](chapters/ch01-coordinate-systems.md) — units, local origin, coordinate transforms, source evidence.
- [Native curves and topology](chapters/ch02-curves-and-topology.md) — circular arcs, bulges, intersections, offsets, robustness and curve approximation.
- [Drawing documentation and exchange](chapters/ch03-drawings-and-exchange.md) — paper scale, line weights, dimensions, cut/projected geometry and interoperability.
- [Glossary](glossary.md), [patterns](patterns.md), [decision table](cheatsheet.md), [source register](sources.md).
- [Runnable original examples](examples/reference-geometry.mjs): execute the paired checks from the project root with `node --test scripts/test-precision-drawing-skill.mjs`. Illustrative limited-scope helpers, not an implemented CAD engine.

## Decision workflow

1. Establish intended deliverable (reference linework, editable CAD primitive, BIM element, derived view, physical drawing). Record units and frames explicitly. For DXF, inspect entity type, handle, layer, OCS, unit metadata and source hash; for an image, record calibration evidence.
2. Keep source geometry, normalized analytic primitives and generated display segments separate. Preserve signed sweep, closure, curve extrema and reversible origin where supported. Inventory unsupported, malformed, filtered, approximated, budget-capped and omitted annotation entities with reason, count and original ID; a lossy preview must be labeled, never silently committed as exact geometry.
3. Define separate tolerances for robust predicates, model snapping, display approximation, and print deviation. Specify units, test cases and error budgets; do not use one global epsilon. Verify topology and hosted opening relationships before a transactional edit/undo.
4. Represent candidate wall classifications as proposals. No inferred wall thickness, level, height or openings without input/confirmation. Persist only supported, validated results; never delete the prior project on a failed import.
5. Keep paper-space and model-space independent. For denominator N, a length of m metres prints as m × 1000/N mm; 5 m at 1:100 = 50 mm. Do not relabel Fit as a fixed scale, scale raster captures, or claim calibrated dimensions from unknown units.
6. Run unit tests (synthetic exact cases), independent exchange/print validation, the existing application regression suite, and targeted browser tests before enabling a feature. Record exact app versions and exclusions; only desktop acceptance demonstrates Archicad/Revit exchange.

## Common mistakes

| Symptom | Fix |
|---|---|
| Arc renders smoothly but DXF exports chords | retain the analytic curve; chords are display-only |
| Last closed polyline edge loses its curve | use last vertex's outgoing bulge |
| Arc mirrored or reversed | transform its source basis/handedness and verify endpoints, not arbitrary sign swaps |
| Near-collinear segments merge incorrectly | use robust orientation separately from physical snap radius; preserve overlap interval |
| Far-origin coordinates lose precision | use local origin and keep source-frame/inverse transform |
| Output scale changes with zoom/page fit | use physical mm, reject oversize fixed-scale sheets |
| File inventory counted as reconstruction | publish only actually supported geometry/data and omissions |

Use `archicad-revit-workflow` for desktop exchange, `openbim-exchange` for IFC semantics, and `architectural-rendering` for render pipeline matters. This is an original engineering reference; commercial book text is not embedded.

## 021 runtime application
`js/technical-drawings.js` derives model-axis elevations and exact cut-only sections from the existing concept shell; `js/sheet-pdf.js` produces measured vector sheets and `technicalDXF` exports view-coordinate model-metre lines. Verify via `npm run test:technical`, independent raw GLB/PDF/DXF readback as documented in docs/technical-drawing-validation.md, and real desktop acceptance. Do not generalise concept-shell boxes to arbitrary native BIM geometry or claim fully associative annotation.
