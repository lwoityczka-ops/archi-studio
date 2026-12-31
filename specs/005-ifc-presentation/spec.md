# 005 — IFC section and architectural presentation tools

- One reversible axis-aligned X/Y/Z clipping plane, adjustable position and retained side, applied to the displayed local model. Open cut faces (no capping, hatching, exact section linework or geometry edits).
- Explode by existing IFC primary storey assignments with deterministic visual order based on source mesh minimum Y; no inferred membership. Unassigned elements remain stationary. Bound displacement; source meshes, transforms, identity and quantities remain unchanged. Section operates on the displayed (possibly exploded) model.
- Fit the displayed mesh bounds after clipping and offsets; keep picking consistent with clipping. Element selectors, visibility filters and quantity schedules retain whole-element semantics, even for clipped elements.
- Perspective and true orthographic axonometric, front, side and top cameras. Fixed axial views permit pan/zoom, not rotation. Optional neutral clay studio preview; source colour view remains available. No invented materials or architectural elements.
- Local clean PNG capture of current projection and presentation state, bounded dimensions, restores live renderer state. No PDF construction drawings, offline GI/path tracing or desktop integration. Maintain prior tests, no new production dependencies, no main merge.
