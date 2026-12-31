# ArchiStudio skill belt — source register

**Scope:** original engineering notes and project audit, informed by freely accessible authoritative documentation and publisher metadata. Publicly accessible does not mean redistributable; no protected commercial book text, diagrams, scripts or data copied. No external book MCP, paid API or additional package installed. Source discovery is not adoption.

## Actual Book-to-Skill conversion

- Pinned `virgiliojr94/book-to-skill` revision `263b0dfa0409ebd077659d126eb2e7769aa338c5` (MIT). Used its actual local Markdown extraction with `python3 -I -S .../scripts/extract.py research-notes.md --mode technical --install-missing no`.
- Original corpus: `docs/archistudio-skill-belt/research-notes.md`. SHA-256: `fd37c604acb84af70f7d2bd69d6ca185d590e49b7df417115da8b8cf508619e8`.
- Extractor detected 14 structural sections, 2751 source words and 3668 estimated source tokens; no dropped images, no table of contents. Heading ranges checked. Generated chapters are project-aligned distillation of our original notes.
- Project baseline verified at `2a716151f08a8a3c2350ae6479d3386b7e36c54f`, precision skill verified at `f0e7995dd4e20367fbc8f55b18e1e3029509b3a7`. Both are retained as branch ancestry.
- References checked 2026-12-31; official docs may target other versions. Read actual vendored engine and check applicability.

## Reference catalog

| ID | Source | Scope / decision |
|---|---|---|
| S01 | [Prior precision vector drawing source register](https://github.com/lwoityczka-ops/archi-studio/blob/f0e7995dd4e20367fbc8f55b18e1e3029509b3a7/.agents/skills/precision-vector-drawing/sources.md) | Prior project skill, includes Autodesk DXF and Graphisoft GDL, geometry |
| S02 | [Graphisoft GDL 2D shapes](https://gdl.graphisoft.com/reference-guide/2d-shapes/) | Official CAD/vector and parametric reference |
| S03 | [Architectural Graphic Standards, 12th ed.](https://www.wiley.com/en-us/Architectural%2BGraphic%2BStandards-p-9781118909508) | Book catalog only; drawing conventions, details; check local standards |
| S04 | [MDN SpeechRecognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition) | Browser support and online-recognition privacy |
| S05 | [South African National Building Regulations Act](https://www.gov.za/documents/national-building-regulations-and-building-standards-act-16-apr-2015-1302) | Jurisdiction information; not SANS text or compliance proof |
| S06 | [A BIM Professional’s Guide to Learning Archicad](https://subscription.packtpub.com/book/business-and-other/9781803246574/pref/preflvl1sec01/preface) | Book catalog/preface only; BIM project workflows |
| S07 | [Three.js MeshStandardMaterial](https://threejs.org/docs/pages/MeshStandardMaterial.html) | Official online docs; match vendored r160 before implementation |
| S08 | [Physically Based Rendering, 4th ed.](https://pbr-book.org/) | Author/official book site; bibliographic discovery, no extracted text; path tracing and light transport |
| S09 | [Blender Cycles sampling](https://docs.blender.org/manual/en/latest/render/cycles/render_settings/sampling.html) | Official offline-render guidance; check installed version |
| S10 | [cesartevisual/threejs-skills](https://github.com/cesartevisual/threejs-skills) | Community skill catalog reference; MIT license file inspected; no installation |
| S11 | [Real-Time Rendering, 4th ed.](https://www.realtimerendering.com/) | Book resource; catalog only; interactive graphics and render algorithms |
| S12 | [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) | Official dataset registry; attribution and source accuracy |
| S13 | [OpenStreetMap Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/) | Official provider policy; rate limits, attribution, caching, switching |
| S14 | [PROJ coordinate conversions](https://proj.org/en/stable/tutorials/EUREF2019/exercises/conversions.html) | Reference CRS, axes, unit conversion; no install |
| S15 | [NREL Solar Position Algorithm](https://docs.nrel.gov/docs/fy08osti/34302.pdf) | Independent solar reference; not integrated or reproduced |
| S16 | [US DOE Radiance](https://www.energy.gov/cmei/buildings/articles/radiance) | Daylight simulation candidate; no install, unverified integration |
| S17 | [Mechanical and Electrical Equipment for Buildings, 13th ed.](https://www.wiley.com/en-kr/mechanical-and-electrical-equipment-for-buildings-13th-edition-p-9781119492634) | Book catalog only; environmental and building services |
| S18 | [ArchiStudio regional source](https://github.com/lwoityczka-ops/archi-studio/blob/2a716151f08a8a3c2350ae6479d3386b7e36c54f/js/regions.js) | Existing guidance/labels are not normative, use lawfully licensed current SANS with experts |
| S19 | [City of Cape Town roads and stormwater guidance](https://www.capetown.gov.za/media/43wnttmh/standards_guidelines_rsw.pdf) | Local policy reference; site/project requirements require verification |
| S20 | [Site Engineering for Landscape Architects, 6th ed.](https://www.wiley.com/en-us/site-engineering-for-landscape-architects-6th-edition-p-9781118090862) | Book catalog only; grading/roads/drainage |
| S21 | [buildingSMART IFC 4.3 geometric model](https://standards.buildingsmart.org/IFC/RELEASE/IFC4_3/HTML/ifcgeometricmodelresource/content.html) | Official geometry and topology; match selected schema |
| S22 | [IfcOpenShell geometry processing](https://docs.ifcopenshell.org/ifcopenshell-cpp/geometry_processing.html) | Independent tool reference; upstream README declares LGPL ecosystem, component licence review |
| S23 | [Graphisoft Archicad JSON API](https://archicadapi.graphisoft.com/JSONInterfaceDocumentation/) | Existing verified project reference; exact app/API capability gate |
| S24 | [buildingSMART IDS](https://www.buildingsmart.org/Standards/Bsi-Standards/Information-Delivery-Specification-Ids/) | Official model-information requirements standard; no current runtime implementation |
| S25 | [buildingSMART BCF XML releases](https://github.com/buildingSMART/BCF-XML/releases) | Official versioned BCF schemas, 2.1 used in project |
| S26 | [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) | MIT license file inspected; spatial-query candidate, existing bounded local kernel not replaced |
| S27 | [Khronos glTF Validator](https://github.com/KhronosGroup/glTF-Validator) | Apache-2.0 license inspected; independent validation candidate, not bundled |
| S28 | [jsPDF](https://github.com/parallax/jsPDF) | Existing vendored library reference; versioned PDF independent verification still needed |
| S29 | [FFmpeg documentation](https://www.ffmpeg.org/ffmpeg-all.html) | Optional local encoding evaluation; build/codec/license review, no install |
| S30 | [Blender motion paths](https://docs.blender.org/manual/en/latest/animation/motion_paths.html) | Reference for camera path, frame consistency; no installed integration |
| S31 | [karpathy/autoresearch](https://github.com/karpathy/autoresearch) | Already documented method inspiration; controlled score/ledger, no runtime added |
| S32 | [GitHub Spec Kit](https://github.com/github/spec-kit) | Previously reviewed templates; use project workflow without installing new CLI |
| S33 | [OWASP File Upload Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html) | Untrusted file handling reference, adapt to offline browser |
| S34 | [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/) | Accessibility acceptance reference; not certification |
| S35 | [Playwright trace viewer](https://playwright.dev/docs/trace-viewer) | Browser acceptance evidence reference; no new install |
| S36 | [South African Protection of Personal Information Act](https://www.gov.za/documents/protection-personal-information-act) | Privacy design reference; no legal certification |
| S37 | [PDF.js getting started](https://mozilla.github.io/pdf.js/getting_started/) | Official rendering API overview, not semantic vector extraction |
| S38 | [Khronos glTF format](https://github.com/KhronosGroup/glTF) | Official interchange specification; verify extension support |
| S39 | [Blender MCP skill candidate](https://github.com/ildargiv/blender-mcp-skill) | MIT skill license inspected; executes Blender Python and exposes optional services; NOT selected/installed |
| S40 | [Book-to-Skill pinned source](https://github.com/virgiliojr94/book-to-skill/tree/263b0dfa0409ebd077659d126eb2e7769aa338c5) | Local no-install technical extraction, original notes only |

| S41 | [AIA Healthcare Design Award 2026](https://www.aia.org/design-excellence/award-winners/healthcare-design-award-2026) | Primary healthcare award evidence; original briefing questions only |
| S42 | [WAF 2026 winners](https://www.worldarchitecturefestival.com/WAF2026/en/page/2026-winners) | Primary project award evidence; distinguish completed and future projects |
| S43 | [SAIA Redhill Early Learning Centre](https://www.saia.org.za/work/redhill-early-learning-centre) | Primary South African jury record; original notes only |
| S44 | [2025 Aga Khan Award recipients](https://the.akdn/en/news-release/winners-of-the-2025-aga-khan-award-for-architecture-announced) | Primary global community, heritage and climate reference |
| S45 | [SCUP Hiwa Recreation Centre 2026](https://www.scup.org/award-winner/hiwa-recreation-centre/) | Primary recreation design and jury record |
| S46 | [NDoH Health Facilities and Infrastructure Management](https://www.health.gov.za/hifm/) | South Africa health facility guidance entry point; current applicability and specialist review required |

## Candidate toolbox disposition (not installed)

| Candidate | Decision |
|---|---|
| Three.js community skills | Read-only pointers to scene/camera, geometry, materials, lighting, assets, animation, picking, performance and diagnostics. MIT file verified. Do not automatically adopt latest WebGPU/R3F recipes in existing r160 WebGL. Review exact revision and scripts if ever installing. |
| three-mesh-bvh | MIT file verified; candidate for independent comparisons or future performance spike, not a substitute for the existing bounded triangle-distance engine. Verify compatibility, tests and cost before adding. |
| Khronos glTF Validator | Apache-2.0 file verified; candidate for independent GLB verification rather than runtime dependency. No external drag-and-drop upload of confidential models. |
| IfcOpenShell/Bonsai | Upstream README documents LGPL library and related tooling; independent verification and desktop authoring candidates. Component-specific licence and local installation review needed. |
| Blender MCP skill | MIT skill licence does not establish MCP/runtime/asset rights. Defer: it exposes Python and optional network/AI services; only isolated controlled model copy and explicit consent under future spec. Prefer existing local manual GLB workflow. |
| Blender/Cycles, FFmpeg, Radiance | Reference/optional local tools, not installed; audit actual versions, binaries, build/codec/asset obligations and performance/cost first. |
| Commercial books | Catalog metadata only, not transformed. Obtain lawfully accessible copies and permission for intended conversion; private material stays private, not in public repo. |

No external upstream source code, photographs, diagrams, textures, assets or proprietary workflows were ingested verbatim.
