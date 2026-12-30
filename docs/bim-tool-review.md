# BIM and architectural rendering skill search

Audited 2026-12-30 against the existing toolbox (Spec Kit #1, cinematic game rendering #57, Blender #79, performance/security gates #58–59). Original repo-scoped Codex skills in `.agents/skills/` avoid duplicating or copying external skill packs. Catalog references are not installed integrations. Skills were informed by Skills.sh, repository metadata and first-party API docs. No account, package, runtime, browser, secret or paid API newly enabled.

| Candidate | Observed revision / license | Decision |
|---|---|---|
| [pyRevit skills](https://www.skills.sh/pyrevitlabs/pyrevit) / [source](https://github.com/pyrevitlabs/pyRevit) | `1d4ba0a49ddeb2edd84b34c4818c980e95722b1e` / GPL-3.0 | Reference for Revit file, view and scripting workflows. No redistribution or execution of the skill pack or GPL runtime. Desktop version and sandbox required. |
| [Three.js skills](https://github.com/cesartevisual/threejs-skills) | `5cfa51613fe0182dcca3a9369eb87ea51c4918a0` / MIT | Reference materials, lighting, performance; source project uses r160 WebGL, not necessarily the latest API. Apply only relevant ideas; no install. |
| [BIM skill](https://www.skills.sh/chimeranext/better-toolkits/bim) | `11f3f976a4291e229735e02843d567fe46c55550` / license metadata NOASSERTION (source-available description) | Not copied; general topic coverage overlaps project skill. |
| [web-ifc](https://github.com/ThatOpen/engine_web-ifc) | `ea415349bef8f23ea2c8bf833f24d2a8d84ef5b1` / MPL-2.0 | Browser WASM candidate for future IFC geometry import. Require pinned distribution, license compliance, malicious/large file limits, worker and cancellation tests. |
| [IfcOpenShell](https://github.com/IfcOpenShell/IfcOpenShell) / [Bonsai](https://bonsaibim.org/) | `a08db32be551d89b37b0e8522e84d12586d3f9b0` / LGPL-3.0 metadata for repository; components vary | First independent IFC geometry/schema validation candidate; local Blender flow. Not installed. |
| [Archicad MCP](https://github.com/joacos/archicad-mcp) | `82801dc08acf00d44b93c2f3aace2e29f212a78e` / MIT | Deferred: live Archicad plus optional Tapir and runtime; review permissions, command surface, versions and dependencies before activation. |
| [Graphisoft JSON API](https://archicadapi.graphisoft.com/JSONInterfaceDocumentation/) / [Autodesk IFC exporter](https://github.com/Autodesk/revit-ifc) | Official provider references | Prefer supported exchange and read-only API workflows. Live products not present in this executor. |

## Next verification gates

- Independently validate synthetic IFC with IfcOpenShell (schema + geometry / exact extents) and import into target versions of Archicad and Revit. Check dimensions, opening cuts, GlobalIds, placements, true north and omissions. Until then: **NOT TESTED** for interoperability/certification.
- Full IFC geometry import via a pinned/reviewed web-ifc build: separate SPEC, worker isolation, cancellation, geometry budget, supported schema and unit fixtures. Metadata inspection is not geometry import.
- Browser visual and GPU testing: same camera baseline and studio; glass/frame details; clean guides; repeated 1x/2x/4x captures, resize, walk/orbit, GLB roundtrip, p50/p95 and memory on representative user laptop. Existing browser binary unavailable in executor; not yet verified.
- Live Archicad/Revit automation: separate permission, runtime and license review; read only first; no production connection by default.
- No release of construction or statutory approval documentation without qualified human review.

## Follow-up: milestone 002

The initial candidate decisions above are preserved for audit history. The pinned web-ifc 0.0.81 runtime is now integrated, and IfcOpenShell 0.9.0.post1 was installed only in a separate disposable validator environment. Native geometry, independent synthetic IFC4 metre/mm validation and a real headless Chromium browser regression (including Studio PNG capture) have passed. See [implementation and verification evidence](ifc-geometry-validation.md) for the reviewed dependencies, reproduction steps, limits and remaining gates. No Archicad/Revit desktop software, paid service or proprietary automation plug-in was installed.
