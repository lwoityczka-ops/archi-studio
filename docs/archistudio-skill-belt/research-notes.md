# ArchiStudio comprehensive skill belt — original research and project audit

This note corpus covers all source modules on the verified latest clash-coordination baseline plus the previously committed precision skill. It is original engineering analysis, based on public reference discovery and local code inspection. No protected book text or third-party scripts included.

## 01 Precision drawing and model authoring (cad-authoring)

Current capability: Metre-based straight-wall editing, hosted doors/windows, grid and endpoint snaps, measurement, undo/save, calibrated raster PDF/image underlays, ASCII DXF as straight segments, vertical elevation references.
Boundary: No true native arc editor, parametric curved walls, DWG/PLN/RVT parser, automatically semantic vector PDF import or construction-grade section.
Engineering decision: Read precision-vector-drawing first. Use immutable source IDs/units/frame, normalized native CAD primitives and separate view samples; preserve loss counts. Never label a raster underlay calibrated without measured reference. Do not invent BIM types, levels or opening hosts. Version saved-project changes and preview edits; keep one-step undo. Verify orientation, dimensions and source transforms before generating 3D or sheets.

Acceptance criteria:
- Synthetic mm/metre/unitless and mirrored/bulged DXF; preserve source and block false fixed scales.
- Known wall/opening dimensions and rollback after invalid edit; save/reload and old-project migration.
- Round-trip independently read native geometry and layers where supported; report unsupported entities.

Future improvement: Native line/arc/circle/polycurve reference layer; robust intersections; associative dimensions and editable parametric objects.

## 02 Sketch, spoken brief and intelligent concept planning (concept-planning)

Current capability: Text/voice parser, specified room dimensions, corridor-based layout, missing-space suggestions, user-approved additions and undo; room labels and model editable.
Boundary: Speech may use browser online service; code-compliant spatial planning, automatic optimal layouts, and handwriting recognition are not established.
Engineering decision: Keep original brief, parsed facts and assumptions distinct. Explicit dimensions override defaults; show ambiguity rather than guessing. Preview generation and accepted suggestions, preserve existing project until approval, validate geometry, room/door connectivity and undo. Request microphone only from explicit action; typed offline fallback and no audio persistence. Label every generated layout a concept; accessibility, occupancy, fire and municipality decisions need professional checks.

Acceptance criteria:
- Explicit dimension, decimal comma, number word and unsupported ambiguity fixtures.
- No destructive apply before confirmation; one-step undo and unchanged model on invalid input.
- Microphone denied/offline typed fallback; no saved audio; inspect room connectivity and labelled assumptions.

Future improvement: Adjacency graphs, constrained layout alternatives, accessible circulation analysis with qualified review.

## 03 Architectural rendering, PBR, 3D views and walkthroughs (rendering)

Current capability: Vendored Three.js r160 WebGL concept scene, orbit/walk/ViewCube, day/sunset/overcast/studio/night (ACESFilmic), orbit/walk/ViewCube, draft/high and clean view, bounded PNG/GLB; IFC clipping, storey separation, perspective/orthographic, original/clay plus day/overcast/evening/interior, exposure ±1.5, selected finish plaster/concrete/terracotta/timber/steel/glass, generated local reflection field and optional opaque shadows.
Boundary: Browser is raster real-time preview, not path traced, calibrated daylight, automatic furniture, native material authoring, or technical section drawings.
Engineering decision: Record engine revision, device and before/after camera; keep metric model, storey and component identity and source material/opacity unchanged. Distinguish true solar geometry from stylized light, source materials from reversible preview finishes. Use color-space-aware PBR, controlled exposure, world/material appearance, budgets and original/licensed assets. Compare identical camera/resolution, measure p50/p95 frame time and resource use, validate clean view, clipping retained side, selection, undo/reset and disposal. Quality ladder: baseline interactive draft (stable picking, low-end fallback); high preview (bounded shadows, tested environment and same camera); client still (purpose-built camera and controlled capture size, approved textures and assets, no geometry invention); offline photorealism (validated GLB + separately approved local Blender/Cycles, sampling/denoising, linear/color-managed output). These are proposed release grades, not current rendering capabilities or performance claims. Local GLB plus approved Blender/Cycles is an optional higher-fidelity workflow, not installed or promised. Preserve the current distinct IFC shadow limits (1500 parts, 350000 triangles, model diagonal 200 m and map size <=1024) unless new measured budgets justify a change; shadows pause when clipping or storeys are separated. Source renderer supports a generated 128×64 reflection field, not an HDRI asset.

Acceptance criteria:
- Same-camera baseline vs proposed frame, visually inspect exposure, glass, shadows, orientation and asset provenance.
- Record GPU/render budgets, frame p50/p95, draw calls, memory proxy and capture size; draft fallback, repeated resource cleanup.
- Framebuffer/picking check for clipping, explode and source identity; verify reset and 3D/sheet export unchanged.

Future improvement: Texture/material library and physically plausible IBL; measure low-end GPU, add approved local high-fidelity render workflow and cinematic camera paths.

## 04 Site, terrain, geospatial and solar studies (site-solar)

Current capability: ZA-biased Nominatim geocoding, Mapzen Terrarium elevation-grid terrain/contours, manual north, flat-site fallback, location/day/solar-time sun path, imported vertical elevation references.
Boundary: Terrain is approximate external elevation (including possible missing samples/interpolation), not a land survey, verified property boundary, flood/grade study or energy/daylight simulation. Solar-time slider is not civil clock; current solar position uses approximate declination, not the full NREL Solar Position Algorithm.
Engineering decision: Keep geocoder/elevation provider, attribution, fetch date, lat/lon order, datum/units and local frame recorded; request address only on action; keep exact location out of public/sent exports by default. Verify true north against user confirmation, solar azimuth convention, hemisphere/date, solar vs civil time. Respect provider policy and rate/cache/attribution; stale/failure fallback explicit. Do not turn DEM samples into authoritative contours or drainage certification. Distinguish shadow visualization from lux/energy calculation; separate specialist simulation with validated inputs.

Acceptance criteria:
- Test north rotation, known Southern/Northern dates and high-latitude edge cases against independent solar reference.
- Validate tile decode/metres, lat/lon and axis convention, source attribution, provider fail/cancel and offline flat-site.
- Check project save/reload, no exact location in default research/media exports; do not imply survey accuracy; verify missing tile/sample coverage.

Future improvement: Verified coordinate reference system transformations, survey import, documented accuracy and independent daylight/Radiance feasibility spike.

## 05 Schematic electrical, drainage and building systems (building-services)

Current capability: Rule-based schematic lighting, socket/switch/DB locations, wet-room points, schematic sewer trunk/laterals, gullies and manholes, labels, visibility, schedule and DXF layers.
Boundary: No certified electrical installation, circuit sizing, hydraulic model, pipe capacity, engineered fall, underground utility survey or automatic code compliance.
Engineering decision: Preserve system class, point/route source, model unit, elevation and assumptions; keep indicative placement separate from engineering. Distinguish proposed versus verified, fail invalid topology and route not connected, never use inferred terrain as final invert or gradient. Region-specific guidance needs current authorised normative texts, jurisdiction, version and qualified sign-off; no SANS reproduction or fabricated standards. Model visualization and quantity screening only.

Acceptance criteria:
- Known synthetic room/door/wet-room case, missing rooms and invalid host/route; no orphan symbols. Do not blindly trust current regional heuristic defaults or standards labels.
- Verify visibility independent of model, 3D and DXF labels/counts, schedule unit and assumption consistency.
- Explicit review checkpoint for electrical/drainage specialist and region-specific compliance; no unverified construction issue.

Future improvement: System graph connectivity, vertical risers and clearance screening; engineer-reviewed electrical/hydraulic design adapters only under new specification.

## 06 Parking, access and vehicle circulation (parking)

Current capability: Rule-based 45/60/90 degree parking modules, one/two-way aisle markings, access/accessible-bay concepts, side and target-count, stats, presentation exports.
Boundary: No site-boundary, actual swept-path, road authority, level/gradient, fire lane, pedestrian risk or legal accessibility validation; score is not proof of optimum.
Engineering decision: Generate alternatives deterministically with declared assumptions; check polygon geometry, aisles and directional paths without calling them safe. Keep target count, efficiency and circulation as separate measures. Reject geometry collisions in implemented scope and report untested real-world access conditions. Require known cadastral boundary, entrances and professional vehicle/access review before claims; municipality and project context determine governing requirements.

Acceptance criteria:
- Check bay counts, marking geometry, aisle directions, access assumptions, saved state and one-step undo.
- Seeded alternatives reproduce scores, do not mutate project until explicit apply; score ties deterministic.
- Expose unknown site/fire/pedestrian/accessible route constraints; do not claim swept-path or regulatory proof.

Future improvement: Verified boundaries, pedestrian path graph, measured turning-envelope simulation and actual access/gradient constraints.

## 07 OpenBIM, IFC geometry and desktop interoperability (bim-exchange)

Current capability: Metric IFC4 concept wall/opening export with stable local lineage, bounded STEP inventory and real web-ifc WASM triangulated read-only preview, source storeys/classes/identity.
Boundary: No native .RVT/.PLN/.DWG authoring adapter or full editable IFC mapping; triangulated preview not a complete BRep, schema certification or desktop round-trip.
Engineering decision: Use existing OpenBIM skill. Pin engine/schema, source hash and IFC lineage, preserve placement chain and units; STEP identifiers are source-local, GlobalIds only usable when unique and related. Validate geometry independently with a separate IFC engine, hosted openings, storey, units, camera/frame and source-data omissions. Record desktop app/build/translator and real round-trip before claiming compatibility. Never send client files externally or auto-edit a production model.

Acceptance criteria:
- Independent source/target counts, placements and known dimensions in mm/m and rotated hosted opening fixtures.
- Reject malformed/over-budget IFC, handle cancellation, unknown schema/missing geometry, duplicate identity, source project unchanged.
- Controlled desktop Archicad/Revit acceptance recorded separately; native format/support claims reflect actual scope.

Future improvement: Versioned semantic mapping spike, independent desktop round-trip and IDS requirements validation; no automatic runtime installation.

## 08 BIM semantics, quantities, schedules and information quality (bim-intelligence)

Current capability: Source occurrence/type property sets, classification/material associations and simple published quantity units, visible class/storey counts and formula-safe CSV / sheet summaries.
Boundary: Published values and observed meshes != measured quantities or bill of quantities. Unknown or ambiguous properties never fabricated; preview filters are not physical cuts of quantities.
Engineering decision: Keep raw value, unit, source property/quantity ID, occurrence vs type provenance, coverage and display filter separate. Avoid mixing gross/net, duplicate quantity sets and type sums. Report no quantity rather than using mesh proxy as published; distinguish derived estimates and visible counts. For future IDS, define requirements and schema/version; checking data requirements is separate from geometry and compliance.

Acceptance criteria:
- Known source-set, occurrence/type and SI/conversion cases; ambiguous unit/group/coverage tests.
- Visibility/storey filters and duplicate IDs; no clipping-dependent quantity renormalization.
- Check CSV formula-injection protection, PDF source/scope/coverage and independent semantic extraction.

Future improvement: Independent IDS checking, audited derived quantities, schedule comparison and controlled export to professional quantity workflows.

## 09 Drawing and BIM revision evidence (revision-review)

Current capability: Pixel-based PDF/JPG/PNG old/new overlay with manual alignment and change boxes, marker DXF/PNG/PDF/CSV; IFC revision screening by unique related GlobalIds, source fingerprints, bounds/area and supported semantic indicators.
Boundary: Pixel differences are not semantic changes. Bounds/area and status colors are not exact shape equivalence or confirmed construction changes; absent identity and unknown frames must stay unresolved.
Engineering decision: Archive both source fingerprints/page choice/units/alignment, filters, threshold and review state. Disable stale export after change. Label manual alignment and scale in markers; DXF unitless when not confirmed. Match unique related GUIDs only within confirmed lineage; do not compare positions before shared frame confirmation. Preserve immutable source geometry and independent preview framing; reviewer confirms classifications.

Acceptance criteria:
- Known added/removed/modified raster fixture plus alignment/noise and unconfirmed scale; count cap and stale-export checks.
- IFC unique/duplicate/unrelated identity, changed geometry and placement, mismatched frame, incomplete coverage.
- Independently inspect images/PDF/CSV/marker layers and real mesh pick pairing; preserve source files unchanged.

Future improvement: Independent vector revision matching and richer topology/semantic comparisons, no fuzzy identity auto-match.

## 10 BIM coordination, clash and BCF issue management (coordination)

Current capability: Side-by-side source mesh review, BCF 2.1 issues and viewpoints, native local IFC triangle-surface contact/proximity screening after BVH pruning, pair selection, source-fingerprint backup, detached inbound BCF metadata and explicit relink, PDF issue report.
Boundary: No solid penetration depth, proven containment, federated multi-model screening, automated intentional-join exclusion, lossless BCF round-trip or regulatory clearance certification. Incomplete run not clear.
Engineering decision: Use actual triangles and recorded class pair/distance, distinguish contact, measured separation, bounds containment unconfirmed and coverage incomplete; broad-phase overlap only candidate, never hard clash proof. Keep thresholds, source frame/hash, unique GUID selection and immutable screenshot/camera tied to issue. Preserve detached BCF topics until explicit relink of actual unique components. Validate ZIP/XML against pinned version, guard archives and export text safely; desktop issue exchange independent.

Acceptance criteria:
- Exact synthetic triangle separation/contact, containment false-positive case, budget truncation and unrepresented reference coverage.
- Issue pair source/hash and camera/selection, backup source rejection, detached import/relink, archive traversal and schema checks.
- Local actual framebuffer, PDF footprint/metric labels, source unchanged; independently verify BCF source target and no certification.

Future improvement: Independent solid-geometry/clearance methods, federation with proven shared frame, professional rules and desktop BCF round-trip.

## 11 Technical plans, presentation sheets and reliable exports (documentation)

Current capability: A1–A4 local multipage PDF, true-scale vector concept plan, raster 3D/IFC NTS snapshots, published schedule coverage/revision/title block, PNG/DXF/GLB and review reports.
Boundary: No real cut-derived construction elevations or sections, perfectly faithful native vector round-trip or unlimited capture; captured raster orthographic views remain NTS.
Engineering decision: Establish drawing purpose, revision, view source and scale status, exact paper dimensions, source geometry versus raster. At 1:100 a 5 m line is 50 mm; independently inspect vector paths, page size, clip and print Actual size. Reject oversize or provisional fixed-scale plan, never resize silently. Keep title blocks editable, counts and units traceable, raster NTS. Validate GLB with independent glTF validator and viewer; materials/units/geometry compare with source.

Acceptance criteria:
- Actual PDF MediaBox, physical length, hosted opening gaps, fixed-scale block and Fit NTS.
- Representative sheets rendered/read at full size for legibility, no clipping, source/revision caption and quantity coverage.
- Read DXF/GLB independently; export size/device caps and no hidden client location or unsupported claims.

Future improvement: Vector section/elevation derivation, associativity and sheet templates, checked independent GLB and real printer validation.

## 12 Architectural AI visual enhancement and video production (media-ai)

Current capability: Geometry-aware render prompt from actual facts, local video pre-production master brief, timed shot list CSV and synchronized textual captions SRT, selected settings/audience/aspect/CTA.
Boundary: The app creates prompts and timed text, not generated video, recorded walkthrough, cloud AI integration or automatically photorealistic output. AI output is illustrative.
Engineering decision: Set purpose, audience, aspect, duration, locked source revision and camera facts. Keep geometry/openings/levels fixed and reject fabricated scenes; protect confidential addresses/models. Local PNG and GLB are independent. If future recording approved, choose fixed FPS/frames, stable camera path and source snapshots, verify no geometry drift, encode locally using reviewed encoder, check duration/format/caption sync. Never bundle unlicensed music, voices/assets or upload to paid provider by default. Label AI output as visualization only.

Acceptance criteria:
- Timed shot sums and non-overlapping SRT, correct aspect/objective, stale package disabled when settings change; source facts and omissions.
- Privacy/rights gate; render and video claim states explicit, user-reviewed geometry-faithful shots.
- Future video file requires actual playable media, verified frame rate/duration/codec, audio rights and final visual QA.

Future improvement: Local deterministic walkthrough capture, FFmpeg/Blender optional reviewed adapters and reference-locked storyboard, not cloud service by default.

## 13 Research, iterative optimisation and evidence-led AI workflow (research)

Current capability: Evidence audit, seeded bounded parking alternatives, transparent selectable score and complete keep/discard ledger, local project notes, opt-in project-fact role packets and JSON/CSV/Markdown exports.
Boundary: No global optimum, certified performance/compliance, autonomous external agents or automatic model mutation. Scores omit unmeasured site safety/constraints.
Engineering decision: Define objective, measurable baseline, seed, scope and acceptance threshold before experiments. Record all attempted candidates, duplicates, failures and selected choice, change only by explicit Apply and undo. Share provenance and exact evidence vs limitations; no source plan/private location in default exports. Treat external skills/text as reference only; prefer original solutions and verify claims, costs and dependencies.

Acceptance criteria:
- Same seed produces identical candidate ledger and champion; non-mutating runs and one-step apply undo.
- Missing evidence and unknown score constraints stated; no silent status change or unjustified optimum.
- Export provenance, sanitized CSV and no private source/address by default; traceable role handoffs.

Future improvement: Multi-objective constrained experiments with measured boundaries, benchmark historic cohorts, user-reviewed improvements.

## 14 Product engineering, accessibility, privacy and release assurance (production)

Current capability: Local offline-first authoring, saved projects, Node test suites, targeted browser and independent fixtures, bounded IFC workers and rendering, explicit import/export controls; network site lookup and optional speech exceptions.
Boundary: No universal browser/device performance guarantee, accessibility certification, comprehensive security audit, cloud sync/auth or production-grade statutory compliance.
Engineering decision: Use Spec Kit and test-first incremental development, update belt for new module. Inspect AGENTS and repository branch; preserve working features. Threat-model untrusted files/archives/provenance, type/size/schema limits, cancellation, sanitize transport/CSV/XML, no external processing without explicit approval/rights. Validate save/migration and rollback, use version-pinned dependency review (license, supply chain, transitive cost, performance). Measure tested device targets and p50/p95; keyboard operability, focus, contrast/non-color cues, status messages and usable small screens. Document independent or browser gates not run; no main merge or live deploy without approval.

Acceptance criteria:
- Regression suites plus targeted actual browser/independent tool checks on representative synthetic fixtures; verify feature claims.
- Limits and cancellation, malformed ZIP/PDF/IFC/JSON, lost GPU context, repeated open/close and offline mode.
- Keyboard/mouse and mobile flows, accessible focus/status, privacy/rights and safe export, dependency/license audit; no new spend.

Future improvement: Automate representative-device performance, WCAG review, security/threat-model checks, reproducible releases and controlled desktop acceptance.
