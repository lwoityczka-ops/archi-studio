#!/usr/bin/env python3
"""Independent synthetic-export verification. Run only on trusted synthetic files."""
import argparse
import json
import math
from pathlib import Path
import ifcopenshell
import ifcopenshell.geom
import ifcopenshell.util.shape
import ifcopenshell.util.unit
import ifcopenshell.validate

EXPECTED = {
    'Wall 1': (2.82, [0, -.1, 0], [6, .1, 2.7]),
    'Wall 2': (1.896, [5.9, -4, 0], [6.1, 0, 2.7]),
    'door 3': (.0945, [1.3, -.0225, 0], [2.3, .0225, 2.1]),
    'window 4': (.033, [5.9875, -2.6, .8], [6.0125, -1.4, 1.9]),
}

def validate(path, expected_scale):
    # Official IfcOpenShell EXPRESS + schema checks, separate from the JS parser.
    logger = ifcopenshell.validate.json_logger()
    ifcopenshell.validate.validate(str(path), logger, express_rules=True)
    if logger.statements:
        raise AssertionError(f'Independent schema validation reported {len(logger.statements)} issues: {logger.statements[:3]}')
    model = ifcopenshell.open(str(path))
    assert model.schema == 'IFC4'
    assert math.isclose(ifcopenshell.util.unit.calculate_unit_scale(model), expected_scale)
    for name, expected in {'IfcProject':1,'IfcSite':1,'IfcBuilding':1,'IfcBuildingStorey':1,'IfcWall':2,'IfcDoor':1,'IfcWindow':1,'IfcOpeningElement':2,'IfcRelVoidsElement':2,'IfcRelFillsElement':2,'IfcRelContainedInSpatialStructure':1}.items():
        assert len(model.by_type(name)) == expected, name
    for relation in model.by_type('IfcRelVoidsElement'):
        assert relation.RelatingBuildingElement.is_a('IfcWall') and relation.RelatedOpeningElement.is_a('IfcOpeningElement')
    for relation in model.by_type('IfcRelFillsElement'):
        assert relation.RelatingOpeningElement.is_a('IfcOpeningElement') and relation.RelatedBuildingElement.is_a() in ('IfcDoor','IfcWindow')
    settings = ifcopenshell.geom.settings()
    settings.set('use-world-coords', True)
    report = {'schema':model.schema,'scale_to_metres':expected_scale,'schema_and_express_issues':0,'elements':{}}
    for element in model.by_type('IfcWall')+model.by_type('IfcDoor')+model.by_type('IfcWindow'):
        shape = ifcopenshell.geom.create_shape(settings, element) # keep shape alive while reading mesh
        geometry = shape.geometry
        verts = ifcopenshell.util.shape.get_vertices(geometry)
        volume = ifcopenshell.util.shape.get_volume(geometry)
        expected, min_expected, max_expected = EXPECTED[element.Name]
        lo, hi = verts.min(axis=0), verts.max(axis=0)
        assert math.isclose(volume, expected, abs_tol=1e-6), (element.Name, volume, expected)
        assert all(math.isclose(a,b,abs_tol=1e-6) for a,b in zip(lo,min_expected)), element.Name
        assert all(math.isclose(a,b,abs_tol=1e-6) for a,b in zip(hi,max_expected)), element.Name
        report['elements'][element.Name] = {'volume_m3':round(volume,6),'bounds_min_m':[round(float(v),6) for v in lo],'bounds_max_m':[round(float(v),6) for v in hi],'triangles':len(geometry.faces)//3}
    return report

if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('fixture',type=Path,nargs='?',default=Path('examples/openbim-concept.ifc'))
    parser.add_argument('--millimetres',type=Path,help='Also validate a millimetre variant of this same synthetic geometry')
    parser.add_argument('--write-mm',type=Path,help='Create millimetre fixture with independent unit conversion; never overwrite input')
    args=parser.parse_args()
    report={'engine':f'IfcOpenShell {ifcopenshell.version}','metres':validate(args.fixture,1.0)}
    if args.write_mm:
        if args.write_mm.resolve()==args.fixture.resolve(): raise ValueError('Output must not overwrite input')
        model=ifcopenshell.open(str(args.fixture))
        ifcopenshell.util.unit.convert_file_length_units(model,'MILLIMETER').write(str(args.write_mm))
        report['millimetres']=validate(args.write_mm,.001)
    elif args.millimetres: report['millimetres']=validate(args.millimetres,.001)
    print(json.dumps(report,indent=2))
