# Milestone 009 — Visual BIM coordination validation

## Delivered
- The existing unique-GlobalId screening worker transfers bounded, actual IFC triangulation from the same parse used for comparison. A preview cap leaves the comparison report available, not partially classified as a complete preview.
- Source-side mesh picking, counterpart selection, fit/focus, diagnostic status colors, independent framing unless a shared coordinate frame is explicitly confirmed, and linked cameras in a shared frame.
- In-memory, editable coordination issue register (32 issues, 2 MiB per PNG, 32 MiB aggregate snapshots). Comparison settings are locked while issues exist; export/clear explicitly before starting over. No model uploads, new runtime dependencies, geometry edits or remote service.
- BCF 2.1 export contains source-specific component selection, actual 768 × 768 PNG, normalized IFC-coordinate perspective camera and source file/hash evidence. One topic per eligible issue. Text-only issues remain in all-issue JSON/CSV and never invent a viewpoint. BCF stores external source file names, not the IFC itself; give the reviewer both original IFC revisions separately.

## Verification performed
- All ten Node suites (`npm test`), including actual web-ifc release 0.0.81 geometry, identity and frame mapping, limits, XML/ZIP, immutable evidence and formula-safe CSV.
- Chromium 158.0.8127.0, software WebGL, local HTTP with external requests blocked: two real rendered views, mesh picking, linked camera, independent frame, render color pixels, source transform preservation, cleanup, issue creation/edit, export, safeguards, mobile stacking and original project unchanged.
- Prior standalone IFC revision browser, synthetic IFC navigation/presentation/render-studio, and sheet composer browser regressions passed (independent PDF page dimensions and drawing lengths); optional Revit desktop sample was not rerun in this milestone.
- Independent Python validator: official buildingSMART [BCF-XML 2.1 schemas](https://github.com/buildingSMART/BCF-XML/tree/92fdcf4bfaa8f0576e7562730f341fc7781e2065/Schemas), verified exact Git blobs, lxml schema validation of five XML documents, ZIP entry and CRC validation, Pillow image checks, correct source SHA-256 and actual selected IFC GlobalId/STEP entity plus world-space mesh center from separately installed, hash-pinned IfcOpenShell 0.9.0.post1. Both camera directions aligned with their independent mesh centers (cosine 1.0). Two eligible topics; one text-only issue excluded. Both snapshots show actual rendered pixels. Evidence: [browser](ifc-evidence/coordination-browser.json), [BCF](ifc-evidence/coordination-bcf.json).

## Reproduce
1. Run `npm test`; generate local synthetic fixtures with `node scripts/test-ifc-revision.mjs --fixtures /tmp/coord-fixtures`.
2. Start `npm run dev`; run `python scripts/test-ifc-coordination-browser.py --executable /path/to/chromium --fixtures /tmp/coord-fixtures --output /tmp/coord-review` (see script help for arguments).
3. Obtain the three official XSD files at the pinned commit above into an independent directory. Use the existing Linux/Python 3.12 hash-pinned IfcOpenShell requirements in a separate environment, plus locally installed lxml and Pillow. Run `python scripts/validate-bcf-coordination.py --browser-output /tmp/coord-review --fixtures /tmp/coord-fixtures --schemas /tmp/bcf-schemas`. No networking in the validator. Its fixture assertions are not an arbitrary inbound BCF validator.

## Limitations / remaining acceptance
- Indicator colors screen changes; they are not a proof of exact geometry equality, nor confirmed additions/deletions. Confirm origin, axes, model scope and units before using linked absolute cameras.
- Browser evidence is software-rendered synthetic IFC4. Large federation performance, real client data, real desktop BCF import and camera alignment in current Archicad/Revit have not been verified. Use the [desktop exchange checklist](ifc-desktop-exchange-checklist.md) plus both matching revisions and the exported BCF; document versions, topic fields, component selection, camera orientation and snapshot on opening. Do not announce desktop certification.
- The issue register is session-local, no autosave, no BCF import or roundtrip issue merge, comments, clash engine or shared cloud collaboration. JSON omits PNG bytes. Export before refreshing or closing; BCF includes captured snapshots.
