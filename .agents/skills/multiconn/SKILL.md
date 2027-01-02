---
name: multiconn
description: Plan AEC interoperability and explicit read/write separation across approved Archicad, Revit and IFC bridges.
---

# Multiconn

Use verified IFC geometry import/export first, with units, model origin, classification and GUID preservation checked. The integration is a pattern; no external bridge is installed or enabled.

Separate roles: read adapters may inspect approved synthetic project files; write adapters create proposed patches in a disposable copy only and require owner approval plus independent verification before modifying native models. Validate schema, units, hierarchy, expected element count, coordinate tolerance and material/property mappings with synthetic fixtures. Record tool/format version, before/after hashes and evidence, not project/client data.

For Revit/Dynamo, select the exact supported host/runtime per docs/dynamo-multi-version-guide.md; no certification of native execution without a licensed test environment and qualified user verification. Archicad bridge template remains disabled. Review licence, dependency pin, security, privacy, telemetry, hardware and forecast cost before any third-party installation. Never use direct production writes or auto-publish. Reject unknown/unsupported versions rather than guessing.
