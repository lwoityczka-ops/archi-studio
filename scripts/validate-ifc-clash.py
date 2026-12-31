"""Independent wall-fixture check and BCF 2.1 source pair validation.
Requires the pinned independent IfcOpenShell environment plus lxml/Pillow.
This fixture consists exclusively of solid, planar, constant-height rectangular walls.
"""
import argparse
import hashlib
import io
import json
import math
from pathlib import Path
from zipfile import ZipFile
import ifcopenshell
import ifcopenshell.geom
import ifcopenshell.util.shape
from shapely.geometry import MultiPoint
from lxml import etree
from PIL import Image
SCHEMA_COMMIT="92fdcf4bfaa8f0576e7562730f341fc7781e2065"
BLOBS={"markup":"037464ee8f6726f1c8ef08fb900a06090fa1d5e6","visinfo":"17f47358273ad998449b0a1090c1fa1749db2351","version":"55cbd2be900f0b8b9f9c246e6705a9066681b64c"}
def digest(data):
    return hashlib.sha1(f"blob {len(data)}\0".encode()+data).hexdigest()


def validate(fixture, browser, schemas):
    path=fixture/'clash.ifc'
    filehash=hashlib.sha256(path.read_bytes()).hexdigest()
    report=json.loads((browser/'findings.json').read_text())
    assert report['source']['sha256']==filehash
    model=ifcopenshell.open(str(path))
    settings=ifcopenshell.geom.settings()
    settings.set('use-world-coords',True)
    walls={}
    for wall in model.by_type('IfcWall'):
        shape=ifcopenshell.geom.create_shape(settings,wall)
        vertices=ifcopenshell.util.shape.get_vertices(shape.geometry)
        walls[wall.Name]={'guid':wall.GlobalId,'step':wall.id(),'poly':MultiPoint(vertices[:,:2]).convex_hull,'min':vertices.min(axis=0),'max':vertices.max(axis=0)}
    assert len(walls)==6 and all(abs(w['min'][2])<1e-7 and abs(w['max'][2]-2.7)<1e-6 for w in walls.values())
    a,b,c,d,e,f=[walls[f'Wall {i}'] for i in range(1,7)]
    overlap=a['poly'].intersection(b['poly']).area
    gap=a['poly'].distance(c['poly'])*1000
    rotated_gap=e['poly'].distance(f['poly'])*1000
    assert overlap>.03999 and overlap<.04001
    assert abs(gap-50)<.001
    assert a['poly'].distance(d['poly'])*1000>100
    assert e['poly'].envelope.intersects(f['poly'].envelope) and rotated_gap>100
    expected={frozenset((a['guid'],b['guid'])):0,frozenset((a['guid'],c['guid'])):gap}
    # Independently enumerate all pairs of these prismatic walls, whose plan
    # clearance equals solid surface clearance due to identical Z ranges.
    from itertools import combinations
    enumerated={}
    for x,y in combinations(walls.values(),2):
        dist=x['poly'].distance(y['poly'])*1000
        if dist<=100:enumerated[frozenset((x['guid'],y['guid']))]=dist
    assert set(enumerated)==set(expected)
    observed={frozenset((r['a']['guid'],r['b']['guid'])):r['distanceMm'] for r in report['findings']}
    assert set(observed)==set(expected)
    assert max(abs(observed[k]-expected[k]) for k in expected)<.001
    parser=etree.XMLParser(resolve_entities=False,no_network=True)
    validators={}
    for name,blob_hash in BLOBS.items():
        data=(schemas/f'{name}.xsd').read_bytes()
        assert digest(data)==blob_hash
        validators[name]=etree.XMLSchema(etree.fromstring(data,parser))
    outputs=[]
    for bcf in ('clashes.bcf','relinked.bcf'):
        with ZipFile(browser/bcf) as z:
            assert z.testzip() is None
            def xml(name,schema):
                root=etree.fromstring(z.read(name),parser)
                validators[schema].assertValid(root)
                return root
            assert xml('bcf.version','version').get('VersionId')=='2.1'
            markup_name=next(n for n in z.namelist() if n.endswith('/markup.bcf'))
            folder=markup_name.split('/')[0]
            assert set(z.namelist())=={'bcf.version',folder+'/markup.bcf',folder+'/viewpoint.bcfv',folder+'/snapshot.png'}
            markup=xml(markup_name,'markup');view=xml(folder+'/viewpoint.bcfv','visinfo')
            assert markup.find('Topic').get('Guid')==folder
            assert markup.findtext('Header/File/Filename')==path.name
            assert filehash in markup.findtext('Topic/Description')
            assert markup.find('Viewpoints').get('Guid')==view.get('Guid')
            ids={v.get('IfcGuid') for v in view.findall('Components/Selection/Component')}
            assert ids=={a['guid'],b['guid']}
            camera=view.find('PerspectiveCamera')
            vector=lambda key:tuple(float(camera.findtext(f'{key}/{axis}')) for axis in 'XYZ')
            position,direction,up=vector('CameraViewPoint'),vector('CameraDirection'),vector('CameraUpVector')
            mn=[min(a['min'][i],b['min'][i]) for i in range(3)]
            mx=[max(a['max'][i],b['max'][i]) for i in range(3)]
            center=[(x+y)/2 for x,y in zip(mn,mx)]
            delta=[x-y for x,y in zip(center,position)]
            cosine=sum(x*y for x,y in zip(delta,direction))/math.hypot(*delta)
            assert abs(math.hypot(*direction)-1)<1e-9 and abs(math.hypot(*up)-1)<1e-9
            assert abs(sum(x*y for x,y in zip(direction,up)))<1e-9 and cosine>0.999999
            assert float(camera.findtext('FieldOfView'))==50
            png=z.read(folder+'/snapshot.png')
            with Image.open(io.BytesIO(png)) as im:im.verify()
            with Image.open(io.BytesIO(png)) as im:
                assert im.size==(768,768) and im.format=='PNG'
                colors=im.convert('RGB').getcolors(768*768)
                assert len(colors)>16 and 768*768-max(n for n,_ in colors)>1000
            outputs.append({'package':bcf,'xsd_documents':3,'two_source_ids':sorted(ids),'source_sha256_verified':True,'camera_aim_cosine':cosine,'snapshot_size':[768,768],'distinct_snapshot_colors':len(colors)})
    return {'engine':ifcopenshell.version,'source_sha256':filehash,'prismatic_wall_count':len(walls),'independent_crossing_area_m2':overlap,'independent_gap_mm':gap,'rotated_aabb_overlap':True,'independent_rotated_gap_mm':rotated_gap,'observed_pair_count':len(observed),'maximum_gap_error_mm':max(abs(observed[k]-expected[k]) for k in expected),'official_schema_commit':SCHEMA_COMMIT,'schema_blob_sha_verified':BLOBS,'bcf_packages':outputs,'desktop_application_import_tested':False}

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--fixtures',type=Path,required=True);p.add_argument('--browser-output',type=Path,required=True);p.add_argument('--schemas',type=Path,required=True)
    a=p.parse_args()
    print(json.dumps(validate(a.fixtures,a.browser_output,a.schemas),indent=2))
