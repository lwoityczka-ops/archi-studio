# Chapter 5: Schematic electrical, drainage and building systems

## Current project capability
Rule-based schematic lighting, socket/switch/DB locations, wet-room points, schematic sewer trunk/laterals, gullies and manholes, labels, visibility, schedule and DXF layers.

**Boundary:** No certified electrical installation, circuit sizing, hydraulic model, pipe capacity, engineered fall, underground utility survey or automatic code compliance.

## Decision rules
Preserve system class, point/route source, model unit, elevation and assumptions; keep indicative placement separate from engineering. Distinguish proposed versus verified, fail invalid topology and route not connected, never use inferred terrain as final invert or gradient. Region-specific guidance needs current authorised normative texts, jurisdiction, version and qualified sign-off; no SANS reproduction or fabricated standards. Model visualization and quantity screening only.

## Implementation entry points
- `js/services.js`
- `js/regions.js`
- `js/app.js`
- `js/viewer3d.js`
- `js/exporters.js`

Read existing specialised skills before modifying their responsibilities: `precision-vector-drawing`, `openbim-exchange`. The belt routes to them, not duplicates or overrides them.

## Acceptance gates
- Known synthetic room/door/wet-room case, missing rooms and invalid host/route; no orphan symbols. Do not blindly trust current regional heuristic defaults or standards labels.
- Verify visibility independent of model, 3D and DXF labels/counts, schedule unit and assumption consistency.
- Explicit review checkpoint for electrical/drainage specialist and region-specific compliance; no unverified construction issue.

Relevant existing test scripts: `npm run test:bim`, `npm run test:research`. These are baseline regression hooks; they are not a substitute for the new acceptance cases or a claim that every capability already has independent testing.

## Future opportunity
- System graph connectivity, vertical risers and clearance screening; engineer-reviewed electrical/hydraulic design adapters only under new specification.

## Research pointers
- [South African National Building Regulations Act](https://www.gov.za/documents/national-building-regulations-and-building-standards-act-16-apr-2015-1302): Jurisdiction information; not SANS text or compliance proof
- [Mechanical and Electrical Equipment for Buildings, 13th ed.](https://www.wiley.com/en-kr/mechanical-and-electrical-equipment-for-buildings-13th-edition-p-9781119492634): Book catalog only; environmental and building services
- [ArchiStudio regional source](https://github.com/lwoityczka-ops/archi-studio/blob/2a716151f08a8a3c2350ae6479d3386b7e36c54f/js/regions.js): Existing guidance/labels are not normative, use lawfully licensed current SANS with experts

## Milestone 017 — intelligent room data sheets
Read intelligent-room-data-sheets. Explicit project-specific multidisciplinary questions, review ownership, quantities with basis and source revision; stale/removed evidence is clearly labelled, specialist review is not certification. Optional matching user-supplied BIM summary is not verified against IFC and not a quantity source. Export local A4 text/vector PDF, CSV and full JSON. Run test:room-data.

## Milestone 025: multidisciplinary issue register
Route issues from actual project brief, programme, room data requirements, authored occurrence and drawing revisions. Verify named ownership, same-byte evidence review, stale source and explicit rebind. Administrative closure does not change source decisions or certify compliance. See docs/architectural-issue-management-validation.md.

## Milestone 026: document coordination
Keep file revision identity and source scope independently bound. Record manual sheet/detail/clause/row locators and named reviews of exact local bytes; never infer content correctness, completeness, measured quantities or issue closure. Re-review superseded or changed links, retain history, and check actual register outputs. See docs/document-coordination-validation.md.
