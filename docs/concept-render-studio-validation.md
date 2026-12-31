# 013 — Concept Render Studio release candidate

Baseline: `a499802aa5d230a26ddd0df656c9cd394112d0fe` (native-vector-reference). Isolated engineering milestone; no main merge or deployment.

## Rendering capability and resources
- Reversible optional Studio look; Classic remains default. Same project walls, hosted openings, positions, faces, indices, camera and BIM data; metric UV assignment from existing box vertex positions/normals. Period per finish in metres; wall-span offsets preserve the pattern across opening splits, floor uses local world axes. No displacement or added architecture.
- Nine original procedural finish recipes: white paint, plaster, brick, wall concrete, timber, oak, porcelain-like tile, floor concrete, carpet. Each uses 256×256 tileable base-color RGBA (sRGB) plus tangent-space normal RGBA data (no color space), appropriate scalar roughness/metalness and no asset downloads. At most four active surface textures (1 MiB base pixels total, plus bounded mipmaps), up to 4× anisotropy subject to device. Inspect swatches as unlit texture samples, not a full 3D scene. Colors/roughness/relief are visual approximations, not measured product specifications.
- Existing original 128×64 linear light field converted to an independent local PMREM render target; no photographic HDRI. Optional reflection/texture fallback, palette restored, replaced resources disposed, cache detached before scene rebuild. Frame finish adjusts roughness/metalness; glass tint/roughness adjusted without changing opacity, depth-write, side or shape; no ray-traced refraction.
- All five existing moods retain the solar latitude/season/time/north position. Studio mood changes the hemisphere colors and reflection intensity; night is an artistic mode (direct sun off, max 16 visible existing named-room lights). Exposure is ±1.5 EV, plain preview settings saved and reset; no calibrated radiometry. Classic high-quality shadow fitting is also now conservative rather than the previous unbounded extent. Shadow policy: ≤1,500 scene mesh parts, ≤350,000 triangles, ≤200 m bound diagonal, ≤2,048 map size and device maxima; disabled if direct sun off or draft; static depth map refreshed on environment/geometry changes. Transparent window meshes remain non-casters. Live framebuffer cap 8 MP; PNG cap 16 MP and device side bound. No full GPU benchmarks.
- Setup export contains local camera, mood/quality, exposure, resource status and solar orientation; no external submission. Status measures last CPU render-call times (120 sample cap, p50/p95) and reported draw/triangle counts, not GPU frame duration. No promise of a particular frame rate.
- Actual PNG/sheets use active view; source GLB retains classic wall/floor/frame/glass material palette with no Studio-only maps, not a textured high-fidelity handoff. No new dependencies. Read-only Three.js docs used: [MeshStandardMaterial](https://threejs.org/docs/pages/MeshStandardMaterial.html), [color management](https://threejs.org/manual/pages/color-management.html), [Texture](https://threejs.org/docs/pages/Texture). Implementation targets the existing vendored **r160**, not the latest API.

## Evidence and remaining gates

- RED: first tests failed because the new profile module was absent. After implementation six new tests pass: all nine deterministic distinct periodic textures, metric UV continuity and unchanged actual r160 position/normal/index buffers, validated controls and live/shadow budgets, actual Three DataTexture color spaces/repeat/filter/anisotropy/cache/disposal, frame/glass transparency invariants, real vendored GLTFExporter binary output on a CPU-only synthetic box with source bounds and classic PBR palette, no texture references, and unchanged live Studio material. The GLB test uses a binary-only test FileReader shim; not a live browser export or independent Blender import.
- Generated actual original unlit albedo swatches for all nine finishes, visually inspected and refined timber grain. These are not proof of shader/lighting realism.
- Full `npm test` exit 0: all 15 suites (11 original applications, 10 precision tests, 9 skill-belt checks, 7 native vector tests, 6 Studio checks). Existing npm proxy and Node module-type warnings remain. No package-lock change.
- Browser attempt: Playwright launches `/usr/bin/chromium` but the linked target `/usr/lib/chromium/chromium` is missing, exit 127, no page opened. Actual WebGL/PMREM pixels, same-camera baseline/restore, shadow/texture appearance, quality, repeated capture/GLB and saved-state UI lifecycle, mobile and real GPU timing are **unverified**. The checked-in browser test is ready to execute when Chromium is available. No unapproved installation or claim of photorealistic output.
- Keep Classic as default, opt-in Studio on this candidate branch. Previous native-vector browser gate remains outstanding. Before promotion, restore a reviewed browser and run both browser acceptance scripts, existing sheets/IFC workflows, compare same-camera screenshots visually, exercise hardware GPU/context loss and assess quality/performance. Then evaluate textured GLB and local offline-render workflow.

## Reproduction

```sh
npm run test:concept-render
npm test
# With a reviewed local Chromium binary and existing Playwright/Pillow:
node scripts/dev.js --port 7100
# separate terminal
python3 scripts/test-concept-render-browser.py --port 7100 --executable /path/to/chromium --output /tmp/archistudio-concept-render
```
