# Chapter 3: Architectural rendering, PBR, 3D views and walkthroughs

## Current project capability
Vendored Three.js r160 WebGL concept scene, orbit/walk/ViewCube, day/sunset/overcast/studio/night (ACESFilmic), orbit/walk/ViewCube, draft/high and clean view, opt-in Studio concept surfaces (nine original metric PBR recipes), local reflections, exposure, bounded live/shadow and PNG budgets, standard classic GLB; IFC clipping, storey separation, perspective/orthographic, original/clay plus day/overcast/evening/interior, exposure ±1.5, selected finish plaster/concrete/terracotta/timber/steel/glass, generated local reflection field and optional opaque shadows.

**Boundary:** Browser is raster real-time preview, not path traced, calibrated daylight, automatic furniture, native material authoring, or technical section drawings.

## Decision rules
Record engine revision, device and before/after camera; keep metric model, storey and component identity and source material/opacity unchanged. Distinguish true solar geometry from stylized light, source materials from reversible preview finishes. Use color-space-aware PBR, controlled exposure, world/material appearance, budgets and original/licensed assets. Compare identical camera/resolution, measure p50/p95 frame time and resource use, validate clean view, clipping retained side, selection, undo/reset and disposal. Quality ladder: baseline interactive draft (stable picking, low-end fallback); high preview (bounded shadows, tested environment and same camera); client still (purpose-built camera and controlled capture size, approved textures and assets, no geometry invention); offline photorealism (validated GLB + separately approved local Blender/Cycles, sampling/denoising, linear/color-managed output). These are proposed release grades, not current rendering capabilities or performance claims. Local GLB plus approved Blender/Cycles is an optional higher-fidelity workflow, not installed or promised. Preserve the current distinct IFC shadow limits (1500 parts, 350000 triangles, model diagonal 200 m and map size <=1024) unless new measured budgets justify a change; shadows pause when clipping or storeys are separated. Source renderer supports a generated 128×64 reflection field, not an HDRI asset.

## Implementation entry points
- `js/viewer3d.js`
- `js/renderprofiles.js`
- `js/concept-render-profiles.js`
- `js/concept-surface-renderer.js`
- `js/ifc-presentation.js`
- `js/ifc-render-studio.js`
- `js/ifc-studio-renderer.js`
- `js/ifc-viewer.js`
- `js/ifc-review-viewport.js`
- `js/ifc-review-visual-model.js`

Read existing specialised skills before modifying their responsibilities: `architectural-rendering`, `precision-vector-drawing`. The belt routes to them, not duplicates or overrides them.

## Acceptance gates
- Same-camera baseline vs proposed frame, visually inspect exposure, glass, shadows, orientation and asset provenance.
- Record GPU/render budgets, frame p50/p95, draw calls, memory proxy and capture size; draft fallback, repeated resource cleanup.
- Framebuffer/picking check for clipping, explode and source identity; verify reset and 3D/sheet export unchanged.

Relevant existing test scripts: `npm run test:bim`, `npm run test:ifc-presentation`, `npm run test:ifc-render-studio`, `npm run test:ifc-navigation`, `npm run test:concept-render`. These are baseline regression hooks; they are not a substitute for the new acceptance cases or a claim that every capability already has independent testing.

## Future opportunity
- Build on opt-in local Studio surfaces and reflection field: real WebGL same-camera and representative-device testing, texture/export validation, approved local high-fidelity workflow and cinematic camera paths. Studio maps are not manufacturer textures, and classic GLB does not include them.

## Research pointers
- [Three.js MeshStandardMaterial](https://threejs.org/docs/pages/MeshStandardMaterial.html): Official online docs; match vendored r160 before implementation
- [Physically Based Rendering, 4th ed.](https://pbr-book.org/): Author/official book site; bibliographic discovery, no extracted text; path tracing and light transport
- [Blender Cycles sampling](https://docs.blender.org/manual/en/latest/render/cycles/render_settings/sampling.html): Official offline-render guidance; check installed version
- [cesartevisual/threejs-skills](https://github.com/cesartevisual/threejs-skills): Community skill catalog reference; MIT license file inspected; no installation
- [Real-Time Rendering, 4th ed.](https://www.realtimerendering.com/): Book resource; catalog only; interactive graphics and render algorithms
- [Khronos glTF format](https://github.com/KhronosGroup/glTF): Official interchange specification; verify extension support
- [Blender MCP skill candidate](https://github.com/ildargiv/blender-mcp-skill): MIT skill license inspected; executes Blender Python and exposes optional services; NOT selected/installed

## Milestone 018 — rendering-first handoff
See docs/rendering-priority-roadmap.md and docs/rendering-handoff-validation.md. Preserve shared shell geometry: Classic GLB remains separate; explicit textured shell includes original PBR maps and complete concept ceiling; excludes site, guides, services, parking, IFC and lights. Blender import of synthetic data verifies bounds, opening and maps but is not runtime browser proof. Use the desktop benchmark before adding heavier effects; CPU, frame-start cadence and optional GPU query elapsed times remain distinct; no GPU result when absent/disjoint.

## Milestone 019 — offline scene studio
Separate source-bound visualization scenes: whole-wall appearance (not per face or a room material schedule), floor, ceiling, frames, alpha glazing, explicitly positioned original stylized objects (up to 40), up to four authored still camera/mood recipes. Render only from self-contained local scene GLB; source hash and roles, original geometry unchanged, no source IFC or ordinary viewport staging. Blender recipe creates illustrative sky/light/backdrop only, not terrain or calibrated sunlight. Audit source vertex/normal/index buffers and transforms, PBR color spaces and placement independently. Do not claim real-time GPU performance; desktop gate remains.

## Milestone 020 — local source-bound cinematics
Use saved scene cameras, matching lighting per eased clip, intentional hard cuts, 24 fps and bounded frame budget. Conservative wall and ceiling envelopes block traversal through openings; inspect staging, actual pixels and framing. Local Cycles and independent FFmpeg/ffprobe verification, not browser/GPU evidence. See docs/cinematic-walkthrough-validation.md.
