# 013 — Concept architectural render studio

**Branch:** 013-concept-render-studio | **Date:** 2026-12-31

## Outcome
Add an optional higher-fidelity real-time concept presentation look using original local procedural materials and controlled reflection/lighting, without changing plan geometry, openings, camera, IFC data or existing classic rendering/export.

## Requirements
- Classic default; opt-in Studio surfaces, reversible without geometry rebuild/camera reset. User-selectable exposure compensation (±1.5 EV), reset; existing five solar/mood presets, quality controls and clean view remain.
- Original deterministic, tileable material albedo and normal maps for all existing wall/floor finishes; sRGB base color, linear data normal, appropriate scalar roughness/metalness. Physically dimensioned repeated UVs across split wall spans, floor and box sides; no displacement, fake openings or changed geometry. Fixed power-of-two bounded map resolution and ownership/disposal.
- Generated local, non-photographic environment using existing IFC light field and Three r160 PMREM; reversible fallback if unsupported, no external images or texture/model upload. Studio frame/glass shading better specified while preserving glass transparency and geometry. Geographic sun remains tied to selected site, season, solar time and north.
- Explicit upper bounds for high shadow map and model extent/mesh budget, no transparent casters; exposure changes and mode changes do not refit camera. CPU render-call timing samples and renderer stats reported with scope; no claim of GPU timing or path tracing.
- Existing PNG capture and concept GLB remain; GLB stays classic materials (no Studio-only maps/env) until textured export separately validated. No new app dependency, paid service or external tools.
- Test pure profiles, texture bytes/seam periodicity, metric UVs actual vendored Three BoxGeometry, material restoration and resource disposal via CPU-side Three tests; add local browser pixel, same-camera, capture/GLB and quality regression script. If browser missing, keep candidate isolated and disclose. Full regression suite passes before commit.

## Non-goals
Path tracing, calibrated light-energy study, actual materials/manufacturer specs, imported IFC modifications, change to plan/BIM geometry, external render provider, automatic furnishing, recorded video, live deployment or unverified photorealistic claims.
