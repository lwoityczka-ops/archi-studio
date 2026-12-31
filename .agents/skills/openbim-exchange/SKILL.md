---
name: openbim-exchange
description: Design, validate and review local IFC exchange and BIM inspection in ArchiStudio using explicit geometry, units, mappings, scope and privacy gates.
---

# OpenBIM exchange for ArchiStudio

Run the project's Spec Kit workflow first. Read `js/bim.js`, `js/importers.js`, `js/exporters.js` and the active feature specification. Start from a synthetic single-storey project; never add real client models to the public repository. Use IFC4 STEP for the current writer; handle other schemas through explicit capabilities, not extension renaming.

- Define entity classes, placement transforms, length units, spatial containment, material and opening/host relationships before coding. Keep source and target coordinate conventions explicit; do not convert room labels into fabricated IfcSpace boundaries. Preserve real geometry and reject invalid or uncalibrated data.
- Record exporter scope and omissions, inspect references, validate using an independent schema/geometry engine before claiming IFC interoperability. Record exact application/version, schema, import settings, units, counts, opening/host links, bounds and discrepancies. Do not claim MVD or buildingSMART certification.
- Treat IFC as untrusted input. Bound bytes, entity count, parsing time, geometry complexity and memory; use worker isolation and cancellation for geometry import. No script evaluation, network fetching, automatic repair or silent model replacement.
- Keep metadata inspection distinct from geometry import, and a GLB visualization distinct from a BIM model. Use milestone 008 stable local IFC lineage only for related revisions; save migrated projects, explicitly fork unrelated copies, never match STEP IDs across files and flag invalid or duplicate GlobalIds. Compare actual model-coordinate bounds only with confirmed shared frame; no automatic geospatial alignment or proof of shape equivalence. Preserve published-data coverage and independent evidence; BCF/IDS or editable object mapping require separate specs.
- Prefer a pinned, license-reviewed local engine (`web-ifc` or IfcOpenShell) for full geometry/schema work. No dependency installs or external processing merely because a skill is present.

- Resolve primary storey membership using explicit IFC spatial containment and decomposition, not Z-height heuristics. Test ambiguous, cyclic, absent and unassigned relationships; keep independently sourced test models outside version control and record hashes, schema and independent geometry comparison.

- For takeoff, preserve raw quantity/unit IDs, occurrence vs type origin and method; only normalize proven units. Never sum type quantities, ambiguous groups, gross and net, or geometry proxies as published quantities. Label coverage and sanitize CSV formula-leading source strings. Test independent property/unit extraction and source-data omissions.

Primary references: https://ifcopenshell.org/ ; https://docs.ifcopenshell.org/ ; https://thatopen.github.io/engine_web-ifc/docs/ ; https://www.buildingsmart.org/standards/bsi-standards/industry-foundation-classes/ . See `docs/bim-tool-review.md` for candidate revisions and release gates.

## Revision coordination and BCF
- Preserve source revision/GlobalId/STEP identity and SHA-256. Never fabricate a selected component or place a viewpoint in an unconfirmed shared coordinate frame. Keep text-only issues separate from captured evidence.
- Validate BCF ZIP/XML against the pinned official schema and camera/source coordinates using an independent IFC engine. Native desktop BCF import and round-trip require separately recorded application acceptance.

## Clash and clearance review
- Distinguish broad-phase bounds from actual narrow-phase triangulated surface intersection/distance, contact from confirmed volume overlap, and bounds containment from tested solid containment. Publish actual scope, thresholds, omissions, caps and incomplete runs; never certify clash-free or regulatory clearance from screening.
- Treat BCF ZIP/XML and local backups as untrusted. Bound compressed/uncompressed sizes and entries, reject traversal/duplicate/malformed paths, CRC errors, DTDs and unsupported versions; never fetch incoming references. Keep imported topics detached until the reviewer confirms the intended source and unique selected IDs. Require exact source hash to reopen saved source-bound issue evidence.
