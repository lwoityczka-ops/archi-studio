# Milestone 008 — IFC exchange and revision review

## Workflow

1. Open an ArchiStudio project and **save it again** if migrated from an older version. Saved projects now persist a random 96-bit IFC lineage. Re-exporting the same saved project derives the same valid GlobalIds for the same local wall/door/window IDs, voids, fills, spatial hierarchy and concept relationships. The writer does not mutate the model. Previously exported random GUIDs cannot automatically be linked to a migrated project. Save the migrated project before handing off new IFCs.
2. Keep a versioned copy of each issue. The local ID counter normally advances without reuse; loading corrects a stale counter against present IDs and establishes a new undo boundary. Do not manually reuse IDs or edit lineage. A project copy preserves lineage deliberately for related revisions; **Export → New IFC lineage** explicitly forks an independent model and must be followed by Save. Parallel forks creating different objects with the same new local IDs must be separated or reconciled before exchange; this is not collaborative authoring. Stable export requires unique positive integer modeled IDs up to 16,777,215. The old pure JS exporter API without an explicit lineage still produces random GUIDs.
3. **Review → IFC revision review**: select prior/current IFC STEP files, record source applications, exact versions and export settings in the optional provenance fields. Select bounds tolerance (1–100 mm, default 10 mm). Confirm common model-coordinate origin and axes only after independent verification. Changing either file clears that confirmation and its previous provenance. The comparison reads two local files sequentially in a worker, fingerprints exact bytes with SHA-256 and supports cancellation and a 120-second overall timeout.
4. Review inventory, rendered/missing mesh counts, absence of representation, dangling STEP references, metadata availability, ID overlap, changed indicators and unresolved rows. Filter, paginate or search the register. Select a row for JSON evidence including model-coordinate bounds, surface area, and supported source metadata/relationship deltas. Download full JSON evidence and formula-safe CSV register with source hashes and comparison settings. These are private project data; share deliberately. The source model is never edited.
5. For an actual Archicad/Revit handoff, use the [versioned desktop acceptance protocol](ifc-desktop-exchange-checklist.md). Local comparison does not prove a desktop application imported/exported correctly.

## Comparison scope and limits

- Inventory of IfcElement subtypes excluding opening/void features (host/void/fill links assessed separately); no IfcSpace or whole spatial hierarchy as element rows. IFC2X3, IFC4 and supported IFC4X3 use the pinned web-ifc engine. Match unique syntactically valid GlobalIds across all source IfcRoot entities, never by STEP ID, name or geometry. Missing/invalid/duplicate IDs on either side remain unresolved. Prior/current-only rows are observations, not necessarily deletions/additions; regenerated IDs or export scope may explain them.
- Coordinate-to-origin disabled for revision review only. Y-up metre axis-aligned bounds (not surveyed/map coordinates). Absolute comparison only with user-confirmed shared origin/axes; no automatic alignment. Dimensions are axis-dependent. Triangulated surface area can vary with representation/tessellation and interior faces; threshold max(0.01 m², 0.5% of larger area). Bounds and surface area are not proof of identical shape, topology, orientation, clash-free design or solid volume.
- Compare name/class, storey GUID/name, source opening-host/fill relationships, supported properties, quantity, material, classification and type rows from existing intelligence reader. Canonical sorted multisets exclude STEP IDs; resolved published quantities normalized (rounded to eight decimals), otherwise raw values and units. Properties use raw supported values/unit labels; differences may reflect encoding or units. Source strings are bounded; unsupported, unresolved or missing extraction flagged. Material names/kinds do not imply physical material or layer-thickness equivalence. Detail samples cap changed category/side at eight records and report omission counts. No inference of missing published quantities, exact semantic equivalence or complete schema validation in browser.
- Per file max 16 MiB, 250,000 STEP records, 10,000 included elements, 5,000 mesh parts, 1.5M vertices, 2M triangles, 256 MiB WASM model limit and existing semantic limits. Source relationship traversal capped at 500,000 roots/relations and 256 links per association list. Models opened/closed sequentially; raw meshes do not transfer to the UI. Session-only comparison; close clears it. No full security audit or hardware-device benchmark.

## Verification

- Nine Node suites, JS syntax and Python compilation. Real web-ifc WASM synthetic fixtures: stable retained IDs, disjoint independent lineage, identical repeated export, four matched changed indicators, one prior-only/one current-only. Translation [10,0,-5] m detected on five retained objects with common frame, not flagged as position change when unconfirmed. Duplicate IDs, no overlap, unrepresented elements, malformed input, material/property/published quantity change, missing metadata, relationship changes and formula protection tested.
- Independent IfcOpenShell 0.9.0.post1, installed using existing pinned hash-verified Python validation requirements: schema/EXPRESS validation of four synthetic IFCs (prior/current/moved/independently converted millimetre model) yielded zero issues. Actual mesh bounds agreed with web-ifc within 0.0000000501 m, surface area within 0.0000007601 m². Independently verified four retained GUIDs, one prior-only and one current-only, two wall/void/fill links, known translation, and physical geometry preserved by metre-to-millimetre conversion. Re-import of independently converted millimetre IFC matched five and flagged none. [Independent evidence](ifc-evidence/revision-independent.json).
- Reviewed public Revit 2021 IFC2X3 sample compared with itself: 115 matched and no indicators flagged, not a real revision or desktop round-trip. Exact Git blob 55a27807218b3d9076fd9be09dd51d4b7279df4a, ThatOpen/engine_web-ifc commit ea415349bef8f23ea2c8bf833f24d2a8d84ef5b1, path examples/example.ifc; not redistributed.
- Chromium 158.0.8127.0 / SwiftShader: legacy save migration, counter repair, reload/re-export stable IDs, explicit independent lineage fork, actual worker comparison, independent SHA-256 verification against input bytes, JSON/CSV downloads, filters, mobile drawer, malformed rejection, stale report invalidation/cancellation, unchanged source project, no external requests/page errors/failed HTTP responses observed. [Browser evidence](ifc-evidence/revision-browser.json).
- Existing full browser IFC navigation, property, rendering, Revit sample, PNG and PDF sheet workflow regressions passed. No new production dependency or paid service.

## Reproduce

```sh
npm ci --ignore-scripts
npm test
node scripts/test-ifc-revision.mjs --fixtures /tmp/archistudio-revisions
# In approved isolated CPython 3.12 Linux x86-64 venv:
python -m pip install --require-hashes --only-binary=:all: -r scripts/requirements-ifc-linux-py312.txt
python scripts/validate-ifc-revision.py /tmp/archistudio-revisions
node scripts/test-ifc-revision.mjs --millimetres /tmp/archistudio-revisions/prior-mm.ifc
# Start npm run dev; in separate shell with local Chromium and Playwright:
python scripts/test-ifc-revision-browser.py --executable /path/to/chromium --fixtures /tmp/archistudio-revisions --output /tmp/archistudio-revision-browser
# Optional: --revit-example /path/to/reviewed-public-sample.ifc on Node revision suite.
```

Next gate: version-specific desktop exchange with real installed licensed Archicad and Revit, archived import/export configuration, independent checks and reviewer sign-off. No desktop apps or licenses were used here, no native RVT/PLN support, and no direct APIs or add-ons installed.
