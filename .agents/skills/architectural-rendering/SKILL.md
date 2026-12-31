---
name: architectural-rendering
description: Improve geometry-faithful architectural presentations with measured Three.js lighting/materials, framing, clean view and bounded local rendering.
---

# Architectural rendering

Use the toolbox cinematic-game-rendering skill as a method reference, plus production-performance-gate. Confirm actual engine revision (currently vendored Three.js r160 WebGL) before using examples; do not blindly install WebGPU-only recipes. Keep original model geometry, dimensions, orientation and camera consistent for comparisons.

1. Capture a baseline on a permitted synthetic project. Set target aspect ratio, resolution and device. Review daylight, overcast, evening and interior; avoid invented openings, storeys, furnishings or landscaping.
2. Separate schematic guides from presentation output; do not silently remove model elements or change BIM exports. Use physically plausible materials, glazing, frames and light colors; identify conceptual details and avoid claiming path tracing or global illumination for a raster viewport.
3. Preserve true sun position and distinguish mood presets from a measured daylight study. Prefer modest materials/shadows and intentional exposure before postprocessing; map textures in correct color spaces. Maintain existing draft fallback and low-end performance.
4. Compare the same camera before/after. Measure frame timing p50/p95, draw calls, textures, shadow map cost, GPU limit, screenshot resolution and memory. Cap capture size, restore renderer state, dispose scene-owned resources, and test repeated captures and view transitions.
5. For IFC presentation views keep source mesh identity, bounds, matrices, colors and published quantities separate from display-only clipping and exploding. Use existing IFC storey assignments; leave unassigned elements in place. Test real framebuffer pixels and picking against each retained side, exact restoration, orthographic fit, and bounded PNG capture. Label uncapped cuts and preview-only styles.
6. For IFC render presets, distinguish artistic local lighting from geographic solar studies. Apply PBR finish overrides explicitly per selected element; preserve source opacity, material provenance and geometry. Use bounded original local reflection data, not unreviewed external textures; test same-camera pixel differences and exact reset. Shadow maps must have geometry/size budgets, avoid transparent casters, pause under cuts and explode, update on visibility/light changes and dispose on close. Review planar shadow bias artifacts before release.
7. Export geometry-faithful GLB for local Blender/Cycles when higher fidelity is required; test units and imported materials. Do not upload confidential plans to cloud AI or use paid renderers without permission. Record asset rights and all model assumptions.

8. For presentation PDFs retain captured model/view provenance and revision snapshots; explicitly mark viewport images NTS, even orthographic views. Use exact ISO paper dimensions, fit without distortion, and vector model metres for fixed-scale concept plans only. Reject provisional calibration, invalid hosted openings or a plan that cannot fit at the requested scale. Test actual PDF page dimensions and physical opening widths independently of the compositor, inspect every representative rendered page, retain published quantities with coverage, and avoid claiming construction-grade sections or coordinated BIM authoring.

Skill search references: https://www.skills.sh/cesartevisual/threejs-skills/threejs-materials ; https://www.skills.sh/cesartevisual/threejs-skills/threejs-lighting ; https://www.skills.sh/cesartevisual/threejs-skills/threejs-performance ; https://threejs.org/docs/ ; https://docs.blender.org/manual/en/latest/render/cycles/ . Read the local project notes and match examples to the actual engine. No third-party skill scripts installed.

## Diagnostic coordination rendering
- Use actual bounded IFC geometry; diagnostic revision colors are indicators, not physical materials or proven additions/deletions. Linked views require a confirmed common frame. Capture real framebuffer pixels, retain the source-coordinate camera and never alter source mesh transforms. Dispose GPU resources on review reset.

## Clash coordination evidence
- Highlight actual selected source meshes distinctly and preserve source matrices. Capture both components in source-coordinate viewpoints, label archived screenshots NTS, and verify PDF source fingerprint, measurements, issue status, page size and actual image placement. Do not invent penetration or clearance values from presentation geometry.

## Concept Studio surface foundation (milestone 013)
- Use the reversible Classic / Studio look, metric UVs per surface, original local albedo sRGB and non-color normal data, no displacement; shared model geometry, camera and BIM unchanged. Cap two active surface pairs at 256×256 and release replaced maps. Local PMREM light field is synthetic, not measured HDRI. Frame and glass preview adjustments preserve opacity and geometry.
- Concept shadow budget is distinct from IFC: 1500 scene mesh parts, 350000 triangles, 200 m diagonal, 2048 px maximum; live pixel budget 8 MP and capture 16 MP, both device-bound. Count CPU render-call timing as CPU, never representative GPU performance. Studio modes, WebGL pixels, shadow appearance and context restoration remain browser acceptance gates.
- Standard GLB deliberately exports the classic palette; Studio-only maps/reflections are view state. Read the local render setup report, preserve camera and exact project, and require a separate verified textured GLB / offline workflow before claiming visual interchange.

## Textured shell / desktop QA (milestone 018)
- Use explicit textured architectural shell export: shared positions, indices, metric UVs and hosted opening mesh logic, detached original procedural PBR maps bundled in GLB, concept ceiling included independent of orbit mode. Classic export stays unchanged in scope; textured shell excludes room guides, site, services, parking, source IFC and environment/lights. Do not claim physical glazing or calibrated daylight.
- Independently import on approved local Blender and verify dimensions, texture slots/color spaces, transparent alpha, openings and scope; render actual image, inspect it. GPU query evidence is optional/disjoint-aware and separate from CPU time and frame-start cadence. Record actual GPU/driver and use same cameras on synthetic small/medium models. No new dependency, no automated client upload.
- Rendering work follows docs/rendering-priority-roadmap.md; technical demo images are not premium client deliverables.

## Original visualization scene workspace (019)
- Distinguish whole-wall color/PBR variants and explicitly staged visual objects from actual architectural materials or equipment. Use source-bound saved state; stale scenes cannot apply to a changed shell. Preserve actual position/normal/index buffers, transforms and hosted openings. Original parametric furniture/plants are styling proxies only.
- Export a distinct self-contained scene GLB with source geometry hash, presentation roles, camera positions and artistic mood metadata; no arbitrary scripts, external asset links, or scene authoring expense. Verify imported source/stage counts, map color spaces and actual local still frames. Keep existing live preview/ordinary exports intact; browser/GPU acceptance remains outstanding.

## Milestone 020 local cinematics
Author two verified saved cameras per clip; use a deliberate cut rather than crossing the conservative wall/ceiling envelope. Screen source and scene binding; preserve exact geometry and separately review staging/occlusion. Local Cycles PNG frames and FFmpeg MP4 must be independently probed for 24 fps, actual frame count, duration and decode. No generated soundtrack, cloud upload, clearance certification or browser/GPU claim.
