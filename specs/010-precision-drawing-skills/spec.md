# 010 — Precision vector drawing skill baseline

**Branch:** 010-precision-drawing-skills | **Date:** 2026-12-31 | **Status:** skill baseline only

## User stories

- **P1 Developer:** Find and apply a reusable project-local skill when implementing exact arcs, polylines, intersections, snaps or CAD import. Acceptance: discovery description and source-based, on-demand operations with geometry oracles, coordinate/units risks and failure behavior.
- **P1 Architect:** Define accurate print and model-view expectations. Acceptance: reference example checks 5 m at 1:100 = 50 mm and enforces NTS for provisional sources; plan references the actual 007 sheet behavior without claiming new rendering functionality.
- **P2 Maintainer:** Reproduce reference research and distinguish authorised inputs from commercial book metadata. Acceptance: pinned converter revision, fingerprinted original notes, public source URLs, source access boundary, and no raw third-party text or new dependency.

## Requirements

- FR-001: Project-local Agent Skills format, indexed chapters, glossary, patterns, cheat sheet, source register, original runnable examples.
- FR-002: Distinguish CAD primitives, tessellated display, building semantics, and vector PDF output. Explicit unsupported features, tolerance budgets, origin and unit provenance, host validation and transactional edits.
- FR-003: Preserve current authoring, IFC, DXF, sheet renderer and workflows; no UI or runtime changes, no third-party code added.
- FR-004: Use reviewed original notes and public reference pages; actual Book-to-Skill local extraction. Do not import copyrighted books or use external book-MCP providers.
- FR-005: Validate reference calculations, scanner/schema/gating, application scenarios and existing regression suite. Record unavailable gates precisely.
- FR-006: Commit to a separate branch based on latest milestone 009; no main merge.

## Edge cases / tests

Clockwise and major arcs; zero or unsafe bulge; last-to-first polyline bulge; mirrored OCS; large absolute coordinates; near-collinear or overlapping segments; explicit source units; uncalibrated PDF; paper-scale/print settings; chord error and resource limits.

## Success criteria

- SC-001: One focused skill with three chapters and linked supporting files.
- SC-002: Reference calculations pass deterministic independent expected-value tests; upstream scanner and format validation pass.
- SC-003: Assess skill on realistic agent scenario, report baseline/after results without claiming statistical proof.
- SC-004: Current application tests unchanged; existing runtime paths byte-identical except package test registration (if added).
- SC-005: Pinned source and branch/commit are independently verifiable.

## Deferred

Native curve authoring/parsing; robust boolean/intersection kernel; constrained wall/door geometries; true BIM derived elevations/sections; physical printer and real Archicad/Revit desktop test. The milestone is a tested reference skill, not an implementation of those capabilities.
