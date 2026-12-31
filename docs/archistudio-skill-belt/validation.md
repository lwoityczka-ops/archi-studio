# Milestone 011 — consolidated skill belt validation

## Scope

This is a project-local developer knowledge and routing baseline, not a new runtime engine or a deployment approval. The integration retains clash milestone commit `2a716151f08a8a3c2350ae6479d3386b7e36c54f` and precision milestone commit `f0e7995dd4e20367fbc8f55b18e1e3029509b3a7` as ordered merge parents. The application source, assets, UI and package lock are unchanged relative to the first parent.

## Source and extraction

The actual Book-to-Skill v2.2.0 plain-Markdown extraction used original research notes, with no dependency installation, at reviewed upstream revision `263b0dfa0409ebd077659d126eb2e7769aa338c5`. The extractor reported 14 structural sections, 2751 source words and 3668 estimated source tokens. The research corpus SHA-256 is `fd37c604acb84af70f7d2bd69d6ca185d590e49b7df417115da8b8cf508619e8`. The checked-in grounding manifest records consolidated line ranges and claims. Public manuals, sources, catalog metadata and candidate licenses were researched; no commercial books, proprietary models or external media were downloaded or converted.

Reproduce with a separately reviewed checkout and a scratch output directory:

```sh
BOOK_SKILL_WORKDIR=/path/to/scratch python3 -I -S /path/to/book-to-skill/scripts/extract.py docs/archistudio-skill-belt/research-notes.md --mode technical --install-missing no
python3 -I -S /path/to/book-to-skill/tools/validate_skill.py --lens copilot .agents/skills/archistudio-skill-belt/SKILL.md
python3 -I -S /path/to/book-to-skill/tools/validate_skill.py --lens claude .agents/skills/archistudio-skill-belt/SKILL.md
python3 -I -S /path/to/book-to-skill/tools/ground_check.py .agents/skills/archistudio-skill-belt --source /path/to/scratch/full_text.txt --grounding docs/archistudio-skill-belt/grounding.json
python3 -I -S /path/to/book-to-skill/tools/scan_generated_skill.py .agents/skills/archistudio-skill-belt
npm run test:skill-belt
npm test
```

Both format-validation lenses passed with zero warnings. Grounding and generated-skill scope scan passed; the source register was also scanned from an isolated temporary copy in the scanner's covered chapters directory. Heading/term grounding is not independent verification of every technical statement, and format validation is not evidence of automatic live agent discovery. The explicit repository instruction and deterministic CLI provide project-local discovery.

## Application exercise and boundaries

- Baseline: the independent no-belt agent proposed a useful general multi-disciplinary programme, but lacked direct project evidence distinguishing available features from future local video rendering, solid clash and swept-path/systems simulation. It acknowledged that limitation and correctly called for safety, privacy and professional verification.
- Post-belt independent agent exercise: **not completed** because that agent reached its usage limit. Do not treat the baseline or the following manual exercise as proof of independent post-belt agent improvement. Hold this review as an outstanding skill acceptance gate.
- Manual cross-lane exercise: combine photorealistic rendering, north and terrain, parking optimisation, schematic electrical and drainage, clash coordination, video package and scaled PDF. The local router returned CAD, rendering, site-solar, building-services, parking, BIM exchange, revision review, coordination, documentation, media, research and production. Lookup of `ifcLighting` plus `btnIFCClashRun` returned rendering, BIM, revision, coordination and production. These are routing and manual source consistency checks, not a completed architectural design.
- Confirmed actual source limits: `js/ifc-clash-geometry.js` explicitly states surface intersection/contact/proximity only, not depth or clash-free certification; `js/ifc-render-studio.js` uses bounded exposure/shadow checks; `js/solar.js` uses solar time and approximate calculations; `js/videogen.js` builds a production brief and textual SRT/shot list, not encoded film. Keep statutory, physical, geometric and media validation separate from visual polish.

## Executable results

- 14 engineering lanes, 44/44 current application JS modules, 179/179 statically named buttons/selects, 30 feature groups and 40 source/discovery references. Dynamic controls and other inputs are covered by module/feature context; these counts are not end-to-end UI execution.
- New belt tests: intentionally failing completeness, route and repository-instruction checks during development; final 9/9 pass, including negative cases for cycles, unknown sources, unsafe paths, duplicate controls and malformed manifests.
- Full `npm test`: exit 0. All 11 inherited application suites, 10/10 inherited precision-reference tests and 9/9 new skill-belt tests passed. Existing npm proxy-config and Node module-type warnings remain. No runtime dependencies added.
- No new renderer, analytic CAD editor, native Archicad/Revit adapter, physical code certification, independent desktop interchange, browser GPU/device benchmark, physical print test or encoded-video output is claimed. These belong to future Spec Kit implementation and verification milestones.
- External tools remain read-only research candidates. No paid services or unreviewed third-party installation.

Future completion: repeat the independent post-belt scenario with a fresh reviewer, remediate findings, maintain route coverage on each change, and execute the linked roadmap feature-by-feature against measured acceptance criteria. Keep the installation and deployment gates separate.
