---
name: archistudio-skill-belt
description: Use when making any change to ArchiStudio, including CAD, BIM/IFC, architectural render lighting and materials, site and solar studies, planning, building services, parking, revisions, clash and BCF, documentation, video, research, QA, privacy, accessibility or performance.
---

# ArchiStudio comprehensive skill belt

**Core principle:** one traceable model, many verified derived views. Preserve units, source geometry, semantic identity, owner intent and existing functionality; distinguish working capability, preview, explicit assumptions and future work.

This is the project-wide routing skill for all existing application capabilities. It does not install an external tool or claim to implement the proposed upgrades. Use the existing specialist skills underneath it.

## Use at every project change

1. Confirm requested deliverable, current branch, source/model status, constraints (offline-first by default) and measurable done criteria. Follow Spec Kit specify → plan → tasks → implement.
2. Run the local routing command from project root. Read the matching chapters and any linked existing skills; production assurance is always included. If a capability is absent, do not invent a route; add an audited catalog entry and acceptance criteria first.
   - `npm run skill:belt -- --list`
   - `npm run skill:belt -- --topic "photorealistic rendering"`
   - `npm run skill:belt -- --module js/ifc-clash-geometry.js`
   - `npm run skill:belt -- --control ifcLighting`
   - Multiple topics/modules/controls may be provided; union their lanes. No network, AI call, installation, model mutation or client data is involved.
3. Write an acceptance contract before changes: feature and scope, provenance/units, data and state changes, independent oracle, performance/security bounds, failure/undo, privacy, exclusions and claim wording.
4. Preserve source models, existing skills and existing project outputs. Test on synthetic copies. Never turn image enhancement, approximate terrain, geometry/surface screening, published quantities, schematic services, parking scores or generated prompts into a more authoritative claim.
5. Verify actual results, targeted browser/independent formats where relevant, plus `npm test`. Record unrun gates; only tested capabilities may be described as working. No paid or newly installed third-party package without a review and appropriate approval.
6. Update the [machine-readable routing manifest](routes.json) when adding or renaming a JS module or statically named button/select; the regression gate requires complete catalog coverage. See `docs/archistudio-skill-belt/feature-map.md` for the feature audit. Do not duplicate prior specialised rules; route to them. Use [sources](sources.md) for source/rights boundaries, [glossary](glossary.md), [patterns](patterns.md) and [decision table](cheatsheet.md).

## Engineering lanes

| # | Read on demand | Route ID |
|---|---|---|
| 01 | [Precision drawing and model authoring](chapters/ch01-cad-authoring.md) | cad-authoring |
| 02 | [Sketch, spoken brief and intelligent concept planning](chapters/ch02-concept-planning.md) | concept-planning |
| 03 | [Architectural rendering, PBR, 3D views and walkthroughs](chapters/ch03-rendering.md) | rendering |
| 04 | [Site, terrain, geospatial and solar studies](chapters/ch04-site-solar.md) | site-solar |
| 05 | [Schematic electrical, drainage and building systems](chapters/ch05-building-services.md) | building-services |
| 06 | [Parking, access and vehicle circulation](chapters/ch06-parking.md) | parking |
| 07 | [OpenBIM, IFC geometry and desktop interoperability](chapters/ch07-bim-exchange.md) | bim-exchange |
| 08 | [BIM semantics, quantities, schedules and information quality](chapters/ch08-bim-intelligence.md) | bim-intelligence |
| 09 | [Drawing and BIM revision evidence](chapters/ch09-revision-review.md) | revision-review |
| 10 | [BIM coordination, clash and BCF issue management](chapters/ch10-coordination.md) | coordination |
| 11 | [Technical plans, presentation sheets and reliable exports](chapters/ch11-documentation.md) | documentation |
| 12 | [Architectural AI visual enhancement and video production](chapters/ch12-media-ai.md) | media-ai |
| 13 | [Research, iterative optimisation and evidence-led AI workflow](chapters/ch13-research.md) | research |
| 14 | [Product engineering, accessibility, privacy and release assurance](chapters/ch14-production.md) | production |

## Common mistakes

- A visual polish request changes model geometry, source dimensions or the camera and hides the difference. Lock baseline source, frame and intended views.
- A daylight mood, approximate DEM, schematic service or parking layout is presented as engineering proof. Record input provenance, uncertainty and professional review gates.
- Raster comparison or AABB/BVH screening is called exact semantic change or solid penetration. Report tested observations and incomplete coverage.
- A video prompt is presented as a rendered video; a raster view is presented as measured. Check the actual artefact, its claims and rights.
- An attractive third-party skill requires an unsafe install or external model access. Review read-only references first; no unattended installation or upload.
- Only one feature is tested when cross-lane changes affect the rest. Run lane acceptance and original plus belt regression tests.

The source register is a discovery and conversion audit. Original research only; no protected commercial books downloaded or embedded.
