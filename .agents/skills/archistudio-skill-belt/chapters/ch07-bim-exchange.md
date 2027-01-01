# Chapter 7: OpenBIM, IFC geometry and desktop interoperability

## Current project capability
Metric IFC4 concept wall/opening export with stable local lineage, bounded STEP inventory and real web-ifc WASM triangulated read-only preview, source storeys/classes/identity.

**Boundary:** No native .RVT/.PLN/.DWG authoring adapter or full editable IFC mapping; triangulated preview not a complete BRep, schema certification or desktop round-trip.

## Decision rules
Use existing OpenBIM skill. Pin engine/schema, source hash and IFC lineage, preserve placement chain and units; STEP identifiers are source-local, GlobalIds only usable when unique and related. Validate geometry independently with a separate IFC engine, hosted openings, storey, units, camera/frame and source-data omissions. Record desktop app/build/translator and real round-trip before claiming compatibility. Never send client files externally or auto-edit a production model.

## Implementation entry points
- `js/bim.js`
- `js/ifc-geometry.js`
- `js/ifc-worker.js`
- `js/ifc-viewer.js`
- `js/ifc-spatial.js`
- `js/ifc-identity.js`
- `js/exporters.js`

Read existing specialised skills before modifying their responsibilities: `openbim-exchange`, `archicad-revit-workflow`, `precision-vector-drawing`. The belt routes to them, not duplicates or overrides them.

## Acceptance gates
- Independent source/target counts, placements and known dimensions in mm/m and rotated hosted opening fixtures.
- Reject malformed/over-budget IFC, handle cancellation, unknown schema/missing geometry, duplicate identity, source project unchanged.
- Controlled desktop Archicad/Revit acceptance recorded separately; native format/support claims reflect actual scope.

Relevant existing test scripts: `npm run test:bim`, `npm run test:ifc-geometry`, `npm run test:ifc-navigation`, `npm run test:ifc-revision`. These are baseline regression hooks; they are not a substitute for the new acceptance cases or a claim that every capability already has independent testing.

## Future opportunity
- Versioned semantic mapping spike, independent desktop round-trip and IDS requirements validation; no automatic runtime installation.

## Research pointers
- [buildingSMART IFC 4.3 geometric model](https://standards.buildingsmart.org/IFC/RELEASE/IFC4_3/HTML/ifcgeometricmodelresource/content.html): Official geometry and topology; match selected schema
- [IfcOpenShell geometry processing](https://docs.ifcopenshell.org/ifcopenshell-cpp/geometry_processing.html): Independent tool reference; upstream README declares LGPL ecosystem, component licence review
- [Graphisoft Archicad JSON API](https://archicadapi.graphisoft.com/JSONInterfaceDocumentation/): Existing verified project reference; exact app/API capability gate
- [buildingSMART IDS](https://www.buildingsmart.org/Standards/Bsi-Standards/Information-Delivery-Specification-Ids/): Official model-information requirements standard; no current runtime implementation

## Milestone 016 — BIM space reconciliation
Read bim-space-reconciliation. A bounded separate semantic source reader inventories exact IfcSpace occurrences, even without renderable geometry. Explicit one-to-one occurrence assignment to programme type, scope and area-basis review, positive unambiguous occurrence published net areas only; no measurement or compliance. No automatic matching approval, edit, or inferred missing physical room. Run test:space-reconciliation.

## 023 — Authored space evidence
Explicit reviewed rectangular concept IfcSpace occurrences, conditional NetFloorArea, NTS vector/CSV and separate QA receipt; keep author confirmations, geometric quantities, programme targets and independent review separate. Rebind source changes and clear confirmations; no inferred enclosure or statutory quantity. Run test:bim-spaces and see docs/semantic-bim-space-validation.md.

## 024 — Space and drawing coordination
Link reviewed authored space occurrences to explicit indoor programme types, preserve count/area unknowns, list unresolved brief/sheet prompts, compare related baselines by stable IDs. Generate a separate measured A3 vector plan/schedule packet, visible tag omissions and exact local PDF QA receipt. Rebind and re-review stale inputs; no inferred physical completeness or specialist approval. Run test:space-coordination; see docs/space-drawing-coordination-validation.md.
