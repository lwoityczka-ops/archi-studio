#!/usr/bin/env python3
"""Independent schema, placement, unit and source-host checks on Milestone 008 synthetic fixtures."""
import argparse
import json
import math
from pathlib import Path
import ifcopenshell
import ifcopenshell.geom
import ifcopenshell.util.shape
import ifcopenshell.util.unit
import ifcopenshell.validate
import numpy as np

def checked(path):
    logger=ifcopenshell.validate.json_logger()
    ifcopenshell.validate.validate(str(path),logger,express_rules=True)
    assert not logger.statements,logger.statements[:3]
    model=ifcopenshell.open(str(path))
    settings=ifcopenshell.geom.settings()
    settings.set('use-world-coords', True)
    records={}
    for e in model.by_type('IfcElement'):
        if e.is_a('IfcOpeningElement') or not e.Representation:
            continue
        shape=ifcopenshell.geom.create_shape(settings,e)
        verts=ifcopenshell.util.shape.get_vertices(shape.geometry)
        # IFC Z-up to web-ifc Y-up, and reverse IFC Y to web viewer Z.
        v=verts[:,[0,2,1]].copy();v[:,2]*=-1
        assert e.GlobalId not in records
        records[e.GlobalId]={'type':e.is_a(),'name':e.Name,'min':v.min(axis=0).tolist(),'max':v.max(axis=0).tolist(),
          'area':float(ifcopenshell.util.shape.get_area(shape.geometry)),'volume':float(ifcopenshell.util.shape.get_volume(shape.geometry))}
    hosts={r.RelatedOpeningElement.GlobalId:r.RelatingBuildingElement.GlobalId for r in model.by_type('IfcRelVoidsElement')}
    fills={r.RelatingOpeningElement.GlobalId:r.RelatedBuildingElement.GlobalId for r in model.by_type('IfcRelFillsElement')}
    return model,records,hosts,fills

def main(directory):
    report=json.loads((directory/'report.json').read_text())
    models={name:checked(directory/(name+'.ifc')) for name in ['prior','current','moved']}
    a,b,m=[models[name][1] for name in ['prior','current','moved']]
    assert len(a)==len(b)==len(m)==5
    assert len(a.keys()&b.keys())==4 and len(a.keys()-b.keys())==1 and len(b.keys()-a.keys())==1
    assert set(a)==set(m)
    assert models['prior'][2:]==models['current'][2:]==models['moved'][2:]
    max_bounds=max_area=0.
    for row in report['rows']:
        for key,reference in [('prior',a),('current',b)]:
            item=row[key]
            if item is None:continue
            independent=reference[row['guid']]
            assert independent['type']==item['type'] and independent['name']==item['name']
            for bound in ['min','max']:
                err=float(np.max(np.abs(np.array(independent[bound])-item['shape'][bound])))
                max_bounds=max(max_bounds,err)
                assert err<1e-5,(key,row['guid'],bound,err)
            err=abs(independent['area']-item['shape']['area'])
            max_area=max(max_area,err)
            assert err<1e-4,(key,row['guid'],err)
    for guid,old in a.items():
        for bound in ['min','max']:
            assert np.allclose(np.array(m[guid][bound])-old[bound],[10,0,-5],atol=1e-6),m[guid]
        assert math.isclose(old['area'],m[guid]['area'],abs_tol=1e-6)
    for name,(model,records,hosts,fills) in models.items():
        assert math.isclose(ifcopenshell.util.unit.calculate_unit_scale(model),1.0)
        assert len(hosts)==len(fills)==2
    # Use independent unit conversion, preserving stable source IDs, as a cross-engine fixture.
    mm=directory/'prior-mm.ifc'
    ifcopenshell.util.unit.convert_file_length_units(models['prior'][0],'MILLIMETER').write(str(mm))
    mm_model,mm_records,mm_hosts,mm_fills=checked(mm)
    assert math.isclose(ifcopenshell.util.unit.calculate_unit_scale(mm_model),.001)
    assert set(mm_records)==set(a) and (mm_hosts,mm_fills)==models['prior'][2:]
    for guid,r in a.items():
        for bound in ['min','max']:assert np.allclose(r[bound],mm_records[guid][bound],atol=1e-6)
        assert math.isclose(r['area'],mm_records[guid]['area'],abs_tol=1e-6)
    evidence={'ifcopenshell_version':ifcopenshell.version,'schema_and_express_issues':0,'independently_validated_files':4,
      'prior_current_elements': [len(a),len(b)],'matched_globalids':len(a.keys()&b.keys()),'prior_only':1,'current_only':1,
      'opening_and_fill_links_preserved':True,'max_bounds_disagreement_m':max_bounds,'max_area_disagreement_m2':max_area,
      'all_shifted_elements_displacement_model_xyz_m':[10,0,-5],'mm_scale_to_metres':.001,'mm_geometry_identical':True}
    (directory/'independent.json').write_text(json.dumps(evidence,indent=2)+'\n')
    print(json.dumps(evidence))
if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('directory',type=Path);main(parser.parse_args().directory)
