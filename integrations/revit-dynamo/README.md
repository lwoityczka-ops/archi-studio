# Revit and Dynamo build contract — uncompiled candidate

This is a source-only probe, not an installed Revit add-in, Dynamo package, production implementation or published artifact. Do not run the dormant workflow or restore/install packages until the owner approves the reviewed exact toolchain, native SDK rights and R0 budget.

| Revit major | Target framework | Native check |
| --- | --- | --- |
| 2025 | net8.0-windows | NOT TESTED |
| 2026 | net8.0-windows | NOT TESTED |
| 2027 | net10.0-windows | NOT TESTED |

Use the same DynamoProbe.csproj for all years; build artifacts and NuGet lockfiles are separated by selected year. The native RevitProbe is separate because it needs genuine local Autodesk assemblies. Its command is a no-op with read-only transaction mode; no .addin registration is provided. SDK paths must be verified against exact licensed version/build and SHA-256 of both assemblies before any approved build. Directory existence alone is not authenticity or version verification. Build properties are a trusted-operator contract, not a sandbox against deliberately overridden MSBuild settings.

CalVer proposal: 2027.1.0; year/month/patch, no automatic release or tagging. Neither probe is signed. Strong-name signing, Authenticode and artifact provenance are distinct; choose an authorized signing route and verify identity, signature, hash, timestamp and scope before distribution. Do not create/store signing keys, certificates or secrets in Git or use paid signing/attestation.

## R0 static check now
```sh
python integrations/revit-dynamo/test_build_contract.py
```

## Future approved build gate (do not execute now)
- Verify .NET 8 and .NET 10 SDKs/targeting packs and exact Revit/Dynamo patch, vendor SDK rights, package graph licences, advisories, integrity, local offline NuGet feed and runner restrictions. Revit 2027 migration notes identify .NET SDK 10.0.100; the legacy API requirements page still lists .NET 8, so confirm actual installed build independently.
- Proposed xUnit v3 3.2.2, VS runner 3.1.5 and Microsoft.NET.Test.Sdk 18.0.1 are pinned direct references only. Generate and independently review per-project/year NuGet locks from approved sources, then use locked-mode restore against the approved offline cache. Locks are deliberately absent until approval; do not bypass locked mode in CI.
- Compile and execute xUnit for each year, inspect output separation and confirm that no vendor assemblies are copied. Validate actual Dynamo zero-touch import and read-only Revit registration on a fictional desktop project only after separate approval. No client data.
- The manual workflow is dormant with an always-false job guard; the runner label is a proposed future isolated Windows runner, not an existing or authorized resource. No workflow is dispatched, no external runner configured, no artifacts uploaded.
- Only after successful local and independent native validation, propose authorized signing, verified artifact manifest, explicit release, rollback and R0 cloud activation. No automatic merges.

## Source register (metadata/reference only)
- Autodesk 2026 API requirements: https://help.autodesk.com/cloudhelp/2026/ENU/Revit-API/files/Revit_API_Developers_Guide/Introduction/Getting_Started/Welcome_to_the_Revit_Platform_API/Revit_API_Revit_API_Developers_Guide_Introduction_Getting_Started_Welcome_to_the_Revit_Platform_API_Development_Requirements_html.html
- Autodesk 2027 .NET migration: https://help.autodesk.com/cloudhelp/2027/ENU/Revit-WhatsNew/files/GUID-8D7A4715-EAF8-4BD1-BE78-061F900D0BCE.htm
- Autodesk Dynamo versions by Revit: https://help.autodesk.com/view/RVT/2026/ENU/?caas=caas%2Fsfdcarticles%2Fsfdcarticles%2FWhich-Dynamo-versions-are-supported-for-Revit.html
- Dynamo 4.2.1 built-in DynamoMCP: https://help.autodesk.com/cloudhelp/2027/ENU/RevitDynamo/files/Whats_New_in_Dynamo_for_Revit/Release_Notes_Archive/RevitDynamo_Whats_New_in_Dynamo_for_Revit_Release_Notes_Archive_Release_Notes_for_Dynamo_for_Revit_4_2_1_html.html
- https://github.com/DynamoDS/DynamoRevit (Apache-2.0 according to repository licence metadata; no source copied)
- https://www.nuget.org/packages/xunit.v3/3.2.2
- https://www.nuget.org/packages/xunit.runner.visualstudio/3.1.5
- https://www.nuget.org/packages/Microsoft.NET.Test.Sdk/18.0.1

Reuse the existing ArchiStudio archicad-revit-workflow, openbim-exchange and production skill-belt; do not create a parallel MCP server for Dynamo. The current OmniBridge feature branch remains synthetic-only. Native DynamoMCP must be reviewed for actual permissions, data flows, dependencies, licence and potential cost before any connection.
