# ArchiStudio

**One architectural presentation tool: floorplan → precise 2D layout → instant 3D → first-person walkthrough → render presets → PNG image export.**

Runs entirely in your browser on your laptop. No installation, no cloud, no account — all libraries are bundled locally so it also works **offline**.

## Run

```bash
npm run dev
```

Then open **http://localhost:7100/** (use `-- --port 8080` to change the port).

Requires Node.js (any recent version). No `npm install` needed — zero dependencies.

## Workflow for a client presentation

1. **Import Plan** — upload a photo/scan/screenshot of an existing floorplan (JPG/PNG), e.g. exported from Archicad or Revit.
2. **Calibrate** — click two points on the plan whose real distance you know (a dimensioned wall), enter the real metres. The whole plan is now true-to-scale.
3. **Wall tool (W)** — trace the plan. Click start, click end; walls chain automatically. Type an exact length (e.g. `4.2`) + **Enter** to force a dimension. Hold **Shift** for free angles. Scroll to zoom, right-drag to pan.
4. **Door (D) / Window (N)** — click on a wall to place. Double-click to change width, drag along the wall to reposition.
5. **Room (R)** — drop named, coloured room labels (these also become warm interior lights in Night mode).
6. Set **wall height / thickness / materials** in the right panel.
7. Switch to **3D** — the model is generated instantly.
   - **Orbit** for exterior/overview shots.
   - **Walk** for a first-person walkthrough: WASD + mouse, Shift to run, Q/E to move down/up, Esc to exit. Walls block movement.
   - **Sun slider** + **presets** (Day / Sunset / Overcast / Night) change the lighting mood live.
   - **Quality: High** enables soft shadows and full-resolution rendering.
   - **Screenshot** exports the current view as a PNG to show or send to the customer.
8. **Save** downloads a `.astudio.json` project file (including the imported plan image). **Open** restores it later.

## Site & contours (real-world terrain)

1. Open the **Site & Contours** panel.
2. Type a **Google-style address** and click **Find address**, or enter **GPS coordinates** (latitude / longitude) directly.
3. Choose the site size (200 / 400 / 800 m) and contour interval (0.5–5 m).
4. Click **Build site & contours** — the app downloads real elevation data and generates a 3D terrain mesh with contour lines and a red site marker under your building. The building floor automatically sits at the site-centre elevation.
5. The site is saved inside your project file, so it reloads **without another download**.

This feature needs internet (only while geocoding / downloading elevations). Sources, no API keys needed:
- Geocoding: Nominatim — data © OpenStreetMap contributors, ODbL.
- Elevation: Mapzen Terrarium terrain tiles, AWS Open Data Registry.

## Commercial use

**Yes — commercial use is allowed.** ArchiStudio is released under the **MIT License** (see `LICENSE`): you may use it for paid client presentations, commercial projects, modify it, and distribute it, with no royalties. Keep the license file and the OpenStreetMap / elevation-data attribution (already shown in the Site panel) with the app.

## 2D editing tips

- **Select (V)**: drag green endpoints to reshape walls, drag a wall body to move it, **Del** to delete.
- **Measure (M)**: click two points to leave a dimension on the plan.
- **Ctrl+Z** undoes; the grid snaps to 5 cm and to existing wall endpoints.

## Scope / roadmap

This is a working presentation & concept-design tool, not a BIM authoring package:

- Archicad/Revit interoperability is via **imported plan images** (export any plan view as PNG/JPG). IFC/DWG parsing is a natural next step.
- Veras-style AI rendering requires a cloud AI service and is not included; the built-in presets (lighting, materials, soft shadows, tone mapping) cover instant client-ready visuals offline.
- Planned extensions: pitched roofs, stairs, furniture library, PDF plan import, video walkthrough recording.

## Project structure

```
index.html          UI shell
css/styles.css      theme
js/app.js           2D plan editor, state, undo, calibration, save/load
js/viewer3d.js      Three.js scene, wall extrusion with openings, presets, walk mode, screenshots
lib/                Three.js + controls (vendored for offline use)
scripts/dev.js      zero-dependency static server
```
