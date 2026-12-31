# Chapter 2: Native curves and robust topology

## Core idea

Analytic curves and exact topology remain authoritative; visual samples are derived with an explicit error budget.

| Primitive | Minimal model | Cases needing a policy |
|---|---|---|
| Line segment | stable ID, two finite endpoints | zero-length, overlaps, intersections |
| Circular arc | centre, radius > 0, start angle, signed sweep, plane | clockwise/CCW, wrap, major arcs, invalid/ambiguous sweep |
| Circle | centre, radius, plane | distinguish from zero-sweep arc |
| Polycurve | ordered connected pieces, closure, source identity | last outgoing edge, disconnected/duplicate vertices |
| Bézier/spline/ellipse | explicit supported parameters or unsupported | no silent conversion to circular arcs or polylines |

### DXF bulge

Given distinct planar endpoints A and B, chord length c, unit left normal n and finite nonzero bulge b:
- sweep theta = 4 atan(b)
- radius = c(1+b²)/(4|b|)
- centre = (A+B)/2 + n c(1-b²)/(4b)

Zero b is a straight edge. A positive/negative b is a signed sweep in the source plane; the closing edge of a closed polyline uses the last vertex's outgoing bulge. A closed two-vertex polyline can contain two distinct arcs; do not discard the second based solely on vertex count. For native DXF ARC, interpret the start/end as its directed CCW OCS arc; model-space signed direction depends on transforms. For b=-1 and endpoints (0,0) and (4,0), centre=(2,0), radius=2, sweep=-pi, midpoint=(2,2). Verify both endpoints and cardinal extrema within the sweep, not only endpoint bounds. Handle near-zero, extreme bulges and full circles explicitly; the bundled example deliberately rejects ill-conditioned inputs rather than flattening.

### Tessellation

For radius r and chord angle alpha, sagitta e=r(1-cos(alpha/2)). Choose chord count at least ceil(abs(sweep)/maxAngle) with maxAngle=4 asin(sqrt(e/(2r))) for 0<e<r (cap at pi when e>=r). Test the actual bound; reject if required count exceeds a declared limit. Do not reuse a screen-space tessellation for exact model export or precision measurement.

### Geometry predicates and edits

- Use an adaptive/exact orientation predicate or reviewed robust library for sign-critical topology. A physical snap threshold is not a robust predicate.
- Distinguish proper crossings, endpoint touches, collinear overlaps (return interval), and separation.
- Use tolerance in metres for physical snapping; screen-pixel pick radius becomes a model tolerance only through the inverse current view transform. Record exact thresholds and tie-break deterministically.
- For offset/trim, handle multiple solutions, empty results, inner collapse, self-intersections and reversed direction. Validate polygon winding, closure, holes, non-simple rings and duplicate/zero-length edges before area or extrusion.
- Preview changes, commit one transaction with undo and validate any changed host/opening intervals; do not silently repair source geometry.

### Test oracles

Test b=0, ±1, |b|>1, tiny/extreme b, wrap around 0 degrees, closing bulge, mirrored OCS, vertex limits. Compare analytic points, extrema and lengths against independent fixtures; apply translation/rotation/reversal invariance where relevant. Test near parallel, collinear overlap, touch and separated cases immediately on both sides of documented snap thresholds. A chord-error bound is not proof of shape/topology equivalence. Original topology fixtures for the future kernel: crossing (0,0)→(2,2) against (0,2)→(2,0) gives (1,1); (0,0)→(3,0) and (1,0)→(4,0) overlap on [1,3] along X; (0,0)→(1,0) and (1,0)→(1,1) touch; (0,0)→(1,0) and (2,0)→(3,0) are disjoint. Include these before near-degenerate/property tests; the reference module does not pretend to implement robust topology.

The runnable examples implement bounded local-coordinate reference calculations only. They are not a production DXF parser, topology engine or curved-wall model.
