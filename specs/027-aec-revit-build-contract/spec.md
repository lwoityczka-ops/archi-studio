# Feature specification: dormant Revit and Dynamo versioned build contract
**Branch**: feature/aec-revit-build-contract
**Baseline**: 026-document-coordination at e15d2ca4a26019f0892fdcf99912fd149ab907da
**Date**: 2027-01-01

## User scenarios
- P1: A developer prepares an original read-only native Revit add-in compilation probe and a Dynamo zero-touch library probe from one csproj per product, with an explicit host year (2025, 2026, 2027). No runtime installation or execution in this increment.
- P1: Resolve target year to runtime, isolate build outputs and dependency locks, maintain CalVer and reject unsupported years. 2025/2026 use .NET 8; 2027 uses .NET 10. Exact host patch and Dynamo version must be independently checked.
- P2: Prepare pinned xUnit tests and a dormant cloud workflow. No hosted run, download, package restore, signing, release or write to real client models. Future authorized runner compiles against separately approved licensed local SDK files; vendor DLLs not copied to output.

## Requirements
- FR-001 Fixed explicit year mapping, no implicit year; separate output and intermediate paths and per-year locks.
- FR-002 Original no-model-access probes and isolated tests, no native API write, no duplicate Dynamo MCP server or real data.
- FR-003 No binaries, SDK material, dependency restore, output signing or external service activation; workflow is manual and permanently false pending a separate approval.
- FR-004 Static validation of contract, no actual .NET compilation claim. Full C# compile and xUnit, exact licensed references, signatures and actual native desktop checks remain required before release.
- FR-005 Keep browser application, existing project BIM/rendering, npm scripts and user files untouched. Follow Spec Kit and skill belt production and BIM exchange rules.

## Success criteria
Independent static validation and source review, manifest isolation, build/probe source checks and disabled workflow security, with explicit evidence of unrun compile, xUnit, full browser npm regression and desktop gates.
