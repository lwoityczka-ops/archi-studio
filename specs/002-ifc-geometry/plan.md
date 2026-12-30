# Plan
1. Review previous branch and project skills; verify pinned official web-ifc and IfcOpenShell releases, integrity/license and dependencies. No package lifecycle scripts; temporary isolated Python environment for validation.
2. Write tests for geometry extraction, actual opening voids, transformed extents, valid/invalid files and budgets, then implement pure engine adapter and isolated browser worker.
3. Add a separate 3D BIM reader with fit, element selection, cancel/close and lifecycle cleanup. Keep all existing design data intact.
4. Independently validate fresh fixture and geometry with IfcOpenShell; correct actual exporter interoperability failures rather than hiding them.
5. Run all automated tests and browser smoketest if browser available; document unresolved gates, commit to current branch and verify remote. Do not merge.
