# Dynamo/Revit multi-version integration guide

Status: architecture and offline validation only. No native Revit or Dynamo installation, running plugin, or live desktop validation has been confirmed. Versions and vendor compatibility must be confirmed against official release documentation before enabling an adapter.

| Environment | Compatibility evidence required | Safe verification |
|---|---|---|
| Each intended Revit release | Exact year, build, supported .NET runtime, vendor SDK/API and licence | Inspect project and pin one supported SDK/runtime; test disposable fixture on licensed workstation |
| Dynamo bundled with that release | Exact Dynamo version, node/package versions and compatible Python engine | Export/validate node allowlist and package manifest; replay synthetic graph with no network or write nodes |
| Standalone/offline IFC | IFC schema, unit conversion and exporter/importer revision | Use existing synthetic IFC fixtures and independent geometry checks |

One host-specific adapter per confirmed version; expose a stable internal contract for model reads and proposed changes. Do not share native DLLs across incompatible releases. Unknown combinations are blocked pending compatibility verification. Require explicit opt-in per host, no default MCP servers, no telemetry by default, and no live/production writes.

Use synthetic data and compare per-version outputs (units, geometry, GUIDs, properties), verify rollback and then independently review results before approving any adapter. Local R0 tools only until owner approves dependency, installation, licensing and any spend. Keep existing IFC/geometry, browser rendering and Spec Kit checks in place.
