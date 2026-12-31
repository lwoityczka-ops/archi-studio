# Source register and conversion evidence

**Scope:** original project-specific technical notes, informed by public documentation and general mathematical identities. No commercial book was downloaded, copied, indexed or converted. Publicly accessible documentation is not assumed to be freely redistributable. Links identify references, not bundled text or images.

## Method

- Converter: https://github.com/virgiliojr94/book-to-skill, version 2.2.0, source revision `263b0dfa0409ebd077659d126eb2e7769aa338c5` (MIT).
- Actual extraction: pinned checkout, `python3 -I -S book-to-skill/scripts/extract.py precision-drawing-notes.md --mode technical --install-missing no`. The input was a single locally authored Markdown note, not a book; no OCR, MCP, API key or optional install. Source SHA-256: `a63b763394977a4aa9f2de4b1865a74a73ab2df4161a9f9adefff3e9e1a31926`.
- The extractor reported 3 detected structural sections, 686 source words (692 combined words with wrapping metadata), plain-text mode; 0 dropped images. No table of contents was available; headings were reviewed manually.
- Synthesis uses the converter's on-demand chapter/glossary/pattern/cheatsheet structure. Examples are original, executable and constrained; not upstream code. Original reproducible input: `docs/precision-drawing/research-notes.md`. No third-party source fragments or raw extraction workdir are committed.
- Project baseline: ArchiStudio `dcf473b9cb688a6cd0ee2a5922b15b274bb8fbf1`, milestone 009. Existing files are read-only reference for this milestone.

## Verified public technical references (reviewed 2026-12-31)

| Source | Topic used | Chapter |
|---|---|---|
| [Graphisoft GDL 2D shape reference](https://gdl.graphisoft.com/reference-guide/2d-shapes/) | vector shape types, 2D/3D coherence | 2, 3 |
| [Graphisoft GDL 2D transforms](https://gdl.graphisoft.com/reference-guide/2d-transformations/) | coordinate transform concepts | 1 |
| [Autodesk Revit curve parameterization](https://help.autodesk.com/view/RVT/2026/ENU/?guid=Revit_API_Revit_API_Developers_Guide_Revit_Geometric_Elements_Geometry_GeometryObject_Class_Curves_Curve_Parameterization_html) | parametric and bounded curves, unit caution | 1, 2 |
| [Autodesk Revit geometry references](https://help.autodesk.com/cloudhelp/2026/ENU/Revit-API/files/Revit_API_Developers_Guide/Revit_Geometric_Elements/Geometry/Revit_API_Revit_API_Developers_Guide_Revit_Geometric_Elements_Geometry_Geometry_Helper_Classes_html.html) | stable geometry references for dimensions | 3 |
| [Autodesk DXF LWPOLYLINE](https://help.autodesk.com/cloudhelp/2024/ENU/AutoCAD-DXF/files/GUID-748FC305-F3F2-4F74-825A-61F04D757A50.htm) | closed flag, outgoing bulge, OCS extrusion | 1, 2 |
| [Autodesk DXF arbitrary axis algorithm](https://help.autodesk.com/cloudhelp/2025/ENU/AutoCAD-DXF/files/GUID-E19E5B42-0CC7-4EBA-B29F-5E1D595149EE.htm) | negative-Z OCS basis | 1 |
| [Autodesk DXF ARC](https://help.autodesk.com/view/ACD/2025/ENU/?guid=GUID-0B14D8F1-0EBA-44BF-9108-57D8CE614BC8) | arc geometry and extrusion fields | 2 |
| [Autodesk bulge definition](https://help.autodesk.com/view/OARX/2026/ENU/?guid=OARX-RefGuide-AcDb2dVertex__setBulge_double) | signed bulge and outgoing arc | 2 |
| [Shewchuk robust predicates](https://www.cs.cmu.edu/~quake/robust.html) | robust orientation vs ordinary float signs | 2 |
| [buildingSMART IFC 4.3 shape representation](https://standards.buildingsmart.org/IFC/RELEASE/IFC4_3/HTML/ifcrepresentationresource/content.html) | geometry/topology/placement distinction | 1, 3 |
| [ArchiStudio baseline sheet tests and validation](https://github.com/lwoityczka-ops/archi-studio/blob/dcf473b9cb688a6cd0ee2a5922b15b274bb8fbf1/docs/sheet-validation.md) | actual existing scale and NTS gates | 3 |

## Book discovery queue — metadata only

| Title / official catalog | Potential skill focus |
|---|---|
| [A BIM Professional's Guide to Learning Archicad](https://subscription.packtpub.com/book/business-and-other/9781803246574/pref/preflvl1sec01/preface) | BIM workflows / coordinated documentation |
| [ArchiCAD: Best Practice – The Virtual Building Revealed](https://link.springer.com/book/10.1007/978-3-211-70799-9) | conceptual virtual building, historical edition |
| [Autodesk Revit 2026 Architecture Fundamentals](https://static.sdcpublications.com/pdftoc/978-1-63057-736-0-toc-hwma5ocode.pdf) | elements and documentation |
| [Mastering Autodesk Revit 2020](https://www.wiley.com/en-us/mastering-autodesk-revit-2020-p-9781119570226) | modelling and advanced workflows |
| [Architectural Graphics, 7th ed.](https://www.wiley.com/en-us/Architectural%20Graphics%2C%207th%20Edition-p-9781394206247) | graphical conventions |
| [Computational Geometry: Algorithms and Applications](https://link.springer.com/book/10.1007/978-3-540-77974-2) | geometric algorithms |
| [BIM Handbook, 3rd ed.](https://www.wiley.com/en-us/shop/general-introductory-architecture/bim-handbook-a-guide-to-building-information-modeling-for-owners-designers-engineers-contractors-and-facility-managers-3rd-edition-p-9781119287537) | BIM coordination |

These titles were discovered from their publisher/catalog pages only. Obtain a lawfully accessible copy and permission for the intended conversion before more detailed study; keep private source-derived skills separate from the public application. No unverified remote book provider was configured.
