# Chapter 4: Site, terrain, geospatial and solar studies

## Current project capability
ZA-biased Nominatim geocoding, Mapzen Terrarium elevation-grid terrain/contours, manual north, flat-site fallback, location/day/solar-time sun path, imported vertical elevation references.

**Boundary:** Terrain is approximate external elevation (including possible missing samples/interpolation), not a land survey, verified property boundary, flood/grade study or energy/daylight simulation. Solar-time slider is not civil clock; current solar position uses approximate declination, not the full NREL Solar Position Algorithm.

## Decision rules
Keep geocoder/elevation provider, attribution, fetch date, lat/lon order, datum/units and local frame recorded; request address only on action; keep exact location out of public/sent exports by default. Verify true north against user confirmation, solar azimuth convention, hemisphere/date, solar vs civil time. Respect provider policy and rate/cache/attribution; stale/failure fallback explicit. Do not turn DEM samples into authoritative contours or drainage certification. Distinguish shadow visualization from lux/energy calculation; separate specialist simulation with validated inputs.

## Implementation entry points
- `js/site.js`
- `js/solar.js`
- `js/regions.js`
- `js/app.js`
- `js/viewer3d.js`

Read existing specialised skills before modifying their responsibilities: `architectural-rendering`, `precision-vector-drawing`. The belt routes to them, not duplicates or overrides them.

## Acceptance gates
- Test north rotation, known Southern/Northern dates and high-latitude edge cases against independent solar reference.
- Validate tile decode/metres, lat/lon and axis convention, source attribution, provider fail/cancel and offline flat-site.
- Check project save/reload, no exact location in default research/media exports; do not imply survey accuracy; verify missing tile/sample coverage.

Relevant existing test scripts: `npm run test:bim`, `npm run test:research`. These are baseline regression hooks; they are not a substitute for the new acceptance cases or a claim that every capability already has independent testing.

## Future opportunity
- Verified coordinate reference system transformations, survey import, documented accuracy and independent daylight/Radiance feasibility spike.

## Research pointers
- [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/): Official dataset registry; attribution and source accuracy
- [OpenStreetMap Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/): Official provider policy; rate limits, attribution, caching, switching
- [PROJ coordinate conversions](https://proj.org/en/stable/tutorials/EUREF2019/exercises/conversions.html): Reference CRS, axes, unit conversion; no install
- [NREL Solar Position Algorithm](https://docs.nrel.gov/docs/fy08osti/34302.pdf): Independent solar reference; not integrated or reproduced
- [US DOE Radiance](https://www.energy.gov/cmei/buildings/articles/radiance): Daylight simulation candidate; no install, unverified integration
