# Chapter 3: Drawing documentation and exchange

## Core idea

A drawing is a reproducible model-derived view, plus graphic rules, dimensions and physical paper-space placement. A native BIM authoring model is a separate deliverable.

| Requirement | Implementation/verification |
|---|---|
| Physical scale | paper mm = model metres × 1000/N; PDF points = paper mm × 72/25.4 |
| Vector output | preserve supported path types and geometry; raster images and rendered 3D are labelled NTS |
| Annotation | store stable model references and dimension intent; recompute on edits; flag orphaned references |
| View definition | record projection, cut plane, view depth, orientation, source version, visible classes, filters and scale |
| Drawing style | paper-space line weights; distinct cut, projected, beyond/hidden and annotations. Use verified project drafting conventions. |
| Sheet size | verify page media/trim size, printable region and vector marks; reject oversize fixed-scale output |

### Original scale calculation

A 5 m reference line at 1:100 must measure 50 mm (141.732283 PDF points). At 1:50 it must measure 100 mm. Test the vector coordinates and PDF MediaBox with an independent parser, then print Actual size/100% and verify a ruler/scale bar. Merely reading a title-block label proves nothing. If printer margins clip geometry, choose a larger sheet or valid smaller scale, not hidden rescaling.

### Model-to-view contract

Separate the authoritative model from its projections and explicit view styles. Recompute from stable model references after updates; dimensions are not arbitrary pixel lines. An assumed unit or uncalibrated underlay remains provisional. Preserve the existing ArchiStudio milestone 007 gate: fixed-scale plan export rejects provisional sources; Fit is always NTS. For a future mixed-source sheet, exclude uncalibrated evidence only when it is explicitly removed from the selected view; otherwise block fixed scale and explain which source is provisional. North is displayed only when confirmed. Do not label a perspective or captured image as measured. Never fabricate section details, compliance or structural information.

### Exchange decision

- DXF: supported vector primitives and confirmed units; independently read back extent, native entity count/type, layer, source transform and dimensions.
- PDF: actual vector path and physical sheet checks are distinct from image fidelity.
- IFC: confirm units, placements, semantic classes, opening-host links, properties and omissions. Use the OpenBIM skill and an independent geometry/schema engine.
- Archicad/Revit: perform a documented controlled desktop round-trip before claiming interoperability. Do not conflate read-only IFC triangulation with native editable BIM, and do not turn all CAD linework into walls automatically.

Test hand-crafted synthetic samples only in the public repository; no client addresses/models or proprietary book diagrams. Architect/engineer review remains necessary for construction, local regulations and issuing drawings.
