---
name: archicad-revit-workflow
description: Plan safe Archicad and Revit BIM exchange, local desktop automation and review without implying proprietary native-format support.
---

# Archicad / Revit interoperability

After Spec Kit and the OpenBIM exchange skill, identify the installed application/version and available export/import translators, target IFC schema, intended use and source coordinate system. Start with a synthetic copy; never modify a production or workshared model without explicit authorization.

1. Prefer exchanging IFC using the application's supported export/import workflow, DXF for reference linework, PDF for drawings, and GLB for visualization. Archive the exchange settings and source revision. Validate counts, known dimensions, level/origin/north, wall orientation and opening host relationships in the target desktop tool.
2. Graphisoft: use the official local Archicad JSON API/Python binding when available. Discover capabilities and exact version; inspect properties read-only first. Do not assume a JSON API command can perform every authoring operation. Evaluate optional add-ons separately.
3. Autodesk: use the documented Revit API/IFC exporter or reviewed pyRevit tooling for supported desktop versions. Query before writing; dry-run on a copied model, preview intended changes and request explicit approval for writes. Roll back transactions on failure. Do not add runtime dependencies or plugins automatically.
4. Label .PLN/.RVT unsupported in the browser unless a verified adapter is actually present. Do not call an IFC inventory a native model parser. Local-only bridge proposals must use least privilege, loopback binding, allowed commands, explicit file scope, timeouts, no secret logging and no unattended writes.

References: https://archicadapi.graphisoft.com/JSONInterfaceDocumentation/ ; https://www.graphisoft.com/en-us/downloads/add-ons/revit-ifc-model-exchange-for-archicad/ ; https://github.com/Autodesk/revit-ifc ; https://www.skills.sh/pyrevitlabs/pyrevit . No upstream code copied or activated.

Use the repository versioned desktop IFC acceptance checklist in docs for controlled synthetic desktop acceptance. Keep source/target hashes, exact apps/builds/translators and coordinate settings, independently measured geometry/host checks, unique GlobalId overlap and reviewed exceptions. Local IFC revision evidence is screening, not proof of desktop round-trip.

## BCF issue exchange
- Provide the exact two IFC source files separately from BCF 2.1. Check the intended prior/current source, component selection, viewpoint orientation and topic metadata in each target desktop application. Schema-valid BCF is not proof of desktop interoperability. Do not claim native editing or BCF round-trip until independently accepted.

## Clash coordination handoff
- Share the unchanged source IFC with the BCF and PDF/CSV evidence. Distinguish metadata-only input and explicit fresh viewpoint capture from lossless BCF round-trip. Review intentional joins/clearance with discipline owners; desktop acceptance must verify both selected components and viewpoint in the target application/version.
