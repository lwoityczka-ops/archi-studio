# Implementation plan
1. Acquire published external examples by exact blob hash, inspect source schema/authoring metadata and baseline mesh counts.
2. Add bounded spatial relation traversal and exact supported schema detection. Use independent IfcOpenShell fixture plus third-party model comparisons.
3. Implement composable visibility filters and camera fit based on visible mesh bounds; preserve source IDs and separate model state.
4. Run Node, independent geometry comparison and live browser regression; record gaps. Commit only reviewed source and synthetic fixture/evidence to existing draft branch.
