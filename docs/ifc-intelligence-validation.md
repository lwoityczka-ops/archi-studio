# Milestone 004 — BIM intelligence and source quantity scheduling

## User workflow

Export → **Open IFC 3D**. Select a rendered element in the viewport or list to see IFC identity, primary storey, assigned types, supported published properties and quantities, material and classification associations. The inspector displays occurrence and type origins separately, with source STEP IDs. Type values are not silently overwritten or merged. World-axis mesh dimensions are shown as a labelled estimate; they are not nominal dimensions, surface area, material volume, or quantity takeoff.

Open **Quantity schedule** beneath the preview. The scope is the current visible rendered elements (storey/class/hide/isolate filters). Counts include rendered non-IfcElement products when present. Occurrence line items preserve set ID, property/quantity ID, global ID, raw value, explicit or project unit provenance, normalized value when supported, and status. No quantity is invented when no supported occurrence record exists. The CSV includes a no-quantity row for each element with no supported published occurrence quantity. Download is local; dangerous spreadsheet text is quoted and formula-prefixed with an apostrophe. The CSV is a transfer of model data, not a certified bill of quantities.

The summary groups published quantities by primary storey ID, exact IFC class, quantity set name, quantity name, quantity kind, and method of measurement. Gross/net names are separate; no cross-group grand total. Duplicate same-element keys, incompatible/unresolved units, non-finite totals or invalid values are not summed. Partial coverage is marked against visible class/storey count; totals may be incomplete and must not be added across groups. Even full coverage does not prove measurement correctness or eliminate overlap between composite and child elements.

## Supported semantics and limits

- Uses pinned web-ifc 0.0.81 in the existing isolated local worker. Scans `IfcRelDefinesByProperties`, `IfcRelDefinesByType`, `IfcRelAssociatesMaterial` and `IfcRelAssociatesClassification` for rendered elements. Reads direct property sets and associated type's `HasPropertySets`; separate origins preserve conflicting values for human review. Selected scalar, enumerated, list and bounded properties are displayed as raw values; unsupported complex/reference/table properties are labelled unsupported. Source unit names are shown for explicit units or recognised measure types; not all IFC property measure types or property set variants are supported.
- Supports simple Length, Area, Volume, Weight, Time, Count and Number quantities. SI prefixes apply with correct dimensional exponent, mass converts gram to kg, and non-offset conversion-based units use the source conversion factor and its unit. Explicit units override project units; only one project context with unambiguous unit type accepted for fallback. Unresolved or wrong units (and negative amounts) remain raw and unsummed. Complex/nested quantities and other unsupported kinds are counted as omitted; type quantity records are excluded from sums and occurrence CSV. Source quantity values are not assessed for physical correctness.
- Material association hierarchy summaries include simple material, list, layer, constituent and profile references (names/IDs only, not derived effective thickness or substance quantities). Classification references preserve code, label and referenced source chain. No external reference fetching.
- Existing 16 MiB file, mesh, spatial and worker timeout limits retained. Semantic traversal: at most 500,000 relationship/read operations, 50,000 total rows, 256 rows per element, 256 references per bounded set or traversal and depth 12 for material/classification chains; bounded scalar labels 240 characters, 8 Mi UTF-16 code units of serialized row text in total and 128 Ki per element. On semantic failure the metadata/schedule is explicitly unavailable while geometry preview remains usable. No client upload or new dependency. These are practical application budgets, not a full security audit.

## Independent test evidence

Original synthetic fixture [openbim-intelligence.ifc](../examples/openbim-intelligence.ifc) was generated through independent IfcOpenShell 0.9.0.post1 APIs using the original milestone 003 test model (not ArchiStudio's exporter). Byte reproducible; 0 schema/EXPRESS validation issues. Five rendered elements, assigned to two storeys. Its deliberate spreadsheet formula-like name and angle-bracket property text are safety test data.

Fixture results: occurrence wall length 2,000 mm and 6.56167979 ft both normalize to 2 m, ground floor length total 4 m (2/2); 5,000,000 mm² and 5 m² normalize to 10 m² total (2/2); net volume 2 m³ (2/2) and gross volume 1.2 m³ (1/2; partial). A type length 9 m is inspected but excluded from occurrence takeoff. Source fire-rating values 90 min (occurrence) and 60 min (type) remain separate. Synthetic material and classification are displayed, and unquantified elements remain explicitly unquantified.

External read-only Revit 2021 sample: [That Open engine_web-ifc example.ifc](https://github.com/ThatOpen/engine_web-ifc/blob/ea415349bef8f23ea2c8bf833f24d2a8d84ef5b1/examples/example.ifc), blob `55a27807218b3d9076fd9be09dd51d4b7279df4a`, SHA-256 recorded in evidence. No redistribution of the external source file. The IFC2X3 sample contains 115 rendered elements and 1,513 supported single-value property rows, but no supported published occurrence quantity records. No geometry-derived quantity values are substituted.

[Machine-readable independent comparison](ifc-evidence/intelligence-comparison.json) verifies occurrence/type source property and simple quantity IDs and values, supported quantity unit IDs and normalized values via IfcOpenShell's independent unit helper, plus direct associations' root IDs. The comparison of 1,526 single-value property rows and 12 quantity rows (9 occurrence, 3 type) found zero discrepancies; direct association roots all matched. The evidence also records 272 material and 152 classification rows across both models, including repeated type and nested references; these are reader output counts, not independent totals. Association root matching does not certify all material definitions or classification systems. Complex/non-single property kinds are not independently compared by this script.

Live Chromium 158.0.8127.0 / SwiftShader test passed: real model preview, source inspector, type/occurrence distinction, literal text safety, filtered quantity schedules, CSV formula protection, empty filters, close/reopen cleanup, Revit example absence of source quantities, prior mobile dialog and Studio PNG, saved editable project unchanged, no observed external requests or page errors. Screenshot of the inspector reviewed locally.

## Reproduce

```sh
npm ci --ignore-scripts
npm test
# Use the isolated reviewed Python 3.12 validator environment from milestone 002.
python scripts/generate-ifc-intelligence-fixture.py examples/openbim-navigation.ifc /tmp/openbim-intelligence.ifc
python -m ifcopenshell.validate examples/openbim-intelligence.ifc --rules
python scripts/validate-ifc-intelligence.py examples/openbim-intelligence.ifc
# Optional previously reviewed public sample:
python scripts/validate-ifc-intelligence.py examples/openbim-intelligence.ifc /path/to/revit-example.ifc
# Start npm run dev, then:
python scripts/test-ifc-browser.py --port 7100 --executable /path/to/chromium --software-webgl
```

## Remaining gates

Still read-only; no native RVT/PLN, live Revit/Archicad desktop round-trip, editing, quantities certification, rigorous geometry-derived area/volume measurement, project cost estimates, rendering section planes or exploded views. Hardware GPU/device performance, fully diverse IFC representation/property types and full security audit remain open. The source data may be incomplete or incorrect and requires qualified professional review for tender or construction use. Keep the existing draft PR; no main merge or deployment.
