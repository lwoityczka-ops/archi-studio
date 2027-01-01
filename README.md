# ArchiStudio

**One architectural presentation tool: PDF/DXF/image floorplan import → precise 2D layout → instant 3D → first-person walkthrough → render presets → CAD/3D/image exports → coordinated drawing revision review.**

Runs locally in your browser on your laptop, without cloud processing or an account. The core tools use bundled libraries; the native IFC 3D viewer needs a one-time `npm ci --ignore-scripts` to install pinned web-ifc assets, then works offline via the local server.

## Regions: South Africa first, worldwide-ready

**South Africa is the default region** (Project ribbon → Region):

- **SANS standards** in all schedules and guidance: SANS 10400 (building), SANS 10142-1 (electrical), SANS 10400-P (drainage).
- **Address search is ZA-biased** (`countrycodes=za`) so "Sandton City" resolves locally first — worldwide search still works, and typing a country name removes the bias automatically.
- **Johannesburg** is the default sun-study location until a site is set (southern-hemisphere sun due north at noon).
- Metric throughout, municipal-approval reminders in schedules.

For worldwide use, switch Region to **Europe/UK** (Eurocodes, IEC 60364/BS 7671, EN 12056), **United States** (IBC/IRC, NEC, IPC/UPC), **Australia/NZ** (NCC, AS/NZS 3000/3500) or **International** — schedules, default sun location and AI brief facts adapt accordingly. The region is saved in the project file.

## Native PDF & DXF import

Model ribbon → **📥 Import Plan** now accepts **JPG/PNG, PDF and ASCII DXF**. Files are processed locally in the browser; no upload or account is required.

### PDF drawing pages

- Choose any page in a multipage PDF and Standard / High / Ultra raster resolution. Very large sheets are capped at 4096 px to protect browser memory.
- Vector and raster PDF content is rendered faithfully by the bundled **PDF.js** renderer, which also works offline.
- The page becomes a plan underlay. Use **Calibrate** with one known dimension before relying on measurements; PDF import does not claim to convert PDF vectors into semantic walls.
- Source filename, page number and render scale are saved in the project.

### ASCII DXF native reference (milestone 012)

- Default mode **Native CAD reference (2D)** preserves analytic LINE, ARC, CIRCLE and LWPOLYLINE including signed bulges, closing edges and planar ±Z OCS. No walls are automatically created or replaced. The reference uses its own first supported entity anchor and WCS handedness, in local metres; it is not automatically registered to existing project geometry.
- Confirm units from supported `$INSUNITS` or explicitly select a unit override. Source filename, SHA-256, source origin, units, original handles, layer names, geometry and omission reasons persist with the project. Unitless and unsupported-unit references require a manual choice.
- Select optional layers. The cyan reference can be hidden, removed/undone, fitted and snapped to. Export **Reference .dxf** in the original confirmed units/source frame, or **Reference report** for the source and omission inventory. Separate from **Plan .dxf**, 3D, BIM and scaled concept sheets.
- Current scope: zero-elevation model-space 2D reference geometry; nonplanar/elevated/thick/width-bearing entities, legacy POLYLINE, annotations, blocks and unsupported entities are explicitly omitted. No arbitrary-axis transforms, native curve editing, automatic alignment, semantic conversion or whole-file reconstruction. DXF input limit 8 MiB; native parser bounds on groups/entities/edges. Browser acceptance is pending; independent DXF geometry and Node tests passed.

### Legacy DXF wall import

- Explicit legacy append/replace modes preserve the pre-existing straight wall segment workflow for LINE, LWPOLYLINE, POLYLINE, CIRCLE and ARC; circles/arcs are tessellated, bulges flattened with a warning. Layer filter, unit override and assumed-unit warning remain. Review the source and avoid converting reference annotations/curves into semantic walls inadvertently.

Two small local fixtures, `examples/import-test.pdf` and `examples/import-test.dxf`, are included for testing page selection, units, layers and warnings.

## Drawing revision review (Bluebeam-style old/new overlay)

Review ribbon → **🟦🟥 Revision Compare** compares two **PDF/JPG/PNG** drawing revisions locally:

1. Choose the old and new files and, for PDFs, their independent page numbers. The old revision is **blue**, the new revision is **red**, and coincident geometry is grey.
2. Visually align the new revision with X/Y offsets and relative scale. Ink threshold and minimum changed-pixel controls suppress faint content and antialiasing noise. Changing an input disables stale exports until Compare is re-run.
3. Review numbered `C01`, `C02`… bounding boxes classified as **added / removed / modified**. Click a box or register row, use Previous/Next, assign **Open / For discussion / Confirmed / Closed**, and record a discussion comment.
4. Issue a coordinated review package:
   - **Overlay PNG** — full old-blue/new-red plan with title, source filenames/pages, legend and numbered regions.
   - **Changes drawing PNG** — clean separate sheet with faint common context, highlighted changes and a concise register.
   - **Change markers DXF** — numbered rectangle and text entities on `REVIEW_ADDED`, `REVIEW_REMOVED`, `REVIEW_MODIFIED` and `REVIEW_LABELS` layers for import/link in Archicad, Revit or AutoCAD. This is a marker drawing, not converted BIM geometry.
   - **PDF review report** — A3 landscape full overlay plus up to four readable change-detail crops per page, with status and comments.
   - **Change register CSV** — region bounds, changed-pixel counts, optional metric dimensions, status and comments.

Enter a **confirmed sheet width in metres** to produce metre-based marker coordinates (`$INSUNITS=6`). Otherwise the DXF is explicitly **unitless** (`$INSUNITS=0`) and region sizes remain in pixels; no scale is invented. Detection retains at most 120 regions and PDF detail crops at most 60, with volume notices where applicable.

This is **pixel-based PDF/raster comparison**, not semantic BIM object comparison. Verify alignment and every marked region against the source drawings before professional reliance or construction. Public synthetic fixtures `examples/revision-old.pdf` and `examples/revision-new.pdf` exercise additions, removals and modified content.

## Sketch to Plan (hand-drawn sketches + written dimensions)

Model ribbon → **✏️ Sketch to plan**:

1. **Import a photo of your hand-drawn sketch** (optional) — it becomes an underlay; use **Calibrate** on any dimension written on the sketch to set true scale.
2. **Type the room schedule** exactly as noted on the drawing, one room per line:
   ```
   Room 1: 4 x 5
   Room 2: 3.5 x 4
   Boardroom: 6 x 8
   Kitchen: 3 x 4
   Bathroom: 2.5 x 3
   Passage: 1.5 x 10
   ```
   Flexible input: `Room 1 4x5`, `Boardroom 6×8`, decimal commas, `#` comments all work.
3. **Generate layout** — ArchiStudio builds a **dimensionally accurate model**: a double-loaded corridor with rooms on both sides of the passage, a door from every room to the passage, an exterior window per room, a main entrance, and named room labels with floor areas. Everything remains fully editable (drag, resize, delete, undo).
4. **Export DXF** for **AutoCAD / Revit**, GLB for 3D tools, or render PNGs / AI briefs for clients.

## Voice note to concept mock-up

Model ribbon → **🎙 Voice to mock-up**:

1. **Start dictation** or type/paste a project brief. Dictation uses the browser's Web Speech API (`en-ZA`), requires microphone permission and may use an online browser speech service. ArchiStudio does **not save audio**. If recognition is unavailable, the complete typed workflow still works offline.
2. Describe **counts, room types and positions**, for example:
   > Two boardrooms for 12 people to the north, four offices to the east, reception at the entrance, an accessible WC near reception, and a 1.8 m central passage.
3. **Generate / rebuild mock-up** creates an editable corridor-based layout with walls, doors, exterior windows, room names and a main entrance at the east end. North is plan-up; east/west preferences control room order along each side.
4. Review **Optional items you may have forgotten**—reception, waiting, accessible WC, kitchenette, storage, print/copy, IT/server, staff break space, a second passage exit and commercial parking. Each includes a proposed position and reason; nothing is inserted until accepted. Room/exit suggestions rebuild the model with one-step Undo; parking uses the existing traffic-flow assistant.

The transparent local parser supports number words or digits, common office/residential room types, compass zones, explicit dimensions such as `boardroom 6 x 8`, large glazing and a second exit. Explicit dimensions take priority. Meeting/training seating can derive a **conceptual** room size at approximately 2.2 m² per person; all other default dimensions are clearly marked as assumptions and remain editable. The original text brief, parsed rooms, features and assumptions are saved in the project.

This is a **concept mock-up and planning prompt**, not an AI claim of code-compliant planning. Confirm room sizes, furniture/circulation, accessibility, fire escapes and local authority requirements with the project team.

## Research & Evolution Studio (local, evidence-led)

Research ribbon → **🧭 Research & Evolution Studio** adds a transparent project-research workflow without uploading the model or running autonomous agents:

- **Evidence audit** checks recorded source, scale status, model scope, named spaces, openings, site/elevation data, explicit north confirmation, elevation references, schematic services and parking. Every item shows its evidence and next action; “confirmed” means recorded in the project, not independently certified.
- **Bounded parking evolution** measures real generated alternatives over 3–12 iterations (plus baseline), using a repeatable seed and one declared score. Target-count fit, area efficiency and circulation weights are visible. Every keep, discard and duplicate remains in the ledger; only an improvement becomes champion.
- The study never changes the model. Select any experiment and explicitly choose **Apply selected to project**; Ctrl+Z restores the previous parking. N/S/E/W side is varied but not scored because boundary, access, levels and pedestrian/fire checks are not validated.
- **Shared project knowledge** stores client decisions, constraints and lessons in the saved `.astudio.json` project.
- **Kimi handoff** creates editable, graded role packets for Researcher, Architectural Designer, BIM Interop Specialist and Reviewer, with the same source facts, audit gaps, metric contract and integration points. Exact address/GPS are omitted unless explicitly included in that local handoff.
- Export a **Markdown research report**, complete **CSV experiment ledger**, and **JSON research record with selected parking geometry**. Research exports omit the source underlay and exact site details.

The score is a concept-screening aid, not proof of optimality, statutory compliance or professional approval. Native IFC/DWG and live Archicad/Revit MCP are not enabled by this feature.

### Repository method inspiration and attribution

No third-party code or runtime is bundled in this feature; the implementation adapts general workflow ideas independently:

| Repository | Adapted idea | Licence / scope |
|---|---|---|
| [karpathy/autoresearch](https://github.com/karpathy/autoresearch) | Bounded experiments, one metric, keep/discard history and an editable program | MIT; method inspiration only |
| [Human-Agent-Society/CORAL](https://github.com/Human-Agent-Society/CORAL) | Shared knowledge and graded role packets | Apache-2.0; no agent runtime imported |
| [SakanaAI/ShinkaEvolve](https://github.com/SakanaAI/ShinkaEvolve) | Candidate variation, evaluation and elite archive | Apache-2.0; no evolutionary framework imported |
| [alex-hyperagent/hyperagent-public-skills](https://github.com/alex-hyperagent/hyperagent-public-skills) | Reusable roles, same-source consistency and explicit integration points | Licence unspecified; ideas only, no content copied |
| [evo-design/evo](https://github.com/evo-design/evo) | **Excluded**—a biological genome model, not architectural design evolution | Not used |

Saved Archicad/Revit interoperability repositories remain candidates for separate, tested native-integration spikes. Their discovery alone does not imply working IFC/DWG or MCP support.

## OpenBIM and architectural visualization (concept exchange)

Export ribbon → **BIM .ifc** writes a local IFC4 STEP concept model in metres, with project/site/building/ground-floor hierarchy, oriented wall solids, door/window opening voids and conceptual fills, wall material and confirmed true-north direction where available. Invalid host geometry, dimensions, overlaps, an uncalibrated underlay or an assumed DXF unit blocks export. The exporter does not include private site coordinates, source plan images, room labels as false spatial boundaries, slabs/roof, services, parking or terrain. Saved ArchiStudio projects now retain a random IFC lineage, preserving GlobalIds for unchanged local object identities across exports. Save legacy projects after migration before exchanging new revisions; previously exported random GUIDs cannot automatically be matched. The explicit New IFC lineage action is for independent copies, not related revisions. Check exported IFC in the receiving application; this writer is not certified. Independent IfcOpenShell schema, EXPRESS-rule and geometry checks pass for the synthetic concept fixture (metres and millimetres), not all possible projects.

**Inspect IFC** accepts IFC2X3, IFC4 and common IFC4X schema declarations in bounded STEP files (16 MiB / 250,000 records), displays a read-only entity inventory and unresolved reference count, and exports a JSON report. It does not import geometry, validate against a complete IFC schema or open native RVT/PLN files. Neither feature uploads any data or changes the current model.

**Open IFC 3D** uses pinned `web-ifc@0.0.81` WebAssembly to reconstruct actual IFC geometry, including hosted opening cuts, using a separate local worker and read-only 3D viewer. Orbit, fit visible geometry, filter by IFC storey/class, hide or isolate elements, reset visibility, and select a mesh or select an element by ID/type/name to inspect its GlobalId and primary storey. The viewer preserves source colors where present (neutral default otherwise), maps the engine’s metre coordinates to Y-up/local origin, and reports representation-bearing IfcElements for which no mesh was produced. It does not overwrite the editable plan or convert native IFC objects into ArchiStudio walls. It is a triangulated preview; unsupported representations, missing geometry or visual style differences may remain. See [independent IFC navigation validation](docs/ifc-navigation-validation.md) for IFC2X3, IFC4 and IFC4X3_ADD2 examples, provenance, limits and remaining desktop-exchange gates.

**BIM intelligence:** select a rendered element for source occurrence/type properties, material/classification associations and source simple quantities with explicit/project unit provenance. Open the quantity schedule for visible class/storey counts, published occurrence sums with coverage, and local formula-safe CSV line items. Mesh bounds are estimates; missing quantities are not invented. See [intelligence evidence and limits](docs/ifc-intelligence-validation.md).

**IFC exchange and revision review:** Review → **IFC revision review** compares two local IFC STEP files using unique GlobalIds, source fingerprints, element inventory, axis-aligned geometry bounds and triangulated surface area, storey, opening-host links and supported published properties, quantities, material and classification indicators. Confirm shared origin/axes before comparing absolute position; no fuzzy matching or exact shape-equivalence claim. Export JSON evidence and formula-safe CSV. [Validation](docs/ifc-exchange-review-validation.md) · [Desktop acceptance protocol](docs/ifc-desktop-exchange-checklist.md).

**Visual BIM coordination (BCF 2.1):** In IFC revision review, open the 3D revision comparison to orbit, pick, focus and compare actual previous/current IFC meshes. Confirm their shared coordinate frame before linking cameras. Diagnostic colors show screening results, not confirmed additions/deletions. Select a report row or a model element, create an issue with reviewer, owner, status and notes, then export BCF with its source-specific screenshot, selected IFC GlobalId and camera. JSON/CSV include text-only issues. The register is session-only; export before closing or refreshing. Bring both unchanged IFC source files with the BCF. Desktop BCF import/round-trip, issue persistence and inbound BCF remain unverified or future work. [Coordination validation](docs/ifc-coordination-validation.md).

**BIM clash & clearance screening:** Review → **BIM clash screening** loads one local IFC and checks actual triangulated surfaces after spatial pruning. Set an IFC class pair and a 1–500 mm surface-distance threshold, review coverage, select/focus/isolate observed pairs, export findings JSON/CSV and create assignable issues with optional true source snapshots. Save and reopen a portable issue backup with the identical IFC source SHA-256; import BCF 2.1 metadata as detached topics and explicitly relink matching unique components before a fresh capture. Export two-component BCF and local A4 issue PDF. Surface contact is not proven solid penetration; bounds containment is unconfirmed, intentional joins may be flagged, incomplete runs must not be treated as clear. No regulatory clearance certification, federation, lossless BCF import or desktop round-trip claim. [Validation and limits](docs/ifc-clash-validation.md).

**IFC presentation:** use **Presentation tools** for reversible X/Y/Z clipping with retained side, storey separation, perspective/orthographic axonometric/front/side/top views, neutral clay studio and local bounded PNG capture. Filters and published quantities still describe whole elements; clipping creates open faces, not technical section drawings. Source geometry is never modified. See [presentation validation and limitations](docs/ifc-presentation-validation.md).

**IFC Render studio:** reversible daylight, overcast, evening and interior lighting moods, bounded exposure, explicit selected-element PBR finish overrides, generated local reflection lighting and optional budgeted opaque self-shadows. The source geometry, transparency, material associations and published quantities remain unchanged. Masks are visual only; no texture maps, calibrated daylight, refraction or path tracing. No new dependency or cloud asset. See [render studio validation](docs/ifc-render-studio-validation.md).

**Presentation sheet designer:** Export → **Presentation sheets**. Capture the editable concept plan as local vector geometry; add a framed editable 3D view with **Add 3D view to sheets**, or use **Add view to sheets** and **Add schedule to sheets** from the open IFC viewer. Captures are fixed session snapshots; replace or remove them when the source changes. Choose ISO A1/A2/A3/A4, orientation, client presentation/portfolio/review layout, drawing reference, revision, author, issue date, status and revision register. Reorder views and edit captions, then export a multipage PDF locally. Only the vector concept plan may be printed at fixed 1:50, 1:100 or 1:200 (actual model metres; select 100% print). Unconfirmed source scale or an oversized plan blocks fixed-scale output; Fit is explicitly NTS. All raster views are NTS, including orthographic IFC views. The schedule retains the source, selection scope and published quantity coverage. These are concept review/presentation sheets, not construction documentation or a certified bill of quantities. See [sheet validation](docs/sheet-validation.md).

Setup: `npm ci --ignore-scripts` then `npm run dev` and open the local address. No CDN or file upload is used. The worker is cancellable and has input/mesh/record budgets and a 60-second timeout; large models should be split into building or storey exports.

Visualize → **Studio daylight** is a neutral lighting mood; **Clean view** hides room markers, compass and sun path without changing the model. Conceptual door frames and window frames/glazing are represented within valid openings. Existing draft/high quality settings remain; high-resolution screenshots are bounded by GPU dimensions and a 16-megapixel budget, report the actual resolution and restore renderer settings. These are raster presentation enhancements, not path-traced rendering or verified daylight simulation.

**Concept Render Studio (milestone 013 release candidate):** Visualize → Look → **Studio surfaces** enables original metric-scaled procedural albedo and normal maps for white paint, plaster, brick, wall concrete, timber, oak, tile, floor concrete and carpet. Local reflection lighting, revised preview frame/glazing, exposure −1.5 to +1.5 EV, and bounded live/shadow budgets. Classic remains default; reset look restores classic without refitting the camera. Studio settings save with the project; **Render setup** downloads local camera/lighting, material and resource diagnostics. PNG and concept sheet captures use the active view; normal GLB export retains the classic material palette (Studio-only maps and illumination are not included in **Model .glb**; separate **Textured shell .glb** includes original PBR maps but no lighting). Studio night is artistic and limited to 16 named-room lights, not a measured light study. No cloud service or new runtime package. CPU-side tests and vendor exporter check pass; real WebGL browser/device comparison remains pending. See [concept render verification](docs/concept-render-studio-validation.md).

Synthetic two-wall exchange fixtures are available at `examples/openbim-concept.ifc` and `examples/openbim-millimetres.ifc` (independent unit-conversion variant). See [BIM tool and skill review](docs/bim-tool-review.md), [feature specification](specs/001-openbim-archviz/spec.md), and project-scoped skills in `.agents/skills/`. Use `npm test` for research, BIM/render and real WASM geometry checks. See [independent validation and evidence](docs/ifc-geometry-validation.md). Real desktop round-trip, representative-device GPU performance and broader IFC model coverage remain gates.

## BIM-style workspace (Archicad / Revit familiar layout)

- **Ribbon tabs** (Revit-style): **Model** (import, calibrate, undo, grid, zoom fit), **Site** (address/GPS, contours), **Visualize** (orbit/walk, sun study, presets, screenshots), **Services**, **Review** (old/new comparison and change register), **Research** (evidence, bounded experiments and Kimi handoffs), **Export**, **Project** (name, region, license).
- **Left toolbox** (Archicad-style): Select, Wall, Door, Window, Room, Measure.
- **Project Browser** (Revit-style): Views (Floor Plan / 3D / Walkthrough) plus a live element tree — every wall, door, window, room and the site. Click an element to select it and edit it in the Properties palette.
- **Properties palette** (right): dimensions, materials, selection details, model stats.
- **ViewCube** (3D, top-right): one-click **Top / N / E / S / W / Home** camera views.
- **Navigation shortcuts**: `F` = zoom to fit, `Ctrl+S` = save, `Ctrl+Z` = undo, mouse wheel = zoom, right-drag = pan, `V W D N R M` = tools.

## Run

```bash
npm run dev
```

Then open **http://localhost:7100/** (use `-- --port 8080` to change the port).

Requires a recent Node.js (tested on Node 24). The standard editor still runs without npm dependencies; run `npm ci --ignore-scripts` to enable native IFC 3D import and the full geometry test suite.

Run the deterministic research-engine and UI-structure checks with:

```bash
npm run test:research
```

## Workflow for a client presentation

1. **Import Plan** — upload a PDF drawing page, ASCII DXF linework, or a photo/scan/screenshot (JPG/PNG) exported from Archicad or Revit. PDF/images require scale calibration; DXF uses detected or manually selected units.
2. **Calibrate** — click two points on the plan whose real distance you know (a dimensioned wall), enter the real metres. The whole plan is now true-to-scale.
3. **Wall tool (W)** — trace the plan. Click start, click end; walls chain automatically. Type an exact length (e.g. `4.2`) + **Enter** to force a dimension. Hold **Shift** for free angles. Scroll to zoom, right-drag to pan.
4. **Door (D) / Window (N)** — click on a wall to place. Double-click to change width, drag along the wall to reposition.
5. **Room (R)** — drop named, coloured room labels (these also become warm interior lights in Night mode).
6. Set **wall height / thickness / materials** in the right panel.
7. Switch to **3D** — the model is generated instantly.
   - **Orbit** for exterior/overview shots.
   - **Walk** for a first-person walkthrough: WASD + mouse, Shift to run, Q/E to move down/up, Esc to exit. Walls block movement.
   - **Sun slider** + **presets** (Day / Sunset / Overcast / Night) change the lighting mood live.
   - **Quality: High** enables budgeted soft shadows where direct sun, scene extent, workload and device permit, with bounded live resolution.
   - **Screenshot** exports the current view as a PNG to show or send to the customer.
8. **Save** downloads a `.astudio.json` project file (including the imported plan image). **Open** restores it later.

## Site & contours (real-world terrain)

1. Open the **Site & Contours** panel.
2. Type a **Google-style address** and click **Find address**, or enter **GPS coordinates** (latitude / longitude) directly.
3. Choose the site size (200 / 400 / 800 m) and contour interval (0.5–5 m).
4. Click **Build site & contours** — the app downloads real elevation data and generates a 3D terrain mesh with contour lines and a red site marker under your building. The building floor automatically sits at the site-centre elevation.
5. The site is saved inside your project file, so it reloads **without another download**.

This feature needs internet (only while geocoding / downloading elevations). Sources, no API keys needed:
- Geocoding: Nominatim — data © OpenStreetMap contributors, ODbL.
- Elevation: Mapzen Terrarium terrain tiles, AWS Open Data Registry.

## Manual fallbacks (works even offline / without data)

- **Manual North** — if your plan is not north-up (or you have no site data), set **North ↻** in the Site ribbon: the clockwise angle of true north from the top of the plan. The 2D north arrow, 3D compass markers and the **entire sun study rotate accordingly**.
- **Elevation drawing import** (Model ribbon) — import front/side elevation or section images (JPG/PNG), choose the side (**N / S / E / W**) and the real drawing height in metres. Each becomes a **vertical reference plane** on that side of the building in 3D — trace over it just like in Archicad/Revit. Manage them in the Project Browser (👁 show/hide, ✕ remove); they rotate with manual north and are saved in the project.
- **Flat site (offline)** — no elevation download? Enter GPS + a known elevation (m ASL) and click **Flat site** to get an offline terrain for the sun study. Error messages suggest these fallbacks automatically when a download or address lookup fails.

## Smart services assistant (ribbon → Services)

A rule-based MEP assistant that enhances the building with schematic electrical and drainage layouts:

- **⚡ Auto electrical** — a ceiling light per room, **2 socket outlets per room** on separate walls (300 mm AFF), a light switch beside every door (1 200 mm AFF), and a **distribution board** near the main entrance. Falls back to per-wall outlets if no rooms are named.
- **💧 Auto drainage** — soil/waste points at wet rooms (Kitchen, Bathroom, Toilet, Laundry…), a **110 mm sewer trunk routed downhill using the real site terrain gradient** (or a default fall if no site), laterals with **manholes at every junction, the boundary and every 25 m**, plus **downpipes and gullies at external corners**.
- **2D & 3D symbols** for every point, with per-system visibility toggles; everything is saved in the project.
- **DXF export** includes `ELECTRICAL` and `DRAINAGE` layers with labels (MH, DP, SOCKET 300AFF…).
- **📋 Schedule & guidance** downloads quantities (points, pipe lengths, manholes) **and SANS 10142-1 / 10400-P design guidance** — mounting heights, circuit rules, sewer gradients (1:60), manhole spacing, stormwater-away-from-foundations.

Schematic design aid only — a registered electrician / engineer and the local authority must sign off before construction.

## Commercial parking assistant (ribbon → Services)

One-click parking layouts with **ideal traffic flow** for retail, office and commercial renders:

- **Bay angles**: 90° (most efficient), 60° or 45° (easier manoeuvring) — 2.5 × 5.0 m bays with correct parallelogram markings for angled layouts.
- **Traffic flow**: **two-way aisles** (6.0 m, separated lanes, IN left / OUT right) or a **one-way loop** (alternating aisle directions — no head-on conflict, no reversing into through-traffic), with yellow **directional arrows** in 2D and 3D.
- **Accessible bays** (3.5 m) automatically placed nearest the entrance, plus a 1.5 m pedestrian walkway between parking and building.
- Choose the **side of the building** (N/S/E/W) and a **target bay count** — the assistant sizes the field, rows and modules automatically.
- **Stats in the schedule**: total bays, aisle width, field area, **m² per bay efficiency** (good commercial range 25–30 m²) and SANS-aligned guidance.
- Exported to the `PARKING` layer in DXF and included in GLB/PNG renders.

## Export center (ribbon → Export)

| Export | Use it for |
|---|---|
| **PNG render (1× / 2× / 4×)** | High-resolution image of the current 3D view — client proposals, visual checks |
| **Sheets PDF** | Editable title block, vector concept plan, captured 3D / IFC views, published IFC schedule and revision register in ISO A1–A4 |
| **Textured shell .glb** | Standalone architectural shell: walls, frame/glazing, floor and concept ceiling, with embedded procedural PBR maps. No source IFC, scene lighting, site, room guides, parking or services. |
| **Model .glb** | The real 3D model (walls, openings, floor, ceiling, rooms, site terrain) — open in Blender, Twinmotion, D5 Render, SketchUp viewers, Windows 3D Viewer |
| **Plan .dxf** | 2D CAD plan in **metres** — walls on `WALLS`, openings on `OPENINGS`, room names on `ROOMS` — import into Archicad, Revit, AutoCAD |
| **AI brief .md / Copy prompt** | A ready-to-paste **photorealistic enhancement prompt generated from your actual model** (geometry, materials, rooms, site, solstice sun) for Gemini **"Nano Banana"**, ChatGPT and other image LLMs |
| **Video Studio** | Project-driven production prompt, timed editor shot list CSV and synchronized captions SRT for professional editors and AI-video workflows |

**AI workflow:** Export a PNG render → attach it in Gemini / ChatGPT → paste the copied prompt.
The LLM is instructed to keep your exact geometry, openings and camera angle while adding
photorealistic materials, furniture, landscaping and correct hemisphere-specific shadows.
The brief also includes a project-facts table and iteration tips (dusk variants, style changes).

## Video Production Studio (current-project film brief)

Export ribbon → **🎬 Video Studio** creates a complete, editable **pre-production package** from the current project—locally and without uploading the model:

- Choose the objective (**prospective-customer marketing, client presentation, professional design review or social story**), audience, **30–120 second duration**, **16:9 / 9:16 / 1:1** frame and cinematic/warm/luxury/minimal/technical style.
- Select warm South African English, neutral professional English or text-led presentation; set music direction, closing CTA and any must-show features, brand requirements or exclusions.
- Generate a **master production prompt** with actual room names, model inventory, materials, site, parking/services, scale status and selected solstice/sun settings.
- Use the **timed shot list** for context, arrival, real key spaces, plan-to-3D explanation, daylight/materials, optional schematic systems and a closing hero/CTA. Each shot has camera direction, on-screen text, narration and a separate geometry-preserving AI-video prompt.
- Export the editable **Markdown production brief**, **CSV editor shot list** and **SRT captions**. Copy the full prompt for Premiere Pro, DaVinci Resolve, CapCut, Veo, Runway, Kling, Sora or a professional video producer.

For AI video, generate one short shot at a time from matching ArchiStudio renders, then edit the best geometry-faithful takes together. The prompt explicitly forbids changed footprints, moved openings, extra rooms/storeys and invented dimensions. Changing settings disables stale exports until the package is regenerated.

This feature produces **prompts and timed text assets—not a rendered video** and not an online AI integration. Confirm model revision, geometry, site/address privacy, project labels, music licensing and every AI-generated frame before client delivery.

## Geographic sun study & compass

- The sun follows **real solar geometry**: once a site is set, its latitude drives the sun path (Johannesburg is the default until then).
- **Season selector**: 21 Dec / 20 Mar / 21 Jun — summer & winter **solstices** and the equinox, correct for either hemisphere (noon sun is due **north** in South Africa, due **south** in Europe).
- **Time slider** (04:00–20:00 solar time) moves the sun along its arc; lighting dims realistically towards sunrise/sunset, and the readout shows the day's **sunrise / sunset** times.
- A **sun-path arc** and a yellow **sun marker** show the day's trajectory in 3D — ideal for shadow/overhang studies and for showing clients north-facing living areas.
- **Compass emphasis**: red **N** / white **E S W** markers and a **red north arrow** in 3D, plus a fixed **north arrow** on the 2D plan (plan north is always up).

## Commercial use

**Yes — commercial use is allowed.** ArchiStudio is released under the **MIT License** (see `LICENSE`): you may use it for paid client presentations, commercial projects, modify it, and distribute it, with no royalties. Keep the license file and the OpenStreetMap / elevation-data attribution (already shown in the Site panel) with the app. The bundled PDF.js renderer is Apache-2.0 licensed; its license is included at `lib/pdf/LICENSE`. The bundled jsPDF report writer is MIT licensed; its license is included at `lib/jspdf/LICENSE`.

## 2D editing tips

- **Select (V)**: drag green endpoints to reshape walls, drag a wall body to move it, **Del** to delete.
- **Measure (M)**: click two points to leave a dimension on the plan.
- **Ctrl+Z** undoes; the grid snaps to 5 cm and to existing wall endpoints.

## Scope / roadmap

This is a working presentation & concept-design tool, not a BIM authoring package:

- Archicad/Revit interoperability is available through **PDF plan underlays, ASCII DXF linework, imported plan images and layered revision-marker DXF**. IFC4 concept export, read-only IFC STEP inspection and web-ifc native 3D geometry previews are available; native DWG, editable BIM mapping, exact semantic/geometry equivalence and verified desktop round-trips remain next steps. Unique-GlobalId revision screening is available. Revision comparison is raster-based and requires visual alignment/review.
- Veras-style AI rendering and AI video generation require cloud services and are not included; the built-in presets cover instant client-ready visuals offline, while Video Studio produces the editor/AI-video brief, shot list and captions without uploading project data.
- Planned extensions: pitched roofs, stairs, furniture library, native DWG and editable BIM mapping, and video walkthrough recording.

## Project structure

```
index.html          UI shell
css/styles.css      theme
js/app.js           2D plan editor, state, undo, calibration, save/load and import UI
js/importers.js     PDF page rendering + legacy ASCII DXF wall segments
js/native-cad.js    Bounded analytic 2D DXF reference, source-coordinate export and snaps
js/concept-render-profiles.js  Original metric procedural PBR profiles and rendering budgets
js/concept-surface-renderer.js  Reversible Three.js texture/material bridge
js/revisions.js     Old/new pixel comparison, change regions, review sheets, DXF/CSV/PDF reports
js/research.js      Evidence audit, bounded parking evolution, research exports and Kimi handoffs
js/voicegen.js      Local voice/text brief parser, room defaults and missing-space suggestions
js/videogen.js      Current-project video prompt, timed shot list, narration and captions
js/viewer3d.js      Three.js scene, wall extrusion with openings, presets, walk mode, screenshots
js/sheet-*.js       Session sheet composer, metric vector plan, multipage local PDF
lib/                Three.js + controls + PDF.js + jsPDF (vendored for offline use)
scripts/dev.js      zero-dependency static server
```

## Precision drawing development skill (milestone 010)

The project-local [precision vector drawing skill](.agents/skills/precision-vector-drawing/SKILL.md) is an original Book-to-Skill-informed engineering reference for native CAD primitives, unit/frame provenance, topology, view derivation and physical vector-sheet scale. It includes indexed technical chapters, source evidence and bounded executable calculations. Run `npm run test:precision-skill`. This milestone is development guidance and tests, not a new native curve editor or CAD-to-BIM converter. See [validation and remaining gates](docs/precision-drawing/validation.md).

## Comprehensive ArchiStudio engineering skill belt (milestone 011)

Future ArchiStudio development starts with the [project-wide skill belt](.agents/skills/archistudio-skill-belt/SKILL.md) and root `AGENTS.md`. The belt integrates the existing precision geometry, architectural rendering, IFC and Archicad/Revit specialist skills, with 14 discipline chapters and 46 source/discovery references. The [feature map](docs/archistudio-skill-belt/feature-map.md) covers all 73 current application JS modules and 274 statically named buttons/selects in 38 feature groups. This is a developer knowledge and verification layer, not new runtime features.

```sh
npm run skill:belt -- --list
npm run skill:belt -- --topic "photorealistic rendering"
npm run skill:belt -- --module js/ifc-clash-geometry.js
npm run skill:belt -- --control ifcLighting
npm run test:skill-belt
```

The deterministic local router includes production assurance and required cross-lanes; update the catalog when adding new controls or modules. No network, external skills installation or model mutation occurs. Read the [integrated roadmap](docs/archistudio-skill-belt/roadmap.md) and [validation evidence](docs/archistudio-skill-belt/validation.md) before upgrading capabilities. No new runtime dependency, paid AI service or copyrighted book content is bundled.

## Native vector reference (milestone 012)

Run `npm run test:native-cad` and see [native vector verification and remaining gates](docs/native-vector-reference-validation.md). The separate analytic reference is the first runtime geometry foundation; not a native arc authoring engine or increased rendering fidelity.


### Precedents & Client Brief (014 candidate)
Open **Research → Precedents & Client Brief** to browse 22 curated award recipients across 14 sectors, view original design observations and add transferable lessons to your project. Each sector starts with cross-sector and typology-specific briefing and measurement prompts; healthcare starts at 77 and reaches 86 with all four seeded healthcare cases. Record decisions, reasons for exclusions, and optional quantities with a unit and source/target basis. Save the project to retain sector workspaces and selected source snapshots. Export a readable client brief, CSV scope register or JSON evidence package. This is not a measured or certified BOQ, a design/clinical approval, a complete statutory checklist or a source of transferable plans. The catalogue update view accepts explicitly reviewed additive public-source JSON. See [validation and update schema](docs/precedent-intelligence-validation.md).

### Room programme and adjacency
Research → **Room Programme & Adjacency**. Select relevant original sector prompts or manual spaces, link client briefing requirements, and explicitly record counts, dimensions or per-unit areas with bases. Source changes and excluded/missing requirements remain visible. Compare abstract room-type relationship diagrams, download vector SVG and CSV/JSON/TXT handoffs, and preview a reviewed dimensional indoor schedule in Sketch to Plan. No measured BIM, GFA, physical adjacency or compliance is claimed. See [validation](docs/room-programme-validation.md).

### BIM space reconciliation
Research → **BIM Space Reconciliation**. Select a local IFC STEP file (16 MiB, up to 2500 spaces) and compare all exact IfcSpace occurrences, including those without representation, with an existing indoor room programme. Independently review every mapping or reasoned exclusion; exact names are suggestions only. Confirm source scope and comparable area bases; review count differences separately from positive, unambiguous, occurrence published NetFloorArea. Download CSV summary, per-space quantity evidence and JSON with source SHA-256; state is session-only. No measured area, mesh proxy, native model editing, compliance or guaranteed real-world missing-space determination. [Validation and limits](docs/space-reconciliation-validation.md).

### Intelligent room data sheets
Research → **Room Data Sheets**. Create a saved sheet for an existing room programme type; 113 original questions across 14 sectors, 13 disciplines, indoor/external and 27 hospital-template-specific prompts. Record explicit requirements, reviewer, reason/evidence, optional quantities and drawing references. Changed source requires explicit refresh and re-review; deleted rooms retain orphan evidence. Optionally link matching user-supplied 016 reconciliation JSON summary (not verified against actual source IFC). Export formula-safe CSV, full JSON and local paginated A4 PDF. No measured BOQ, specialist approval, construction specification, code compliance or editing of model geometry. [Validation](docs/room-data-sheet-validation.md).

### Rendering-first priority (018)
See [restored rendering roadmap](docs/rendering-priority-roadmap.md). Separate textured architectural-shell GLB, original metric PBR maps, local independent Blender/Cycles synthetic proof; classic export retained. Desktop hardware/browser acceptance remains outstanding; no client-quality or BIM exchange claim.

### Architectural scene studio (019)
Visualize → **Scene studio** creates a source-bound detached offline GLB with whole-wall visual finishes, floor/ceiling/frame/glazing styling, original staging objects and camera/mood recipes. Save the project to retain the scene. Stale geometry prevents export. Run the local Blender recipe runner for actual stills; scene styling is not applied to the editable model, IFC, quantities, or real-time viewport. See [scene authoring validation](docs/visual-scene-validation.md).


### Cinematic walkthrough studio (020)
Visualize → **Walkthrough studio** builds up to four clips from the saved Scene studio cameras, at fixed 24 fps (20 seconds maximum). Edit camera positions, aim and focal length in Scene studio; choose start/end views of matching mood and fill, record/reorder clips, then export a dedicated cinematic GLB. Any change to the source or scene requires explicit sequence replacement. Conservative wall/ceiling screening is not staging collision or walkthrough clearance verification. Render numbered PNGs on local Blender/Cycles and encode a silent, verified H.264 MP4 with the included FFmpeg runner. Existing still export and preproduction tools remain separate. [Workflow, evidence and limits](docs/cinematic-walkthrough-validation.md).

### Model-derived vector technical drawings (021)
Export → **Presentation sheets**: capture four model-axis elevations or exact X/Y cut-only sections from the concept shell. Source-bound captures, true-scale A1–A4 vector PDF with overall dimensions, cut hatch, line weights, datum and plan section references; separate view-coordinate model-metre DXF linework. Not background-projected sections, native IFC or construction certification. Captures are session-only; recapture after source changes. Provisional units block fixed-scale technical sheets and DXF. [Independent validation and workflow](docs/technical-drawing-validation.md).

### Integrated project quality assurance (022)
Research → **Project Quality Assurance** checks source, planning, BIM, drawing, presentation and review gates for the current selected Room Programme sector. Local SHA-256 receipts for actual prepared export formats, scoped stale detection, exact issued-file recheck and local JSON/Markdown reports. No approval score. No raw file payload retention; receipts reset on project load and prior sheet captures must be cleared. External IFC, rendered media, desktop acceptance and professional review remain separate. [Workflow and independent evidence](docs/project-qa-validation.md).

### Semantic BIM spaces and quantity evidence (023)

Export → **BIM Spaces**. Enter explicit rectangular occurrences using plan X/Y, width, length and height in model metres. Review the indoor footprint and height and separately confirm the concept net-area basis. Save project to retain the source-bound workspace. Export IFC4 with stable IfcSpace GlobalIds, ground-floor aggregation, swept-solid geometry and occurrence height plus optional NetFloorArea; unconfirmed net quantities are omitted. Separate wall-only IFC remains unchanged. Download geometric schedule CSV and NTS vector SVG; QA tracks a distinct exact IFC-with-spaces receipt and explicit partial quantity coverage. Source edits block export until an explicit rebind and re-review. No inferred enclosure, deductions, room-boundary relations, measured BOQ or native BIM certification. [Validation, example and scope](docs/semantic-bim-space-validation.md).

### Space and drawing coordination (024)

Research → **Space & Drawing Coordination** links individually reviewed authored spaces to indoor programme types, explicit scope and comparable area reviews, with missing/unknown quantities distinguished from zero. Stable IFC-linked drawing tags, A3 scale-aware vector plan and paginated schedule/target/revision PDF, full report JSON plus occurrence, programme and requirement exception CSV. Capture one related-revision baseline; show open requirements and missing room-data sheets without inferring compliance. The distinct QA PDF receipt records actual file bytes and source scope. Save project for retention; changes may require explicit rebind/re-review. [Validation, workflow and limits](docs/space-drawing-coordination-validation.md).

Research → **Architectural Issues** creates explicit, named multidisciplinary issues from current brief decisions, room programme/data sheets, authored BIM occurrences, drawing revision comparisons or manual project scope. Local exact-byte file fingerprints, separately named review, due dates and retained event history distinguish administrative closure from specialist approval; changed or missing source records require re-review. Export an A4 issue register PDF with a distinct QA receipt, CSV and full JSON. See [validation, limits and desktop acceptance](docs/architectural-issue-management-validation.md).

Research → **Drawing & Specification Register** (also linked from individual Architectural Issues) records logical document numbers, named discipline ownership and exact local revision-file fingerprints. Link manual sheet/detail/clause/row locators to actual current briefing, room, BIM/drawing-revision, issue or concept finish scopes. New file revisions and source changes require re-review; retain earlier revision and reference histories or explicitly retire links. Latest registered is not approved. Export local register PDF with a distinct QA receipt, CSV, and full JSON. Evidence file originals remain separate. [Validation, workflow and limits](docs/document-coordination-validation.md).
