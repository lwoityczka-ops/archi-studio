# Chapter 6: Parking, access and vehicle circulation

## Current project capability
Rule-based 45/60/90 degree parking modules, one/two-way aisle markings, access/accessible-bay concepts, side and target-count, stats, presentation exports.

**Boundary:** No site-boundary, actual swept-path, road authority, level/gradient, fire lane, pedestrian risk or legal accessibility validation; score is not proof of optimum.

## Decision rules
Generate alternatives deterministically with declared assumptions; check polygon geometry, aisles and directional paths without calling them safe. Keep target count, efficiency and circulation as separate measures. Reject geometry collisions in implemented scope and report untested real-world access conditions. Require known cadastral boundary, entrances and professional vehicle/access review before claims; municipality and project context determine governing requirements.

## Implementation entry points
- `js/parking.js`
- `js/research.js`
- `js/app.js`
- `js/viewer3d.js`
- `js/exporters.js`

Read existing specialised skills before modifying their responsibilities: `precision-vector-drawing`. The belt routes to them, not duplicates or overrides them.

## Acceptance gates
- Check bay counts, marking geometry, aisle directions, access assumptions, saved state and one-step undo.
- Seeded alternatives reproduce scores, do not mutate project until explicit apply; score ties deterministic.
- Expose unknown site/fire/pedestrian/accessible route constraints; do not claim swept-path or regulatory proof.

Relevant existing test scripts: `npm run test:research`, `npm run test:bim`. These are baseline regression hooks; they are not a substitute for the new acceptance cases or a claim that every capability already has independent testing.

## Future opportunity
- Verified boundaries, pedestrian path graph, measured turning-envelope simulation and actual access/gradient constraints.

## Research pointers
- [South African National Building Regulations Act](https://www.gov.za/documents/national-building-regulations-and-building-standards-act-16-apr-2015-1302): Jurisdiction information; not SANS text or compliance proof
- [City of Cape Town roads and stormwater guidance](https://www.capetown.gov.za/media/43wnttmh/standards_guidelines_rsw.pdf): Local policy reference; site/project requirements require verification
- [Site Engineering for Landscape Architects, 6th ed.](https://www.wiley.com/en-us/site-engineering-for-landscape-architects-6th-edition-p-9781118090862): Book catalog only; grading/roads/drainage
