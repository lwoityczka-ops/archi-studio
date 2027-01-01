# Plan: Revit/Dynamo build contract
## Scope
Separate additive integration folder; no browser modules, application assets, configuration or skill-belt routes changed. Existing milestone 026 branch is the additive base, not main. No active CI.
## Structure
Directory.Build.props and Directory.Build.targets enforce year/framework, unique paths and deterministic CalVer. DynamoProbe.csproj compiles a pure zero-touch candidate without host references. RevitProbe.csproj compiles a read-only no-model-access command against explicit local Revit API DLLs in a separately approved licensed installation. Tests.csproj pins proposed xUnit/test runner versions but does not restore any packages. Workflow stub remains false, contains no signing/upload/release. Standard-library Python static contract checks.
## Upstream and licensing
Autodesk 2026 API guide specifies .NET 8; Autodesk 2027 migration notes explicitly prescribe .NET 10 (SDK 10.0.100), despite a conflicting legacy 2027 API guide page still saying .NET 8. Verify exact installed Revit/Dynamo patch prior to compilation. Dynamo for Revit 4.2.x introduces an upstream MCP package: review that capability instead of cloning it. DynamoRevit upstream repository reports Apache-2.0; Autodesk Revit DLLs remain proprietary and subject to installed product rights. No third-party source or SDK binaries copied. Proposed NuGet direct pins are references only; review transitive licences, vulnerabilities and hashes before approving restore.
## Governance
Spec Kit 1.5.1 reviewed temporary environment, R0, independent static review, no new installs, no workflow dispatch, no merge/settings changes.
## Deferred gates
No dotnet runtime/SDK in current environment. No Windows desktop/SDK, lock generation, actual compilation, xUnit run, native registration, package release, signature, hosted billing verification or full application regression. Keep all explicitly unverified. Actual workflow activation and signing require owner decision, licensed dependency route and R0 evidence.
