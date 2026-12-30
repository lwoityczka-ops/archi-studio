# Milestone 003 — IFC spatial navigation and independent model comparison

## User workflow

From Export → **Open IFC 3D**, open an IFC STEP file locally. Filter by storey and IFC class, select an element, hide or isolate it, fit visible geometry, and use **Show all** to reset. The count always describes rendered elements, not all IFC records. Selection lists and picking omit hidden meshes; selecting a different storey or class exits isolation but preserves explicitly hidden elements. Selection details show source identity and resolved primary storey.

Storeys are resolved through explicit IfcRelContainedInSpatialStructure, IfcRelAggregates and IfcRelNests links. No elevation guessing, secondary spatial references or invented floor labels. Missing/conflicting/cyclic/over-depth paths are unassigned. An element assigned at building or site level may be legitimately unassigned to a storey; use All storeys or Unassigned to inspect it. Depth limit 256, relationship-edge budget 500,000, all earlier file/mesh/worker limits retained. Filters do not edit or export the IFC model. Better fit framing is calculated from visible bounding-box corners, and preview lighting uses tone mapping to reduce clipped highlights. This is not physically accurate material or lighting simulation.

## External evidence (read-only tests)

The following published example files were retrieved from the listed revisions and checked against upstream Git blob SHA and recorded SHA-256. They were used locally only; **no third-party IFC model is included in this repository**. The buildingSMART dataset is CC BY 4.0 ([license](https://github.com/buildingSMART/Certification-datasets/blob/5030f652e85d3e679b392fcb38bfa3328d6d9f79/LICENSE)). The other examples are from the named public project test/example trees; no assertion of separate model redistribution rights.

| Local test filename | Provenance (file header for authoring application) | Git blob |
|---|---|---|
| cert-ifc2x3.ifc | [buildingSMART Certification-datasets / IFC 2x3 architecture](https://github.com/buildingSMART/Certification-datasets/blob/5030f652e85d3e679b392fcb38bfa3328d6d9f79/IFC%202.3.0.1%20%28IFC%202x3%20TC1%29/Simple-Scene/Building-Architecture.ifc), SketchUp 2026 IFC manager 5.6.0 | 07f1b8014e74b950037f53a0547ded51b435953f |
| cert-ifc4.ifc | [buildingSMART Certification-datasets / IFC4 architecture](https://github.com/buildingSMART/Certification-datasets/blob/5030f652e85d3e679b392fcb38bfa3328d6d9f79/IFC%204.0.2.1%20%28IFC%204%20ADD2%20TC1%29/Simple-Scene/Building-Architecture.ifc), same authoring application | ad4090b7fbdf7ab640e6bc66d3c66c086e9dc9dd |
| cert-ifc4x3.ifc | [buildingSMART Certification-datasets / IFC4.3 ADD2 architecture](https://github.com/buildingSMART/Certification-datasets/blob/5030f652e85d3e679b392fcb38bfa3328d6d9f79/IFC%204.3.2.0%20%28IFC%204.3%20ADD2%29/Simple-Scene/Building-Architecture.ifc), same authoring application | 5b3509f37ca99ae1e889c9b10b0d79b809557f80 |
| bonsai-basic.ifc | [IfcOpenShell / Bonsai basic test](https://github.com/IfcOpenShell/IfcOpenShell/blob/8e1c2f0978f46f0891bad9b3e439f1aea71358dc/src/bonsai/test/files/basic.ifc), Bonsai/IfcOpenShell | d613dcee468ad0d65407649e77218432bdbaf3cc |
| webifc-example.ifc | [That Open web-ifc / example.ifc](https://github.com/ThatOpen/engine_web-ifc/blob/ea415349bef8f23ea2c8bf833f24d2a8d84ef5b1/examples/example.ifc), IFC2X3 exported by Revit 2021 per its IFC header. A published file, not a live Revit round-trip. | 55a27807218b3d9076fd9be09dd51d4b7279df4a |

The original synthetic `examples/openbim-navigation.ifc` was authored independently of the ArchiStudio exporter via IfcOpenShell API (script included). Two storeys, five geometry elements including an assembly child, space-contained element and site-level unassigned element. The fixture regenerates byte-identically and passes schema/EXPRESS validation (zero issues).

## Results

[Machine-readable comparison](ifc-evidence/navigation-comparison.json): web-ifc 0.0.81 vs IfcOpenShell 0.9.0.post1 world-coordinate geometry (dimensions in X, height, Z). Identity matches by source STEP ID, per-element bounding extent errors measured in metres (not surface or volume equality), primary storey assignment compared independently using IfcOpenShell utility. The full published examples were not independently EXPRESS-certified. Three versions of the same buildingSMART scene are distinct files, not three distinct buildings.

| Dataset | IFC schema | Rendered / independently shaped | Triangles | Storey distribution | Unassigned |
|---|---|---:|---:|---|---:|
| Synthetic navigation | IFC4 | 5 / 5 | 60 | 1 / 3 | 1 |
| Bonsai basic | IFC4 | 3 / 3 | 36 | 1 / 2 | 0 |
| buildingSMART 2x3 | IFC2X3 | 12 / 12 | 1,130 | 6 | 6 |
| buildingSMART 4 | IFC4 | 12 / 12 | 1,127 | 6 | 6 |
| buildingSMART 4.3 | IFC4X3_ADD2 | 12 / 12 | 1,127 | 6 | 6 |
| Revit source example | IFC2X3 | 115 / 115 | 14,660 | 46 / 69 | 0 |

Total 159 matched shape IDs across six files, zero missing represented IfcElements, zero shape-ID disagreements or independent shape exceptions, zero storey disagreements, no per-element extent difference over 1 cm; largest difference approximately 0.105 mm on the Revit source example. The IFC4 and IFC4.3 samples include a rendered IfcSpatialZone (not an IfcElement); counted in both engines. IFC4X3_ADD2 was previously rejected by ArchiStudio's allowlist despite opening in web-ifc; exact schema added, arbitrary incompatible aliases still disabled.

Live headless Chromium 158.0.8127.0 / SwiftShader: native synthetic/metres/mm and Revit example preview, storey/class filters, hide, isolate, reset, no-visible states, selection, fit, mobile dialog bounds, reopen, malformed input, unchanged saved project, Studio PNG and no observed page exceptions or external requests all passed. Screenshot reviewed locally; no external model image committed. No new production dependencies; reused the reviewed pinned WASM package and independent Python lock, temporary pinned Chromium from milestone 002.

## Reproduce

```sh
npm ci --ignore-scripts
npm test
# Use the reviewed isolated Linux Python 3.12 validator environment described in milestone 002.
python scripts/generate-ifc-navigation-fixture.py /tmp/openbim-navigation.ifc
python -m ifcopenshell.validate examples/openbim-navigation.ifc --rules
python scripts/compare-ifc-engines.py --strict examples/openbim-navigation.ifc
# Optionally pass individually obtained, hash-verified public IFC example paths to compare:
python scripts/compare-ifc-engines.py --strict /path/to/reviewed/example.ifc
# With local server and Chromium available:
python scripts/test-ifc-browser.py --port 7100 --executable /path/to/chromium --software-webgl
# Optional public Revit example: --revit-example /path/to/webifc-example.ifc
```

## Remaining gates

Actual version-specific Archicad/Revit **desktop import of ArchiStudio's output** and re-export/round-trip still untested; this milestone verifies read-only import of a public Revit-exported file, not native RVT/PLN support. Larger models, other representations, hardware GPU/device performance, quantitative schedules, clipping/sections, material fidelity, full security evaluation and construction-document suitability remain outstanding. Branch remains a draft, no main merge.
