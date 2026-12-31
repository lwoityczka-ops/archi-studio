# Milestone 020 — cinematic walkthrough authoring and offline verification

## Scope and workflow
Visualize → **Scene studio**: explicitly author up to four camera views in plan metres X/Y and height Z, camera aim, focal length in mm and artistic mood/fill. Visualize → **Walkthrough studio**: create a sequence, select start/end viewpoints, enter an integer frame count (12–240 per clip), record and reorder up to four clips; total 480 frames at 24 fps (20 s). Repeating a camera creates a still hold; differing positions/aim/lens produce eased motion. For a change of lighting or movement through a wall, use a deliberate cut. The path is linearly interpolated spatially with smoothstep timing, including both endpoints; each clip begins on its own exact frame. No cross-fade or intermediate fly-through between clips. Record edits before downloading.

The entire normalized scene (including wall/ceiling appearance, staged objects, camera positions, plus canonical source) is the binding in the saved project. Replace the sequence explicitly after any change; stale sequence is retained but cannot export. The GLB contains the original scene recipe, its source hash and the new cinematic recipe with a normalized-scene SHA-256. These hashes provide traceability, not signatures. Ordinary scene and textured-shell exports are unchanged. The new sequence is not a geometric edit, IFC animation, source material, construction document or quantity.

### Screening and quality limits
Exact line-vs-oriented-envelope screening rejects approach within 0.15 m of modeled straight-wall volumes, conservatively blocking even hosted openings. Roof envelope includes the 2 m concept ceiling overhang and 0.05 m thickness. Camera height is at least 0.15 m and continuous horizontal aim must not pass through zero. This is deliberately restrictive, not full collision detection: no staged furniture/vegetation clash certification, near-plane clearance, door traversal, headroom, accessibility, structural or building-code findings. A camera can still be occluded by furniture or have unsuitable artistic composition. Review every clip. Same per-clip mood/fill avoids abrupt changes within a shot; hard cuts may switch lighting. No in-browser preview playback, audio, music, easing editor, spline path, complex camera rig or automatic tour. User-controlled local rendering may be expensive.

## Reproduce on an already-equipped desktop
No dependency changes, uploads or installs. Use only reviewed self-contained ArchiStudio GLBs and trusted local programs. Commands from repository root (use new paths; do not overwrite outputs):
```sh
node scripts/make-cinematic-example.mjs /path/to/synthetic-pavilion.astudio.json /path/to/job 48
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -t 8 --python scripts/render-visual-scene-blender.py -- /path/to/job/ArchiStudio-Pavilion-Walkthrough.glb /path/to/job/frames --cinematic --samples 16 --width 480 --height 270
python3 scripts/encode-cinematic.py /path/to/job/frames /path/to/job/ArchiStudio-Pavilion-Walkthrough.mp4 --expected /path/to/job/expected-frames.json
```
For a browser-authored cinematic GLB, use the same render/encode commands with the local download; omit `--expected` unless an independently generated pose plan is available. Select adequate samples/resolution within caps (up to 1280×720, 64 spp), even dimensions; output is not certified client quality. Renderer uses the already installed Blender 4.3.2 Cycles CPU, no denoiser (previous build lacks usable OIDN). The renderer verifies the local GLB budget, embedded PNGs and roles, validates recipe/camera/frame limits before import, then creates illustrative sky, ground and lighting, not a measured environment. Each actual rendered PNG is hashed and recorded; encoder checks all exact filenames, dimensions, hashes, time and poses when provided, runs FFmpeg, probes 24 fps/constant frame rate/frame count/H.264/yuv420p/no audio and decodes the entire result with errors fatal. It refuses to overwrite existing video or evidence.

## Acceptance gates
- Red: missing cinematic module before implementation. Five focused automated tests cover stale scene, save normalization, exact cuts/timing, rejection of wall/ceiling and unstable aim, bounds/limits, and real GLB recipe / mesh identity. Existing still runner also re-rendered one small still from the prior source-bound GLB.
- Independent raw-buffer comparison against the 018 textured shell checks the actual source positions, normals, indices, transforms and identity ancestors; verifies original staged-object positions/scales and embedded images.
- Actual local Cycles frames and silent MP4 are validated independently; review sample contact sheet for both exterior and interior.
- Browser acceptance script: `python scripts/test-cinematic-browser.py --port 7100 --executable PATH_TO_CHROMIUM --output /path/to/evidence` while local development server runs. Actual attempt blocked at browser launch: executable missing at `/usr/lib/chromium/chromium`. No claims of passing browser, desktop interaction, accessibility or hardware GPU performance. Keep 018 desktop checklist; then review scene, sequence authoring, save/reload, stale block, download, mobile wrapping, real browser-generated GLB and local rendered playback.
- No native Archicad/Revit exchange verification in this milestone. Main stays protected.

## Observed synthetic proof (31 December 2026)
Original fictional Garden Pavilion (not a copied building or client model); 19 staged assets, 35 unchanged source meshes, 203 staged meshes and eight embedded PNG textures. Independent saved-project canonical source and complete scene SHA-256 match the two GLB recipe fingerprints.

| Observation | Result |
|---|---|
| Blender / device | 4.3.2 Cycles CPU |
| Render | 480 × 270, 16 samples, no denoising |
| Actual separate rendered PNGs | 96 distinct hashes |
| Output | 24 fps, 4.000 seconds, H.264/yuv420p, silent |
| Cuts | frames 1 and 49 (0 s and 2 s) |
| Pose oracle | every JS pose, aim, lens, mood, clip and frame time matches independently reconstructed Python samples |
| FFmpeg/ffprobe | 7.1.6; actual decoded frame count and full decode passed |
| Render time | 231.80 s aggregate frame time on this CPU; not a benchmark |
| Source audit | raw geometry, transforms, source ancestors and visual placement verified |
| Visual inspection | six sampled frames inspected: exterior glide, then interior glide; visible low-sample grain (especially inside); concept-grade proxies, not client-ready photorealism |
| Browser | blocked before launch because Chromium executable missing |

[Video evidence](rendering-evidence/cinematic-video.json), [independent source audit](rendering-evidence/cinematic-source-audit.json). The actual MP4, contact sheet, editable synthetic project and cinematic GLB are separately delivered to the owner. No source project data in repository. The previous ordinary still renderer was also exercised successfully with a tiny 320 × 240 8-sample still. No new external runtime installed.
