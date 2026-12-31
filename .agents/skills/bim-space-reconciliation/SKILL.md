---
name: bim-space-reconciliation
description: Reconcile explicit room programme assumptions against reviewed published local IFC IfcSpace occurrences without geometry measurement or inferred approval.
---
# BIM space reconciliation
Start with Spec Kit, the project-wide skill belt, architectural-room-programme, openbim-exchange and archicad-revit-workflow. Read specs/016-bim-space-reconciliation/spec.md and docs/space-reconciliation-validation.md.
- Inventory exact IfcSpace occurrences independently of view/mesh scope; protect source SHA-256 and source-local STEP IDs. Record name, long name, GlobalId, explicit storey and representation presence; never infer area or floor from mesh or labels. Report missing/duplicate GlobalIds and direct nested parent blocking, and review unassigned storeys/overlaps.
- One reviewed space maps to at most one indoor type. Unique exact normalized name suggestions are not automatically accepted. Document exclusions. Missing, unmatched or unreviewed objects are not proof of missing physical rooms.
- Compare only individually published occurrence NetFloorArea in the two explicitly supported quantity set names; retain raw unit, method, IDs and all area evidence. Block ambiguous/shared/type/gross/invalid/unresolved and unknown quantities as totals. Never silently derive net from gross or geometry.
- Confirm source scope, completeness and exclusions; preserve original planned count/area basis and linked brief status. Compare counts independently from area. Require complete mapped area coverage and a recorded comparable basis; show known subtotal separately. Keep indoor/external/allowance separate; no GFA/BOQ or compliance.
- Use bounded local worker, timeout, session reset and spreadsheet-safe exports. Never mutate project or source model, upload drawings or assume native PLN/RVT support. Verify synthetic IFC, independent source arithmetic, full regression, and browser/desktop acceptance separately.
