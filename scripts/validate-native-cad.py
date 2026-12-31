#!/usr/bin/env python3
"""Independent DXF geometry/metadata audit using already-installed ezdxf; no network."""
import argparse, json, math, subprocess
from pathlib import Path
import ezdxf

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--output',type=Path,required=True)
args=p.parse_args();args.output=args.output.resolve();args.output.mkdir(parents=True,exist_ok=True)
root=Path(__file__).resolve().parent.parent
source=args.output/'independent-source.dxf';exported=args.output/'independent-export.dxf'
doc=ezdxf.new('R2000');doc.units=4
doc.layers.new('REFERENCE');doc.layers.new('CURVES')
m=doc.modelspace()
m.add_line((1e9,2e9),(1e9+4000,2e9),dxfattribs={'layer':'REFERENCE'})
m.add_arc((1e9+2000,2e9),2000,0,180,dxfattribs={'layer':'CURVES'})
m.add_circle((1e9+2000,2e9),500,dxfattribs={'layer':'CURVES'})
m.add_lwpolyline([(1e9,2e9,1),(1e9+4000,2e9,-1)],format='xyb',close=True,dxfattribs={'layer':'CURVES'})
m.add_arc((-1e9-2000,2e9+2000),1000,20,270,dxfattribs={'layer':'CURVES','extrusion':(0,0,-1)})
m.add_lwpolyline([(-1e9,2e9+5000,2),(-1e9-4000,2e9+5000,-.5)],format='xyb',close=True,dxfattribs={'layer':'CURVES','extrusion':(0,0,-1)})
m.add_text('Omitted annotation')
m.add_circle((1e9,2e9,100),200,dxfattribs={'layer':'CURVES'})
doc.saveas(source)
code="""
import { readFileSync,writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { parseNativeDXF,buildNativeDXF } from './js/native-cad.js';
const [src,out]=process.argv.slice(1),data=readFileSync(src);
const r=parseNativeDXF(data.toString('utf8'),{name:'independent-source.dxf',fingerprint:createHash('sha256').update(data).digest('hex')});
writeFileSync(out,buildNativeDXF(r));console.log(JSON.stringify(r));
"""
r=json.loads(subprocess.check_output(['node','--input-type=module','-e',code,str(source),str(exported)],cwd=root,text=True))
assert r['unit']=='mm' and r['origin']==[1e9,2e9] and len(r['entities'])==6 and len(r['omissions'])==2
original=list(ezdxf.readfile(source).modelspace());out=ezdxf.readfile(exported);actual=list(out.modelspace())
assert out.units==4 and [e.dxftype() for e in actual]==['LINE','ARC','CIRCLE','LWPOLYLINE','ARC','LWPOLYLINE']
def close(a,b):assert math.isclose(a,b,rel_tol=0,abs_tol=.00001),(a,b)
def point(a,b):
    for x,y in zip(a,b):close(x,y)
for i,e in enumerate(actual):
    prior=original[i];assert e.dxf.layer==prior.dxf.layer
    if e.dxftype()=='LINE':point(e.dxf.start,prior.dxf.start);point(e.dxf.end,prior.dxf.end)
    elif e.dxftype()=='ARC':
        close(e.dxf.radius,prior.dxf.radius)
        point(e.start_point,prior.start_point);point(e.end_point,prior.end_point)
        close(e.dxf.start_angle,prior.dxf.start_angle);close(e.dxf.end_angle,prior.dxf.end_angle)
    elif e.dxftype()=='CIRCLE':point(e.dxf.center,prior.dxf.center);close(e.dxf.radius,prior.dxf.radius)
    elif e.dxftype()=='LWPOLYLINE':
        assert e.closed and prior.closed
        for a,b in zip(e.vertices_in_wcs(),prior.vertices_in_wcs()):point(a,b)
        # Normal -Z becomes +Z in export; WCS-correct bulge signs must reverse.
        sign=prior.dxf.extrusion.z
        for a,b in zip(e.get_points('xyb'),prior.get_points('xyb')):close(a[2],b[2]*sign)
audit=out.audit();assert not audit.errors and not audit.fixes,([x.message for x in audit.errors],[x.message for x in audit.fixes])
print(f'PASS: ezdxf {ezdxf.__version__} independently read {len(actual)} native entities in source millimetres. WCS endpoints, ARC angles, radius, signed bulges, closure, original layers; 2 explicit omissions; 0 audit errors and 0 repairs.')
