# Precision drawing decision table

| Situation | Do | Refuse or report |
|---|---|---|
| DXF unit missing | explicit override or provisional preview | verified scale claim |
| CAD source has unsupported OCS/plane | transform and test or mark unsupported | flatten/ignore orientation |
| Bulge on closed polyline's last vertex | apply to last-to-first edge | discard closing curve |
| Coincident endpoints with curved intent | reject ambiguous arc or explicit circle | arbitrary radius/sweep |
| Circle or major arc | native parameters and full extents | bounds from endpoints alone |
| Chord budget exceeded | report bounded preview unavailable | weaken tolerance silently |
| Collinear overlap | return explicit interval/classification | arbitrary intersection point |
| Model edited around opening | validate host/interval and one-step undo | orphan or silently move |
| Unknown underlay scale | calibrate, otherwise NTS | fixed-scale sheet |
| 5 m line at 1:100 | 50 mm on sheet; verify vector output | pixel-derived scale |
| CAD linework | preserve reference; reviewed conversion | every entity is a wall |
| IFC or native desktop exchange | independent engine then desktop acceptance | native/round-trip claim from viewer |

Quick calculations: theta=4 atan(b); r=c(1+b²)/(4|b|); sagitta=r(1-cos(alpha/2)); paper mm=metres×1000/N. See chapters for assumptions and edge cases.
