# 023 — Explicit semantic BIM rooms and quantity evidence
## Workflow
1. Establish a valid calibrated metric concept shell and stable project lineage. Export → BIM Spaces.
2. Enter a unique occurrence code, descriptive name, plan origin X right/Y down, width, length and height (millimetre precision, metres, ground storey). The authored rectangle is separate from plan labels, room programme and imported IFC.
3. Review the intended indoor footprint and height. Only if the rectangle actually represents the intended clear area, including any necessary deductions not otherwise modelled, record the separate concept net-area confirmation. A review is a user attestation, not independent validation.
4. Save occurrence and project. The vector sketch displays conservative wall envelopes (openings not cut); its viewBox is model metres; NTS on screen/print. CSV provides geometry and conditional net quantities, with spreadsheet-safe text. Unconfirmed net area is blank, not zero.
5. Export IFC + reviewed spaces. All space footprints/heights need review; NetFloorArea is optional. IFC4 placement converts plan Y to negative IFC Y; spaces use their own identity namespace, are aggregated beneath Ground floor, have extruded rectangular profiles and occurrence Qto_SpaceBaseQuantities with Height and conditional NetFloorArea. Geometric perimeter/volume only in CSV, not mislabelled IFC standardized quantities. Ordinary IFC export still exports walls/openings only.
6. Use Research → BIM Space Reconciliation on the exported IFC; separately review programme mapping, source scope and comparability. QA records an exact file receipt for authored-space IFC separately from plain IFC. An IFC review's source fingerprint can match either current export, without inferring source scope equivalence.
7. If shell geometry, openings, lineage, units or scale change, source becomes stale/blocked. Explicit rebind screens all current rectangles and clears review flags; remove incompatible occurrences or restore geometry before rebinding. Deleted IDs do not recycle. Space authoring is independent of plan undo. A malformed saved space workspace blocks project load rather than silently resetting identities.
## Limits
200 authored rectangles; bounded single-storey concept shell; no automatic closed-loop/inside detection, arbitrary polygon, multiple storeys, columns/voids/slab deductions, space-boundary relationships, statutory area/BOQ, accessibility or clinical/facility certification. The wall envelope screen is conservative even at doors; bounding rectangle is not enclosure proof. Source binding does not establish authenticity of an editable project. No native .RVT/.PLN authoring. Original local files only, no new dependency, no external data upload.
## Verification (2027-01-01)
- 25 npm test suites passed, including 8 new tests: quantity scope, default writer parity, rectangle/world geometry, rotated envelope, overlap, source revision/reset, persistent distinct IFC GUIDs, escaping, actual IFC semantic and solid mesh read-back, separate QA receipt.
- Original fictional design studio: 3 prisms, 73.92 m² geometric footprint, 55.68 m² author-confirmed concept net subtotal, one deliberately missing net area. Local web-ifc semantic read-back and independent Python STEP fixture chain (profile, local placement, extrusion, aggregation, actual QTO values), CSV, XML SVG and SHA-256 checks passed. This is not a general IFC schema checker or commercial/native acceptance.
- Browser acceptance script prepared; attempted using installed Chromium wrapper, executable /usr/lib/chromium/chromium absent (exit 127 prior to page launch). No actual UI, GPU, mobile or desktop/native exchange acceptance. Run locally on desktop as part of unchanged priority-1 gate.
## Reproduce
```sh
npm test
node scripts/make-bim-space-example.mjs /tmp/archi023
python scripts/validate-bim-space-example.py /tmp/archi023
npm run dev -- --port 7100
python scripts/test-bim-space-browser.py --executable /path/to/chromium --output /tmp/archi023-browser
```
## Technical references
- buildingSMART IFC4: [IfcSpace](https://standards.buildingsmart.org/IFC/RELEASE/IFC4/FINAL/HTML/schema/ifcproductextension/lexical/ifcspace.htm)
- buildingSMART IFC4: [Qto_SpaceBaseQuantities](https://standards.buildingsmart.org/IFC/RELEASE/IFC4/FINAL/HTML/schema/ifcproductextension/qset/qto_spacebasequantities.htm)
Original application and fixture, standards-linked design; no copied book content.
