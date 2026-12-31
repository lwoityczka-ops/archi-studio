# Milestone 010 — IFC clash and clearance screening

## Use
1. Review → **BIM clash screening**. Select and load one IFC STEP file (up to 16 MiB); source filename, schema and SHA-256 are displayed. No model is uploaded or edited.
2. Choose A/B IFC classes or All, surface distance threshold 1–500 mm; screen the loaded model. Review candidate count and coverage. Select a finding to highlight and focus the actual pair; optionally isolate.
3. Download full findings JSON / formula-safe CSV. Create an issue, assign owner/priority/status, optionally capture the square source-coordinate model viewpoint, edit status or notes (existing capture remains fixed), locate or delete.
4. Save a coordination issue backup JSON. The backup includes PNG bytes and source fingerprint. Reload the identical IFC in this standalone workspace and open the backup to restore issues. This is explicit file-based persistence, not automatic cloud/browser/database storage. The earlier two-revision register is still session-local.
5. Import BCF 2.1 topic metadata. Incoming topics are detached, not trusted source geometry. Only two valid, unique selected IFC component IDs that match an observed pair can be explicitly linked after reviewer confirmation of source revision. Capture a fresh local viewpoint if desired; keep the original BCF for original comments/views/attachments. Export eligible captured topics with both IDs, source filename/hash, actual image and camera. Text-only and detached issues remain in backup/CSV/PDF.
6. Coordination PDF is an A4 screening summary plus issue pages (status, owner, IDs, distances, source-specific snapshot and notes). Full pair register remains in JSON/CSV. PDF uses existing bundled jsPDF; unsupported font characters are replaced with question marks, and long input metadata is bounded.

## Algorithm and honest scope
- Native web-ifc geometry in model metres (unshifted Y-up, viewport uses a common recentering origin). Source transforms remain immutable. IFC element inventory excludes opening/void features and spaces. Same-element triangle pairs are not compared.
- Sorted element AABB sweep and AABB distance prune pairs, then per-element triangle BVHs prune narrow-phase tests. Exact triangle-edge intersection, point/triangle and edge/edge distance within the threshold on the triangulated representation. Contact within 1e-7 m is treated as zero. No confirmed solid-volume penetration or penetration depth. Both crossing and touching may be reported; intended joins and host connections are not automatically excluded.
- Strictly nested/contained bounds with no qualifying surface distance are flagged only as possible containment (bounds only, distance not established). This is not an inside-solid test.
- Caps: 1,200 indexed elements, 2,500 parts, 600,000 vertices, 180,000 triangles, 750,000 broad-phase checks, 30,000 candidates, 1,500,000 BVH node checks, 350,000 triangle checks, 1,000 findings, 60-second worker timeout. Any cap stops or rejects work explicitly; partial search, omitted/degenerate geometry or incomplete source inventory can never be reported as complete. A completed scoped screen is not clash-free certification or a building-code clearance check. Class filters are symmetric and checked only against the loaded IFC.
- Issue maximum 32, PNG max 2 MiB, total 32 MiB, backup 46 MiB. Restore validates format, source hash, source STEP+GlobalId, component identity, metadata and PNG chunks/CRC and camera constraints; archived observation and image authenticity are **not independently proven** by a backup. Do not accept third-party backup data as verified engineering evidence.
- BCF metadata import uses a bounded ZIP32 central/local directory parser: ZIP store and raw deflate only, 256 entries, 36 MiB aggregate/uncompressed size, 512 KiB per parsed XML, CRC/size/path/overlap checks, no ZIP extraction, no DTD/entity, no network, no decoding incoming snapshots, no external URL follow. Restricted ASCII safe file paths, canonical UUID folders and BCF 2.1 exact version. One explicit viewpoint can supply component IDs, no imported camera, comments, attachments, arbitrary extensions or automatic issue merging; longer input fields are truncated to local issue limits and unrecognized status maps to Open with original status retained. Duplicate topic IDs reject the entire import; unsupported packages need review outside the app. Re-export after explicit source relink creates a **new** captured viewpoint, not a lossless roundtrip.

## Evidence
- All 11 Node suites: analytic triangle contact, transverse/coplanar intersection, distances, nested bounds, degenerate/limit behavior, six actual IFC walls, large translation, rotated AABB false positive rejected, source-bound issue restore, CSV formula safety.
- Chromium 158.0.8127.0, actual web-ifc and software WebGL with blocked external requests: 0 mm and 50 mm findings, red/green source pair pixels, BCF export, independently deflated BCF import, duplicate and traversal/DTD rejection, explicit relink/new capture, immutable backup restoration, wrong-source rejection, reopen/locate, stale parameter/cancellation guards, mobile, GPU cleanup, editable project unchanged. Independent PyMuPDF checked actual A4 report size, screenshot placement, readable issue text, measurement and page bounds; both rendered pages inspected. Prior IFC revision and BCF coordination browser regressions passed.
- Independent hash-pinned IfcOpenShell 0.9.0.post1 world geometry plus Shapely convex footprint calculations on six equal-height prismatic synthetic IFC walls: crossing area 0.04 m²; gap 50 mm; rotated walls' bounds overlap but actual gap 153.55339 mm, correctly not reported at 100 mm. Independent enumeration of all 15 pairs confirms both observed pairs. This fixture is not general solid intersection certification.
- Both emitted BCF files (original and relinked) pass pinned official [buildingSMART BCF 2.1 schemas](https://github.com/buildingSMART/BCF-XML/tree/92fdcf4bfaa8f0576e7562730f341fc7781e2065/Schemas), 6 XML documents, ZIP CRC and exact paths, two correct source GlobalIds, matching source SHA-256, actual 768×768 PNG, and independent camera-to-union-of-source-geometry bounds alignment. See [browser evidence](ifc-evidence/clash-browser.json) and [independent evidence](ifc-evidence/clash-independent.json).

## Reproduce
```sh
npm test
node scripts/test-ifc-clash.mjs --fixtures /tmp/clash-fixtures
npm run dev
# separate terminal; Playwright + Chromium + Pillow + PyMuPDF
python scripts/test-ifc-clash-browser.py --executable /path/to/chromium --fixtures /tmp/clash-fixtures --output /tmp/clash-browser
# separately installed hash-pinned IfcOpenShell requirements (Python 3.12 Linux), lxml, Pillow
python scripts/validate-ifc-clash.py --fixtures /tmp/clash-fixtures --browser-output /tmp/clash-browser --schemas /tmp/official-bcf-schemas
```
Official XSDs obtained separately at the pinned commit; validator checks their exact blob hashes. No new production package or third-party skill scripts. Both engines run locally.

## Remaining release gates
No licensed Archicad/Revit BCF/IFC desktop round-trip performed, no multiple-model federation, no precise solid volume/depth, no semantic clash suppression, no arbitrary BCF round-trip/full camera/comment import, no physical GPU/large real project test, full release security audit or remote CI verification. Files and reports are for coordination screening, not construction certification. Main branch remains protected.
