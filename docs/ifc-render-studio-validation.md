# Milestone 006 — IFC architectural rendering studio

## Workflow

Export → **Open IFC 3D** → **Render studio**. The existing source-color view remains the starting point.

1. Choose Original, Daylight, Overcast, Evening or Interior mood. All new lighting directions are fixed in the local viewer coordinate frame, not a location, north orientation, sun position, or measured lux simulation. Exposure adjusts between −1.5 and +1.5 EV (a power-of-two exposure multiplier).
2. Select an IFC element and choose a finish: plaster tone, concrete tone, terracotta tone, timber tone, steel finish, or glass tint (source opacity). These are explicit **preview** overrides of sRGB color and PBR roughness/metalness on all the element's rendered parts. They are not automatically derived from IFC material associations, textured grain/brick/stone, physical glass refraction, or certified material definitions. The importer-supplied opacity, transparency and depth-write behavior stay unchanged. Select Source appearance to remove one override or Clear finishes to remove all; Clay studio masks overrides but preserves them for the Source colours style.
3. Optional Self-shadows: one directional PCF shadow map, 1,024 px or 512 px for supported lower device limits. Shadows are cast/received by opaque modeled meshes only; no invented scene stage, floor, landscape or fixtures. Only existing visible opaque geometry participates. Shadow camera fits the full source model rather than the current viewpoint. Pause while using section planes or nonzero storey separation; also pause if the model exceeds 1,500 mesh parts, 350,000 triangles or 200 m bounding diagonal, or device limit below 512 px. Cache the map until model visibility/light state changes. Bias scales with shadow texel footprint, capped at 75 mm, to reduce self-shadow striping; aliasing and contact gaps may still occur. Toggle off when fidelity/performance is inadequate.
4. Download PNG from the main IFC toolbar, even with presentation tools collapsed; previous 2× dimension/pixel/device caps and no selection highlight remain. Render studio reset is independent of the section/explode/camera reset. All visual overrides and lights are session-only; close/reopen resets them.

The reflection light field is original procedural data: 128×64 linear RGB(A) with broad directional lobes, prefiltered with vendored Three.js r160 PMREM for roughness-dependent specular reflections. No external textures, cloud request, dependency or high-range measured HDR sky. It is not shown as invented scenery. Original lighting applies reflection fill only to explicitly overridden elements; new moods use reflection fill on the model. If generation throws, direct lighting remains available and the status reports reflection fallback. The small environment and shadow map are retained in the viewer session and disposed on close.

## Verification

- Seven Node regression suites and JavaScript/Python syntax checks. New pure tests cover mood/finish settings, exposure clamp, shadow budget and fit, reflection data repeatability, and UI IDs.
- Actual Chromium 158.0.8127.0 / SwiftShader browser checks with the original independent IFC4 fixture and reviewed public Revit 2021 IFC2X3 (115 rendered elements, 14,660 triangles, two storeys). Source property and quantity coverage remained unchanged (3/5 and 0/115, respectively). Original plan save, filter/selection, clipping, explosion, mobile layout, CSV, existing concept Studio PNG and IFC capture all passed; no observed external requests, failed HTTP responses or page errors.
- Direct software-WebGL test with an original three-box model at one fixed top camera. Captured PNG pixels confirm actual mood differences, exposure change, darkened pixels from opaque mesh self-shadows, and explicit finish changes. Verify the transparent box retains its 0.4 opacity and never casts or receives shadow. Clay suppresses finish and switching back restores it. Toggle sections/explosion, assert shadow pause/resume, then reset: source color, roughness, metalness, environment intensity, opacity, transparency, depth-write and source matrices exactly restored; pixel comparison verifies restored original view.
- Screenshot of the Revit example reviewed: visible structural cast shadows; increased shadow bias after review to reduce planar stripe artefacts. Fixed 1,024 px map still has finite detail. PNG export includes only the local viewport, not the controls.
- See [recorded browser evidence](ifc-evidence/render-studio-browser.json). Five warmed submit/render+gl.finish timings on the tiny scene are diagnostic only, not measured full GPU/interactive p95, memory use, or hardware speed. No desktop round trip, broad GPU/device benchmark, texture-library rights review, or full security audit was completed.

## Reproduce

```sh
npm ci --ignore-scripts
npm test
# Run npm run dev, then:
python scripts/test-ifc-browser.py --port 7100 --executable /path/to/chromium --software-webgl
# Optional: --revit-example /path/to/reviewed-example.ifc --screenshot /tmp/studio.png
```

Public sample provenance and prior independent geometry/property comparison: [milestone 004](ifc-intelligence-validation.md). The external source model is not redistributed. This release is a local architectural raster preview, not path tracing, photorealistic physically calibrated shading, a full BIM authoring workflow, measured daylight, or construction documents. Next milestone: locally composed presentation sheets with labeled schematic viewport images, project/revision information and scale caveats. Exact section caps/linework, texture mapping, calibrated glass/materials and true Archicad/Revit exchange remain open.
