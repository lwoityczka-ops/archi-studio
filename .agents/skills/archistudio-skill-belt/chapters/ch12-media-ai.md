# Chapter 12: Architectural AI visual enhancement and video production

## Current project capability
Geometry-aware render prompt from actual facts, local video pre-production master brief, timed shot list CSV and synchronized textual captions SRT, selected settings/audience/aspect/CTA.

**Boundary:** The preproduction tools create prompts and timed text, not generated video, recorded walkthrough, cloud AI integration or automatically photorealistic output. AI output is illustrative.

## Decision rules
Set purpose, audience, aspect, duration, locked source revision and camera facts. Keep geometry/openings/levels fixed and reject fabricated scenes; protect confidential addresses/models. Local PNG and GLB are independent. If future recording approved, choose fixed FPS/frames, stable camera path and source snapshots, verify no geometry drift, encode locally using reviewed encoder, check duration/format/caption sync. Never bundle unlicensed music, voices/assets or upload to paid provider by default. Label AI output as visualization only.

## Implementation entry points
- `js/videogen.js`
- `js/exporters.js`
- `js/viewer3d.js`
- `js/app.js`

Read existing specialised skills before modifying their responsibilities: `architectural-rendering`, `precision-vector-drawing`. The belt routes to them, not duplicates or overrides them.

## Acceptance gates
- Timed shot sums and non-overlapping SRT, correct aspect/objective, stale package disabled when settings change; source facts and omissions.
- Privacy/rights gate; render and video claim states explicit, user-reviewed geometry-faithful shots.
- Future video file requires actual playable media, verified frame rate/duration/codec, audio rights and final visual QA.

Relevant existing test scripts: `npm run test:research`, `npm run test:bim`. These are baseline regression hooks; they are not a substitute for the new acceptance cases or a claim that every capability already has independent testing.

## Future opportunity
- Local deterministic walkthrough capture, FFmpeg/Blender optional reviewed adapters and reference-locked storyboard, not cloud service by default.

## Research pointers
- [Physically Based Rendering, 4th ed.](https://pbr-book.org/): Author/official book site; bibliographic discovery, no extracted text; path tracing and light transport
- [Blender Cycles sampling](https://docs.blender.org/manual/en/latest/render/cycles/render_settings/sampling.html): Official offline-render guidance; check installed version
- [FFmpeg documentation](https://www.ffmpeg.org/ffmpeg-all.html): Optional local encoding evaluation; build/codec/license review, no install
- [Blender motion paths](https://docs.blender.org/manual/en/latest/animation/motion_paths.html): Reference for camera path, frame consistency; no installed integration

## Rendering-first milestone sequence
Cinematic walkthrough remains a future actual media deliverable, after measured interactive and offline rendering and professional visualization. No video file is implied by the GLB or still outputs. See docs/rendering-priority-roadmap.md; use locked camera keyframes, collision/obstruction checks, fixed FPS and local render/encode with explicit evidence.

## Milestone 020 — actual cinematic video handoff
The separate Walkthrough studio exports a source-bound camera recipe in the reviewed scene GLB. Local Blender renders every frame; the bounded encoder hashes and decodes the PNGs/MP4 and verifies rate, count, codec and silent playback. No automatic AI video, soundtrack or cloud upload. The original brief/timeline remains preproduction only.
