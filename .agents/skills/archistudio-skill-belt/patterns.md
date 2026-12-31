# Cross-lane engineering patterns

## Traceable authoring → derived views
**When:** edit, render, export or compare.
**How:** snapshot source identity, units, frame and geometry; generated views are independently reproducible, immutable evidence or explicitly live.
**Trade-off:** extra metadata and migration work, but prevents false correspondence and scale.

## Quality ladder instead of one global render mode
**When:** user wants world-class visual quality across devices.
**How:** retain interactive baseline, measure higher preview, use controlled client still, then separately approved offline photorealism. Compare same geometry and camera, record resource budgets.
**Trade-off:** professional still/video may require offline time and reviewed assets; no promise of identical physics.

## Proposal → review → one transaction
**When:** layout, parking, system routing, BIM conversion or research candidate.
**How:** pure preview + explicit user apply, label assumptions, validate affected relationships, rollback/undo and unchanged prior data on failure.
**Trade-off:** prevents silent destructive change at the cost of review.

## Independent oracle
**When:** exchange, geometry, drawing scale, solar or media.
**How:** choose a known synthetic fixture with independently expected physical values; use separate reader/parser/reference, actual browser view and physical check when relevant.
**Trade-off:** requires additional independent tools or manual review; clearly mark unrun gates.

## Evidence vs claim gate
**When:** feature marketed as realistic, safe, accurate or compatible.
**How:** state input, measured observations, coverage, missing/unverified, actual artefact and remaining professional review; no extrapolation from cosmetic improvements.
**Trade-off:** conservative claims enhance credibility.

## Bounded, privacy-first input and dependencies
**When:** file, GIS, AI, external skill, audio, new package.
**How:** size/type/version/budget, cancellation/fallback, minimal source data, rights and consent; no automatic external upload or install. Inspect license, maintenance, transitive security/size, resource and payment costs.
**Trade-off:** slower adoption, reduced exposure.

## Coordinated release
**When:** any module changes.
**How:** route to matching lanes, load specialist references, track Spec Kit, test baseline and target, run full suite, review changed runtime, record exact limits, commit isolated branch.
**Trade-off:** more validation than quick visual tweaks; protects the integrated studio.
