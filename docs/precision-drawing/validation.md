# Milestone 010 — precision drawing skill validation

## Scope and result

A project-scoped development reference and runnable examples, not a new drawing engine. No change to app JS, IFC/BCF, imports/exports, browser UI or existing runtime dependencies. Based on milestone 009 commit `dcf473b9cb688a6cd0ee2a5922b15b274bb8fbf1`.

### Reproduce the actual Book-to-Skill workflow

Use a separate reviewed checkout of https://github.com/virgiliojr94/book-to-skill at revision `263b0dfa0409ebd077659d126eb2e7769aa338c5`. Its no-install plain-Markdown path was inspected before execution. No packages were installed for this tool. From the project root (substitute a verified local checkout and scratch workdir):

```sh
BOOK_SKILL_WORKDIR=/path/to/scratch python3 -I -S /path/to/book-to-skill/scripts/extract.py docs/precision-drawing/research-notes.md --mode technical --install-missing no
python3 -I -S /path/to/book-to-skill/tools/validate_skill.py --lens copilot .agents/skills/precision-vector-drawing/SKILL.md
python3 -I -S /path/to/book-to-skill/tools/ground_check.py .agents/skills/precision-vector-drawing --source /path/to/scratch/full_text.txt --grounding docs/precision-drawing/grounding.json
python3 -I -S /path/to/book-to-skill/tools/scan_generated_skill.py .agents/skills/precision-vector-drawing
npm run test:precision-skill
```

The pinned extractor reported 3 structural sections, 686 words in the original source, 914 estimated source tokens and no dropped images; no ToC (heading detection manually checked). The SHA-256 is verified by the checked-in test. Grounding manifest uses its reported consolidated line ranges. Source register was also scanned via temporary isolated copy under the scanner's covered chapters path (the standard scanner excludes arbitrary top-level Markdown). Format validation under both Copilot and Claude lenses passed with zero warnings; these lenses are not a proof of live Codex discovery. This is a project-local Agent Skills layout matching the repository convention. The grounding checker tests declared terms and ranges, not the truth of every statement.

No full copyrighted book was read or processed; only original notes and public reference links/catalogs. No remote book MCP, extra dependencies or purchases. Study of actual books requires lawfully sourced material and a suitable private/authorised output location.

## Application scenarios (reference skill, not product tests)

- RED exercise 1: independent agent without skill was asked to implement exact DXF curves/print under next-day deadline, unknown units and pressure to skip tests. It correctly proposed native geometry, unit confirmation and physical scale, but did not tie the plan to ArchiStudio's already implemented sheet gate, give a numerical chord-error budget, or specify source IDs/retained source transforms and loss register.
- RED exercise 2: independent no-skill follow-up with negative closing bulge, mirrored OCS and far origin. It correctly proposed semicircle and the negative-Z basis, preserved source geometry, declined false scale/BIM conversion and required focused tests. This is a strong baseline, not a fabricated failure.
- GREEN exercise: a fresh agent loaded the project-local skill and inspected the real project modules. It retrieved `parseDXF` limitations (fixed-angle chords/flattened bulges, OCS omission, unit code handling, segment cap, uncounted annotation omissions), explained the exact mirrored arc, gave sagitta-derived count and explicit physical printing invariants, and recommended reference-only NTS, per-entity loss reporting, source provenance, Spec Kit migration and one-step transactional undo. It flagged incomplete negative-Z, closed polyline, robust topology, per-source provenance and independent PDF/rollback test coverage.
- Refactor: added explicit z-aligned OCS reference calculation and test (initial test failed because helper was absent; then passed), mixed-source scale/provenance and two-vertex closed-loop guidance, original topology fixture/classification examples, and explicit omission inventory. No claim that topology, actual closure, transaction or native curve support is implemented.

The scenarios are two no-skill responses and one with-skill response, not statistically significant behavior measurement. The point is retrieval/application of project-specific knowledge, not an AI benchmark.

## Executable validation

- Initial test run missing reference module, then 7/7 tests passed.
- Added source fingerprint and actual baseline DXF/plan gate tests; 9/9 passed.
- Added independently expected negative-Z arc samples; observed missing helper failure; 10/10 after implementation.
- Test includes confirmed units, zero/invalid/ill-conditioned bulge, positive and negative semicircles, major arc, endpoint and midpoint, sagitta and budget overflow, scale math, local-origin precision, source fingerprint, skill structure, current DXF flattening and provisional fixed-scale rejection.
- `npm test` invokes prior 10 suites and new precision-skill suite. Existing pinned `web-ifc@0.0.81` installed with `npm ci --ignore-scripts --no-audit --no-fund`; package-lock unchanged. Node 24.24.0. Existing npm proxy and Node module-type warnings remain; no failed assertions.
- No source runtime changes; no actual new DXF reader/writer, stroke rendering, topology algorithm, general OCS transform, native arcs, associative dimensions or BIM reconstruction. Original helper is deliberately bounded and only demonstrates local planar formulas.
- Physical printer/ruler, browser and native Archicad/Revit desktop acceptance are still unperformed for future runtime geometry work.

## Next milestone proposal

1. Write Spec Kit spec for a separate native CAD reference layer (lines/arcs/circles/polycurves), persistent per-source unit/frame records and safe migration.
2. Implement import preview with analytic curves, supported OCS transforms, explicit loss register and source identity. Add independent DXF readback, overlap/intersection oracle and complexity budgets.
3. Integrate view/export and transactional authoring only after reference geometry is dependable. Keep it separate from semantic walls until reviewed conversions are supported.
4. Reuse existing 007 physical sheet guard; validate actual PDF path geometry and page size before enabling curved-vector printing; add browser and desktop acceptance.

For future geometry kernel dependencies, review maintenance, licenses, transitive dependencies, security and size; no automatic adoption.
