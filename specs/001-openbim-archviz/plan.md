# Plan
1. Baseline existing research regression tests; inspect current file formats, render and saved project model.
2. Add pure IFC exporter and bounded metadata inspector, with synthetic tests for entity links, units, dimensions, text escaping, malformed input, privacy and non-mutation.
3. Add explicit IFC export and inspect controls to the existing Export ribbon. Errors are shown as text, no network or model mutation.
4. Improve renderer incrementally (neutral studio lighting, opening details, clean guides, stable shadow allocation, bounded screenshots), preserve existing view behavior and GLB.
5. Add local agent skill documents and a vetted candidate matrix; test syntax, existing tests, new tests and browser smoke if available. No external installation or paid service.
6. Commit on a separate branch; document test evidence and limitations. Future: supported native IFC geometry import via vetted engine, real Archicad/Revit round-trip, BCF/IDS, advanced PBR assets and Blender/Cycles pipeline.
