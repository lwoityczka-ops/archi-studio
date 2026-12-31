# Implementation plan

1. Add failing analytic and invalid input fixtures; implement bounded native source parser and immutable persistable geometry record, exact arc bounds and snaps.
2. Implement native source-frame DXF export independently of existing plan exporter.
3. Integrate non-destructive reference mode, canvas paths, fit/snap, visibility/removal, undo and saved-project validation. Preserve legacy wall options, with explicit lossy labeling.
4. Update routing and project guidance, inspect browser workflow and source output, run all suites, commit isolated branch.
5. Following milestone: measured same-camera render/material upgrade and local high-quality render handoff. This milestone is the reference geometry prerequisite, not a 3D renderer change.
