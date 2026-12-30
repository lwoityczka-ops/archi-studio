# OpenBIM and architectural visualization increment

## User stories & acceptance
- A designer can export a calibrated one-storey concept model as IFC4 STEP with metre units, site/building/storey hierarchy, oriented wall solids, hosted opening voids and door/window filling entities. Invalid dimensions, uncalibrated reference images and overlapping or out-of-wall openings block export with a useful message. No implied floor area or site geolocation is exported.
- A reviewer can select an IFC STEP file locally, see declared schema and entity counts, and download an inspection report without changing the project. IFC inspection is not geometry import or schema validation. Bounded input and explicit errors protect the browser.
- A presenter can choose a neutral architectural studio preset, show/hide guides, and see opening frames/glazing. Draft/high quality and existing render presets remain. High-res export is bounded and restores renderer state.
- Future design agents can use project-specific OpenBIM, Archicad/Revit, and rendering skills with first-party documentation, no cloud upload, no live write bridge, no external runtime installation.

## Constraints
Offline browser, no new dependencies, no user/client files in GitHub. Concept only; no construction or statutory approval. External IFC validation and proprietary application import/export remain release gates, not claimed as done. IFC export omits rooms (labels only), slab/roof/MEP/parking/terrain/elevation images. Local plan coordinate transform is X east/right, Y north/up (negated canvas Y), Z up; optional confirmed true north only. New GUIDs per export; cross-revision semantic matching is future work.
