# 012 — Native vector reference validation

Baseline: milestone 011 remote commit `cea40e691ba8411b59e34fee8610944dbd7be2b8`. This release candidate implements a separate analytic 2D reference, not a curved-wall editor or high-fidelity 3D renderer.

## Geometry and safety contract

- ASCII DXF model-space LINE, ARC, CIRCLE, LWPOLYLINE; ±Z planar OCS, zero elevation, no nonzero width/thickness; signed bulges, closed two-vertex paths and major arcs. LINE coordinates use WCS. Circular OCS reflection and bulge sign conversion preserve world geometry.
- Confirm unit headers or explicit supported override; store metric WCS relative to an original first accepted source anchor. View uses y-up-to-screen-y-down; independent origin, no assumed registration to a pre-existing model. SHA-256 source bytes and per-record ordinal/handle/layer/omission retained.
- Bounded length 8 MiB at file selection (also applies to legacy UI import), 240000 group pairs, 10000 entity records, 16000 edges, local coordinate/radius domain 100 km, source coordinate domain 1e12. Unsupported/filtered/invalid records have explicit reasons; budget or malformed stream rejects input safely. No automatic type inference, width/thickness or 3D projection. Legacy append/replace remains explicitly lossy.
- Cached analytic Path2D subpaths, snap vertices/ends/arc midpoint/circle quadrants; source-only visibility and removal; save/load validation, one-step undo of reference changes, old project absence resets reference. Separate source-frame export with new DXF handles; source handle lineage preserved in saved reference/inventory. No automatic export with walls, IFC/GLB or physical construction sheets.
- DXF reference export includes supported geometry and layers, not original CAD file styling, handles, annotation, blocks, object dictionaries or native BIM. Not desktop-vendor certified. New table handle and layer records pass independent audit.
- No new dependency or paid service. Browser fingerprint requires localhost/HTTPS secure context. No network upload.
- Autodesk DXF references consulted: [LWPOLYLINE](https://help.autodesk.com/cloudhelp/2024/ENU/AutoCAD-DXF/files/GUID-748FC305-F3F2-4F74-825A-61F04D757A50.htm), [ARC](https://help.autodesk.com/view/OARX/2026/ENU/?guid=GUID-0B14D8F1-0EBA-44BF-9108-57D8CE614BC8), [CIRCLE](https://help.autodesk.com/view/OARX/2026/ENU/?guid=GUID-8663262B-222C-414D-B133-4A8506A27C18), [OCS](https://help.autodesk.com/cloudhelp/2024/ENU/AutoCAD-DXF/files/GUID-D99F1509-E4E4-47A3-8691-92EA07DC88F5.htm).

## Evidence

1. RED: new test failed for absent implementation; after implementation the native suite passed all seven checks covering supported analytic primitives, far-origin mm, negative-Z, closure, source export, real path command sequence and y-axis transform, unit/filter behavior, invalid reference/unsupported input and entity budget.
2. Independent ezdxf 1.4.5 created a synthetic source and read the engine's exported DXF: six entities, source millimetres, source coordinates, true ARC/CIRCLE, original layer names, +Z/-Z points and signed bulges, closed polyline, two explicit omissions. The initial independent audit identified one layer-table handle repair. Fixed the table/entity handles and repeated validation: zero errors and zero repairs.
3. Browser acceptance script is checked in; attempted actual Playwright/Chromium launch, but the launcher points at a missing `/usr/lib/chromium/chromium` binary in this environment (no browser was launched). Therefore actual UI pixels, visibility, undo/migration, downloads, no-external-request check and browser performance remain unverified. Path command and transform tests are not real browser evidence. No unapproved package installation was performed.
4. All 14 npm test scripts (11 original application suites, 10 precision reference tests, 9 belt checks and 7 native tests) run under `npm test`. Historical npm proxy and Node module-type warnings remain. No live deployment.

## Reproduce

```sh
npm run test:native-cad
python3 scripts/validate-native-cad.py --output /tmp/native-vector-independent
npm test
# When a reviewed Chromium binary and existing Playwright/ezdxf are available:
node scripts/dev.js --port 7100
# separate terminal
python3 scripts/test-native-cad-browser.py --port 7100 --executable /path/to/chromium --output /tmp/native-vector-browser
```

Next gate: actual local UI test and registration/analytic editing; separately implement measured same-camera PBR/rendering foundation using the belt. No claim of path tracing, curved BIM walls or native Archicad/Revit desktop compatibility.
