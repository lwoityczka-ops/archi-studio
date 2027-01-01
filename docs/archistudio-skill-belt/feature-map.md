# Existing feature coverage map

The following matrix covers every statically named button and select in the verified `index.html` (246 buttons + 86 selects). The 84 JavaScript-module coverage independently covers dynamic controls, state and non-UI paths at the module level. This is a routing inventory, not evidence that each control has a passing browser test. Input fields, canvas gestures and generated buttons are covered by their owning feature lane, not counted as static buttons/selects.

| Feature group | Responsible lanes | Named buttons/selects |
|---|---|---:|
| 2D/3D navigation, project save/load, editing dialogs | production, cad-authoring, rendering | 6 |
| Plan import, PDF resolution, DXF units and calibration | cad-authoring | 7 |
| Grid, fit, undo, elevation and native reference visibility/removal | cad-authoring | 7 |
| Sketch-based plan generation | concept-planning | 4 |
| Speech/typed brief, layout preview and suggested spaces | concept-planning | 5 |
| Site geocoding, elevation-grid size/interval, flat site and reset | site-solar | 6 |
| Season and geographical daylight | site-solar, rendering | 1 |
| Orbit/walk, material and mood presets, Studio look/exposure/setup, quality and screenshot ratio | rendering | 12 |
| Electrical and drainage assistants, clear and schedules | building-services | 4 |
| Parking modules, angles, flow and sides | parking | 5 |
| Regional settings and jurisdictional guidance | production, building-services, site-solar | 1 |
| DXF plan/reference export and reference inventory | cad-authoring, documentation | 3 |
| Classic model and separate textured architectural shell GLB | rendering, documentation | 2 |
| IFC export and lineage reset | bim-exchange | 2 |
| IFC inventory and JSON report | bim-exchange, bim-intelligence | 3 |
| True IFC mesh preview, cancellation, fit, class/storey/element and visibility | bim-exchange, rendering, bim-intelligence | 10 |
| IFC clipping axes/sides, view presets and styles, snapshot/reset | rendering, bim-exchange | 6 |
| IFC mood lighting, finishes and reversible studio resets | rendering | 4 |
| Published IFC quantities, class/storey schedules | bim-intelligence | 1 |
| Presentation sheets, layouts, paper orientation, plan scale, IFC image and schedule capture | documentation | 12 |
| IFC revision compare/report, filter, navigation and real mesh view | revision-review | 11 |
| Source-specific revision issue records and BCF/JSON/CSV | coordination, revision-review | 10 |
| IFC surface clash/clearance screen and report | coordination | 14 |
| Clash issue capture, backup and BCF/CSV/PDF | coordination, documentation | 9 |
| Geometry-aware AI render prompt | media-ai | 2 |
| Video brief, audience and cinematic choices, planned captions and timelines | media-ai | 13 |
| Raster comparison, register, overlay/crop/DXF/PDF/CSV | revision-review, documentation | 11 |
| Project evidence audit | research | 2 |
| Seeded evolution ledger, preview and apply | research, parking | 5 |
| Project research notes, local handoffs and evidence exports | research | 9 |
| Award-winning precedent intelligence, client brief, scope takeoff and reviewed updates | research, concept-planning, bim-intelligence | 15 |
| Room programme, adjacency, and explicit dimensional handoff | concept-planning, research, bim-intelligence | 21 |
| BIM space source review, programme reconciliation and evidence export | bim-exchange, bim-intelligence, concept-planning | 13 |
| Source-bound room data sheets, specialist review and exports | concept-planning, building-services, bim-intelligence, documentation, research | 18 |
| Detached professional visualization scene studio | rendering, documentation | 5 |
| Source-bound cinematic walkthrough clips and GLB export | rendering, media-ai, documentation | 5 |
| Model-derived elevation and cut-only technical drawing capture | cad-authoring, documentation | 4 |
| Integrated project QA and exact local export receipts | all 14 lanes | 6 |
| Authored semantic BIM spaces, review and IFC/CSV/SVG evidence | bim-exchange, bim-intelligence, documentation, production | 8 |
| Source-bound space and drawing coordination, revision and requirement exceptions | cad-authoring, concept-planning, bim-exchange, bim-intelligence, documentation, production | 19 |
| Multidisciplinary issue register and evidence-bound administrative review | concept-planning, building-services, bim-intelligence, revision-review, coordination, documentation, research, production | 14 |
| Drawing, specification and specialist document revision coordination | cad-authoring, concept-planning, building-services, bim-intelligence, revision-review, coordination, documentation, research, production | 17 |

Total: **42 feature groups, 332 named controls, 14 engineering lanes**.

Use `npm run skill:belt -- --control ifcLighting` to find the render lane plus shared production assurance.

### Rendering-first priority (018)
See [restored rendering roadmap](../rendering-priority-roadmap.md). Separate textured architectural-shell GLB, original metric PBR maps, local independent Blender/Cycles synthetic proof; classic export retained. Desktop hardware/browser acceptance remains outstanding; no client-quality or BIM exchange claim.
