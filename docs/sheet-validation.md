# Milestone 007 — Local architectural presentation sheets

## Workflow

1. Export → **Presentation sheets**. Select A1, A2, A3 or A4 (portrait/landscape); client presentation (hero), portfolio (up to four views per page) or design review (one view per page).
2. Capture editable plan from actual metric straight walls, hosted door/window gaps and room labels. Choose 1:50, 1:100, 1:200 or Fit NTS. A vector drawing with fixed print scale uses exact paper millimetres; print at **100%**, without printer scaling. A provisional uncalibrated underlay or assumed DXF units, invalid hosted openings or oversize fixed-scale drawing is rejected. Fit is not to scale. North is shown only when confirmed.
3. Add a framed concept 3D view from Export, or open IFC 3D, frame its real geometry, choose presentation/render settings and **Add view to sheets**. The capture contains the current visible viewport, not the viewer UI or selection highlight; it has source and presentation/filter captions and optional preview finish swatches. Reorder and rename views or remove them. All raster images, even orthographic views, are NTS.
4. With a loaded IFC, use **Add schedule to sheets**. The PDF lists whole-element visible class/storey counts and source-published occurrence quantity summary rows, with source, scope, units/status and coverage. It does not estimate missing quantities or replace the previous detailed CSV export.
5. Fill title block, subtitle, drawing reference, issue status, revision, date and prepared-by name. Optional revision history uses one `Rev | Date | Description` entry per line. Check the content thumbnails and page manifest, then download a local PDF. No cloud requests, new production dependency or writes to source model. A captured plan or schedule can be replaced; captured images and summaries do not silently change with later source edits. Clear the session to release captured content. Closing/reloading the browser does not preserve the sheet session.

## Verified locally

- Eight Node suites with `npm test`, and JavaScript/Python syntax checks passed. PDF generation ran against the existing bundled jsPDF for all eight paper/orientation combinations. Unit tests exercise immutable snapshots, actual wall polygons/opening intervals, scale and fit rejection, layout bounds, image fit, schedule caps and issue metadata.
- Chromium 158.0.8127.0 / SwiftShader with Playwright 1.62.0: captured a local IFC4 synthetic fixture (five rendered elements; published occurrence quantities on three of five), including perspective, front open cut and exploded axonometric with daylight/timber preview finish. Captured a separate editable 12 × 8 m synthetic concept model with two doors and a window and its actual 3D view. These deliberately separate source fixtures test mixed source captions, not one coordinated building.
- Independently inspected generated PDFs with PyMuPDF 1.26.6 (not jsPDF): A3 landscape 420 × 297 mm (five pages, four image placements); A4 portrait 210 × 297 mm (four pages, four images). At 1:100 measured the 1 m door gap as 9.99999 mm; 2 m window gap as 20.00001 mm; 3.1 m filled wall segment as 31.0 mm. The oversized A4 1:50 request was rejected. A4 Fit was explicitly NTS. Verified schedule coverage 3/5, revision register, page text and image bounds; visually reviewed all nine representative PDF pages and designer screenshot.
- Original saved editable project unchanged; mobile drawer checked; capture reordering, clearing, no observed page errors, failed HTTP responses or external requests.
- Existing BIM browser regression also passed using synthetic fixtures and the same reviewed public Revit 2021 IFC2X3 input from milestone 003. Its exact Git blob is `55a27807218b3d9076fd9be09dd51d4b7279df4a` at ThatOpen/engine_web-ifc commit `ea415349bef8f23ea2c8bf833f24d2a8d84ef5b1`, path `examples/example.ifc`. It was not redistributed. Includes clipping, ray picking, published schedule, reversible finishes/shadows and existing concept PNG export.
- [Machine-readable sheet evidence](ifc-evidence/sheet-browser.json).

## Reproduce

```sh
npm ci --ignore-scripts
npm test
npm run dev
# In a separate shell with reviewed local Chromium, Playwright and PyMuPDF:
python scripts/test-sheet-browser.py --port 7100 --executable /path/to/chromium --software-webgl --output /tmp/archistudio-sheets
python scripts/test-ifc-browser.py --port 7100 --executable /path/to/chromium --software-webgl
# Optional: --revit-example /path/to/reviewed-example.ifc
```

## Limits and release gates

Template-based layouts, not free-position drawing layout or full WYSIWYG preview. Vector plan is a schematic of supported walls, door gaps (no swing direction), window gaps and room labels; no technical dimensions, joins, symbols, underlays, services, terrain or furniture. Labels outside wall extents are omitted and provisional dimensions cannot be issued at fixed scale. No technical sections/elevations, actual IFC vector projection, automatic drawing coordination or certified quantities. Images preserve the selected framing (including any intentional cropping). Captures are limited to eight images, 3,686,400 pixels and 8 MiB each, 32 MiB total; 2,500 walls, 5,000 openings, 300 rooms, 120 schedule summary rows, 12 revision entries and 32 pages. Long PDF labels may be abbreviated and the built-in PDF font replaces unsupported Unicode characters; the optional palette is constrained by layout width. Source data is not altered. Broader IFC data coverage, security and hardware-device testing, exact section linework/caps and version-specific Archicad/Revit exchanges are outstanding. No claim of completed native RVT/PLN round-trips.
