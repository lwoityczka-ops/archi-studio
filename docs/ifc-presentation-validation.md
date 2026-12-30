# Milestone 005 — IFC presentation tools

## Use the tools

Export → **Open IFC 3D** → **Presentation tools**.

- **Section:** select a local X, Y (height) or Z plane and use the position slider (0–100% of the displayed geometry bounds). Keep the lower or upper coordinate side. The source model is not cut or rewritten; the GPU clips the displayed surface, with open cut faces. Picking ignores clipped surface intersections. A complete section cap, section drawing, hatch, dimension or measured cut quantity is not generated.
- **Storey separation:** a reversible vertical offset in metres per level, based on the source mesh minimum Y in each already assigned primary IFC storey. The control is unavailable with fewer than two represented assigned storeys. Unassigned elements stay where they are. No inferred storey assignment. Offsets are bounded to 10 m per level and 1,000 m total; the section plane follows the exploded model bounds.
- **View:** perspective, orthographic axonometric, front, side or top. Axial views allow pan and zoom without rotation; other views allow orbit. Axes are local preview coordinates, not verified site compass bearings. Fit uses conservative clipped mesh bounding boxes, not a full triangle intersection calculation.
- **Style:** source colors/default material or neutral clay studio. Clay retains source transparency but changes display color, lighting and background, not the BIM material. This is raster shading, not a physically calibrated material, global illumination, verified daylight or path tracing.
- **Download PNG:** current viewport/camera/section/explosion/style, without element-selection highlighting. 2× CSS viewport size when permitted, capped by 2,560 px per side, 3,686,400 pixels total and renderer limits. The live viewport size, aspect and selection are restored after capture; URLs are revoked on replacement/close. This is a presentation image, not a scaled technical drawing.
- **Reset view:** restore source display matrices, colors, clipping off and perspective; independent of storey/class/hide/isolate visibility. Closing/reopening resets both.

Source identity, original geometry, editable ArchiStudio project, IFC file and published quantities are unchanged. Visibility filters and source schedule counts refer to whole rendered elements, even if a section plane clips all or part of one. The list may still select a clipped element for its source metadata. No area or volume quantity is calculated from clipping or explosion.

## Validation

All six Node regression suites passed, including presentation-specific checks of storey ordering, bounded offsets and bounds, three clipping axes and both sides, orthographic framing and capture caps. JS syntax and Python compilation checks passed.

Live Chromium 158.0.8127.0 with SwiftShader tested the independent original two-storey IFC4 intelligence fixture and the reviewed public Revit 2021 IFC2X3 sample used in milestones 003–004. The IFC4 fixture had 5 elements, 3 with published occurrence quantities. The Revit example had 115 elements on two storeys (46 / 69), none with supported published occurrence quantities. Both kept quantity coverage unchanged while modifying presentation. The Revit example produced a local PNG of a clipped, exploded clay axonometric view. A 390×844 mobile viewport exercised section and orthographic controls without dialog horizontal overflow; the single-storey fixture correctly disabled explosion.

A direct real-WebGL test rendered two original overlapping triangles: red in front, blue behind. Switching the Z clipping plane from off to lower to upper returned the selected IDs 1 → 2 → 1, and PNG center pixels red → blue → red. This verifies actual framebuffer clipping and matching ray selection, not just UI state. An exploded mesh matrix gained a 0.8 m Y offset; reset restored the exact source translation (0). Axial orthographic view and rotation lock were confirmed. Repeated PNG captures passed; the fixture UI PNG was 1,432×972 and the live canvas backing and CSS dimensions were unchanged. Synthetic screenshot reviewed locally. No page errors, external network requests or failed HTTP responses were observed. Existing model editor, source schedule/CSV and Studio PNG tests passed.

See [machine-readable browser evidence](ifc-evidence/presentation-browser.json). This is a browser/software-GPU test, not a broad model/render fidelity certification.

## Reproduce

```sh
npm ci --ignore-scripts
npm test
# Start npm run dev, then use the reviewed Chromium/Python Playwright environment:
python scripts/test-ifc-browser.py --port 7100 --executable /path/to/chromium --software-webgl
# Add --revit-example /path/to/reviewed-example.ifc for external model coverage.
```

The external sample is not redistributed; provenance is in [milestone 004](ifc-intelligence-validation.md). No new production library or paid service was introduced.

## Remaining gates

Section caps/technical section linework, scaled presentation sheets, higher-fidelity physical materials, hardware GPU performance, wider IFC representations and true desktop Archicad/Revit exchange remain outstanding. No native RVT/PLN editing or certified quantity/geometry claims. The application stays local-first; do not merge or deploy this milestone until the remaining acceptance gates are reviewed.
