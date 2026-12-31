# 012 — Native vector reference foundation

**Branch:** 012-native-vector-reference | **Date:** 2026-12-31

## User outcome
Import plan reference geometry with faithful circular curves and a known metric scale, trace and measure it without creating fake walls, preserve the reference in project files, and export supported analytic geometry separately in original source units/frame. Preserve the existing explicit legacy wall import and all model/BIM/rendering functions.

## Acceptance requirements
- Confirm source units via supported INSUNITS or explicit override; no assumption in native mode.
- Support zero-elevation planar LINE, CIRCLE, ARC and LWPOLYLINE (including signed bulges and closed last edge; +Z and -Z planar OCS). Legacy POLYLINE, unsupported planes, elevated/width-bearing/thick entities, blocks, non-model-space entities, text, malformed geometry and omitted items counted explicitly; no automatic expansion or silent flattening.
- Bound input size, entities, total edges, numeric domain and source names. Retain source identifier (SHA-256 from uploaded bytes), handle/ordinal, layer, unit, WCS origin and supported geometry. Use independent source frame (no automatic alignment to existing walls).
- Native analytic plan overlay; preserve WCS handedness using y-up to screen y-down. Endpoint snaps and circle quadrants; fit, visibility, single-step undo on replacement/removal, save/load including old projects; invalid reference load must not replace working state.
- Export reference only in source coordinates/confirmed units using native LINE, ARC, CIRCLE and LWPOLYLINE group codes, retaining signed bulges, closure and layer names. Explicitly not whole-file reconstruction or BIM/technical sheet/3D export.
- Synthetic analytic oracles, independently inspect exported groups, reject malformed/unsafe/budget overflow, round-trip, test UI workflow in headless browser if available, run full existing regression suite, keep skill belt routing current.

## Non-goals
Semantic conversion, native CAD authoring, arbitrary-axis OCS/3D or elevated entities, legacy polyline native support, construction sheets, automatic registration, new rendering/PBR engine or desktop certification. No new install or paid service.
