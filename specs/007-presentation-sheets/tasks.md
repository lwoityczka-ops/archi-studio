# Tasks
- [x] Implement ISO paper/layout/print-scale calculations and bounded immutable plan, view and schedule snapshots.
- [x] Render multipage PDFs locally using the existing jsPDF library, editable issue information, vector walls/openings, captioned NTS views, source schedule and revision register.
- [x] Integrate capture with editable plan/3D and IFC viewer; add session cleanup, image reordering, replace/remove actions and page manifest.
- [x] Test all paper formats and both orientations with actual PDF generation; test invalid and provisional plan rejection, fixed scale fit, layout bounds and quantity coverage.
- [x] Exercise browser workflow with real local IFC and concept geometry; independently measure PDF MediaBoxes and printed openings with PyMuPDF; visually review the representative A3 and A4 PDFs and designer.
- [x] Run existing BIM/render/PNG regression in Chromium including the reviewed public Revit IFC2X3 sample; run full Node suite and syntax checks.
- [x] Document usage, validation evidence, rendering skill and limitations.
- [ ] Future release gates: real versioned Archicad/Revit desktop exchange, hardware performance and security audit; true technical sections and richer sheet editing.
