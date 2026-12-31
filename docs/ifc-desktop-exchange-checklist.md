# Desktop IFC exchange acceptance protocol (v1)

**Status: not yet executed in Archicad or Revit.** Use a synthetic model first with installed authorized desktop applications; never alter a production/workshared model.

## Issue record (complete per exchange direction)

| Field | Record actual value |
|---|---|
| Test ID / tester / date | |
| Source application, exact version/build, OS | |
| Target application, exact version/build, OS | |
| IFC exporter/importer or add-on version | |
| IFC schema and view/export purpose | |
| Saved source project revision; IFC SHA-256 | |
| Export translator/settings (archive screenshot/settings export) | |
| Import/link workflow and settings | |
| Units, model origin/axes, true north/georeferencing | |
| Scope (storey/class/selection/full) and exclusions | |
| Target file/re-export IFC hash | |
| Reviewer and disposition | Pending |

## Procedure

1. Generate known synthetic files with the Node revision test suite using --fixtures /tmp/archistudio-revisions. Keep originals read-only. Prior/current have five rendered building elements each, four retained identities, one prior-only and one current-only. Two wall/void/fill links remain intact. Moved variant translates each element by [10,0,-5] m in ArchiStudio's world-model X/Y/Z axes, not surveyed map coordinates.
2. In installed **Archicad**, use the version's supported IFC import/open workflow in a separate test project with the selected IFC translator. Record exact translator/settings and intended scope. Inspect storey, base units, placement, wall/door/window locations, cuts and relationships. Export a separate IFC copy using that version's supported translator; retain input/output separately.
3. In installed **Revit**, use that version's supported IFC open/link workflow in a separate test model. A linked IFC is an exchange/reference check, not editable conversion. Record version, IFC add-on/exporter if applied, coordinate/import settings and scope. If round-trip export is supported for the test, export a new copy with documented settings. Never enable unreviewed macros/add-ons or write to a workshared project.
4. Repeat intended bidirectional handoffs with known synthetic Archicad- and Revit-authored fixtures when licensed applications are available. Verify inputs independently, then open each local IFC in ArchiStudio 3D and compare source/re-export using Review → IFC revision review. Confirm shared frame only after validating axes/origin. Review all unmatched or ambiguous IDs.
5. Independently validate exported IFC with approved local IfcOpenShell schema/geometry workflow. Archive hashes, source files, actual measured values, reports, screenshots of source/target views, warnings and reviewer sign-off. Never upload client models or add them to Git.

## Acceptance register

| Gate | Required evidence | Result |
|---|---|---|
| File integrity | Input/output SHA-256; complete STEP and independent schema/EXPRESS findings | Pending |
| Object coverage | Source/target class/storey counts; unexplained omissions and unsupported geometry investigated | Pending |
| Source identity | Unique GlobalId matches where supported; document regeneration and revision tracking impact | Pending |
| Units and placement | Known metric dimensions, origin, axes, levels, north (where specified); agreed tolerance | Pending |
| Real geometry | Independently measured wall/door/window extents, actual cuts, representative solid/mesh checks beyond bounds | Pending |
| Hosted openings | Both intended wall/door/window void/fill links and target cuts | Pending |
| Published data | Source property/quantity/material/classification coverage, units and unsupported values | Pending |
| Scope and privacy | Export omissions and translator settings recorded; no production model changes or client upload | Pending |
| Visual fidelity | Same intended model, verified context/camera; no unsupported material fidelity claim | Pending |
| Reviewer | Explicit approval/exception with reason, remediation and re-test if failed | Pending |

Fail or record a reviewed exception for any unaccounted discrepancy. Do not claim native RVT/PLN support, authoring parity, certification or exchange acceptance without actual evidence for specific versions/settings. Local milestone 008 validation establishes a baseline only.
