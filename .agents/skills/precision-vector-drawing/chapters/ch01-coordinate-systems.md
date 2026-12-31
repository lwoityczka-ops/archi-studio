# Chapter 1: Coordinate systems and source provenance

## Core idea

Choose units and a clear frame at the input boundary, not at every view. Local metre coordinates are not themselves proof of survey positioning or verified scale.

## Reference architecture

Keep three independently labelled states:
- Immutable per-source evidence (do not replace several records with one last-import metadata flag): file/source hash, format/revision, entity type + handle, layer, units (declared, override, unknown), source frame/extrusion, and source geometry.
- Normalized editable CAD geometry: local metre coordinates and the reversible source transform; stable IDs; explicit unsupported features, tolerance and provenance.
- Derived representations: page/view transform, screen position, sampled paths or triangulated 3D meshes. These may be disposed/recomputed without losing the source.

| Boundary | Requirement |
|---|---|
| DXF input | Verify unit code or explicit override; distinguish an unsupported unit code from genuinely unitless data. Validate entity coordinate convention: an OCS is not always WCS. |
| Revit | Check actual supported API/version; apply explicit documented unit and transforms before exchange. |
| IFC | Resolve representation context, units, nested placements and source georeferencing; no assumed frame alignment. |
| Screen/canvas | Project + invert Y only in view transform, not source geometry; inverse-transform picks. |
| PDF/image underlay | Keep calibration pairs and status separate from native vector geometry. |

### Transform decisions

For a validated planar source, translate by a declared origin and multiply once by its unit factor. Preserve both origin and factor to reconstruct the source. Use the basis transform for rotation/reflection; a reflected 2D frame reverses signed orientation. For DXF negative-Z or tilted OCS, implement and test the arbitrary-axis transform or report it unsupported. Do not project a tilted curve as if it were an unchanged circle. For the strict z-aligned OCS normal (0,0,-1), the standard basis is X=(-1,0,0), Y=(0,1,0), Z=(0,0,-1). In XY, (x,y) maps to (-x,y), reversing signed sweep. A negative-bulge semicircle with local points (0,0), (2,2), (4,0) maps to (0,0), (-2,2), (-4,0). The example helper supports only exact ±Z normals; other planes need separate tested transforms.

Original calculation: 1,000,000,004 mm minus a local-origin coordinate of 1,000,000,000 mm gives 4 mm, then 0.004 m. Subtraction near an origin limits downstream cancellation but cannot recover digits already lost at input. Reject non-finite values and enforce documented extent/complexity limits.

## Acceptance cases

- mm, m, ft and unknown/unsupported units; no fixed-scale result for unconfirmed data.
- Far-origin 4 mm spans, reversible source-origin mapping, rotated and reflected planes.
- Valid source ID + layer + source type survives supported round-trip; losses reported.
- Re-import with a new override creates a reviewed preview, not an untracked scale mutation; mixed-source fixed-scale output requires every included metric source to be confirmed.
- Preserve prior source/project and undo state if any validation fails.

See chapter 2 for numeric robustness and chapter 3 for page-scale evidence.
