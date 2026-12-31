# Patterns

## Source → normalized model → derived view
**When:** importing, saving, converting units, exporting.
**How:** retain authoritative source ID/geometry/units/frame, normalize once, regenerate derived display/path on demand.
**Trade-off:** storage and migration cost, but prevents cumulative scaling and supports round-trip evidence.

## Analytic record + tolerance-bounded rendering
**When:** arc/circle/polycurve representation.
**How:** keep source parameters and use zoom-dependent chord sampling with a physical deviation budget when applicable; fail at complexity limit.
**Trade-off:** exporters need native curve support. Do not silently report approximation as exact.

## Separate topology from snapping
**When:** intersection, split, duplicate, offset or merge.
**How:** robust predicate for classification; physical snap tolerance for user intent; explicit result type; validate relationships and commit transactionally.
**Trade-off:** ambiguous results require confirmation rather than a guessed join.

## Paper-space pipeline
**When:** vector PDF, dimensions, plans or details.
**How:** project model to view, choose independent line weight and annotation style, place at paper mm scale, check physical bounds, record source and inspect actual vector output.
**Trade-off:** large drawings may require another sheet/scale. Fit is NTS, not a scaled print.

## Claim only the supported capability
**When:** CAD-to-BIM, IFC preview or desktop exchange.
**How:** distinguish source reference, editable primitive, semantic model, viewed mesh and printed document; validate each independently, report omissions.
**Trade-off:** narrower claims, stronger trust.
