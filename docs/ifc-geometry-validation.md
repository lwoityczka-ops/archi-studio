# Native IFC geometry and independent exporter validation

2026-12-30. Scope: synthetic IFC4 concept model, not certification or a verified proprietary application round-trip.

## Local usage

1. Run `npm ci --ignore-scripts` (exact web-ifc release in lock, one-time online setup), then `npm run dev`. Keep the local server on loopback.
2. Export ribbon → **Open IFC 3D** → choose an IFC STEP model. The file is read locally, processed in a dedicated worker, rendered from its real triangulated geometry, never uploaded or stored in the editable project. Fit, orbit, zoom, choose a geometry element or class/name/ID via the selector. Closing removes meshes/materials and the WebGL context, and cancels a running worker.
3. Use **Inspect IFC** separately for metadata inventory or **BIM .ifc** for export of the supported editable concept. Imported IFC is not an editable native BIM project, nor an IFC round-trip writer. Web-ifc reads IFC2X3, IFC4, IFC4X3 (supported engine schema families; only IFC4 synthetic files verified here); incompatible schema aliases are rejected. Opening solids/space proxy volumes are not rendered. No promise of complete geometry on complex BREP, curved elements or other vendor exports.
4. Limits: 16 MiB, 250k STEP records, 5000 mesh parts, 1.5M vertices, 2M triangles, 60s worker timeout. The engine memory reservation setting is not a hard process limit. Model size, geometry count, finite matrices/vertices and indices are checked; partial preview counts are explicit. Never use confidential or untrusted files for public tests.

## Dependencies and security review

- [That Open web-ifc](https://github.com/ThatOpen/engine_web-ifc) npm release `0.0.81`, MPL-2.0; metadata matched package name, repository, version, licence, and no runtime dependencies. Downloaded tarball integrity matched registry metadata: `sha512-1RV6EGpny6im7USgSXMn0HYavy4VCNZCp9UV+zfy1xffku3OBLL5DxQR475HMgs1CCfMvxG41dqGtQYAkGS5lw==`. Installation used `--ignore-scripts`. Unmodified package assets kept outside version control; no CDN and no user account. Retain package licence/source notices. This is an identity/integrity/dependency review, not a full code/security or vulnerability audit.
- [IfcOpenShell](https://pypi.org/project/ifcopenshell/0.9.0.post1/) `0.9.0.post1`, LGPL-3.0-or-later, independent schema/EXPRESS and OpenCASCADE geometry validation. Official wheel metadata, safe archive names and hashes inspected; binaries and transitive wheels installed only in a disposable isolated environment. No deployment, desktop plug-in, commercial software, data transfer or paid service. The lock `scripts/requirements-ifc-linux-py312.txt` records the actual Linux CPython 3.12 environment (including pytest required by the EXPRESS validator). No claim of universal platform compatibility.

## Reproduce

```sh
npm ci --ignore-scripts
npm test
# Linux x86-64 Python 3.12: use independent validator in a separate virtualenv
python3.12 -m venv .ifc-validation-venv
.ifc-validation-venv/bin/python -m pip install --require-hashes --only-binary=:all: -r scripts/requirements-ifc-linux-py312.txt
node scripts/test-bim.mjs --fixture /tmp/archistudio-test.ifc
.ifc-validation-venv/bin/python scripts/validate-ifc-export.py /tmp/archistudio-test.ifc --write-mm /tmp/archistudio-test-mm.ifc
```

Optional browser regression (with a locally reviewed, installed Python Playwright and Chromium binary; start the server in another terminal):

```sh
node scripts/dev.js --port 7101
python scripts/test-ifc-browser.py --port 7101 --executable /path/to/chromium --software-webgl
```

For other supported platforms resolve/review compatible pinned wheels independently. The local validator asserts known geometry of the synthetic two-wall test fixture, not arbitrary client models. Use official `python -m ifcopenshell.validate model.ifc --rules` separately for a general schema check in an authorized local environment.

## Recorded results

- Node 24.24.0: existing research, BIM export/inspection and native geometry suites PASS. Web-ifc produced four elements / 84 triangles for both units, with bounds 6.10 × 2.70 × 4.10 m (Y-up local frame); rotated wall and opening-volume test passes. Oversized/non-STEP/budget rejection and post-failure cleanup tested.
- Independent IfcOpenShell validation PASS for both unit files: 0 schema/EXPRESS issues, correct hierarchy, containment, host/fill relationships and all four shape volumes and world-coordinate bounds. Full [machine-readable evidence](ifc-evidence/synthetic-validation.json). The exporter now supplies explicit 2D profile placement, eliminating web-ifc reference-token warnings seen with a valid optional omitted profile position.
- Browser headless SwiftShader smoke PASS with Chromium 158.0.8127.0: local worker and WASM opened both metre/mm models, rendered actual 3D canvas, fit and select worked, model closed/disposed, malformed file rejected, no page exceptions or external requests observed. Visual inspection confirmed two cut walls and source door/window conceptual fills. Expanded regression also passed mobile viewport, close/reopen, unchanged editable project and concept Studio PNG capture. Fixed stale loaded project name/thickness controls and rapid modal reopen cleanup. Hardware GPU speed and full browser/device matrix remain NOT TESTED.
- Real Archicad and Revit desktop version-specific exchange, proprietary native files, larger/multi-storey models from independent authoring packages, source material fidelity and full performance/security audit remain NOT TESTED. Do not merge or claim production BIM compatibility until relevant gates accepted.

## Follow-up 003

Published independent models (including a two-storey Revit 2021 IFC2X3 export and IFC4X3_ADD2) and storey navigation were tested in milestone 003. See [IFC navigation validation](ifc-navigation-validation.md). The original results and limitations above reflect milestone 002; actual desktop round-trip remains pending.
