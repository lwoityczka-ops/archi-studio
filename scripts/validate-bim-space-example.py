#!/usr/bin/env python3
"""Independent, tightly scoped STEP fixture check (not a general IFC parser)."""
import csv,hashlib,json,math,re,sys,xml.etree.ElementTree as ET
from pathlib import Path
p=Path(sys.argv[1]);raw=(p/'ArchiStudio-023-Studio.ifc').read_bytes();t=raw.decode()
records={int(i):(kind,args) for i,kind,args in re.findall(r'^#(\d+)=(\w+)\((.*)\);$',t,re.M)}
def args(i,typ):
 k,a=records[int(i)];assert k==typ,(k,typ);return a
def refs(a):return [int(i) for i in re.findall(r'#(\d+)',a)]
def near(a,b):assert math.isclose(a,b,rel_tol=1e-8,abs_tol=1e-8),(a,b)
rows={r['Occurrence code']:r for r in csv.DictReader((p/'ArchiStudio-023-Studio-Schedule.csv').open())}
assert len(rows)==3
spaces={};guids=set();net=0;footprint=0
for i,(kind,a) in records.items():
 if kind!='IFCSPACE':continue
 m=re.match(r"'([^']+)',\$,'([^']+)',",a);assert m
 guid,code=m.groups();assert guid not in guids;guids.add(guid);r=rows[code];spaces[i]=code
 place,representation=refs(a);parent,axis=refs(args(place,'IFCLOCALPLACEMENT'));point=refs(args(axis,'IFCAXIS2PLACEMENT3D'))[0]
 coords=[float(x) for x in args(point,'IFCCARTESIANPOINT').strip('()').split(',')]
 rep=refs(args(representation,'IFCPRODUCTDEFINITIONSHAPE'))[0];solid=refs(args(rep,'IFCSHAPEREPRESENTATION'))[-1]
 prof=refs(args(solid,'IFCEXTRUDEDAREASOLID'))[0]
 w,l=map(float,args(prof,'IFCRECTANGLEPROFILEDEF').split(',')[-2:]);h=float(args(solid,'IFCEXTRUDEDAREASOLID').split(',')[-1])
 near(w,float(r['Width m']));near(l,float(r['Length m']));near(h,float(r['Height m']))
 near(coords[0],float(r['X m'])+w/2);near(coords[1],-float(r['Y m'])-l/2);near(coords[2],0)
 near(w*l,float(r['Geometric footprint m²']));footprint+=w*l
 near(w*l*h,float(r['Geometric volume m³']))
 relations=[refs(v) for k,v in records.values() if k=='IFCRELDEFINESBYPROPERTIES' and refs(v)[0]==i];assert len(relations)==1
 qset=args(relations[0][1],'IFCELEMENTQUANTITY');assert "'Qto_SpaceBaseQuantities'" in qset and 'concept author-entered' in qset
 q={re.match(r"'([^']+)'",records[j][1]).group(1):float(records[j][1].split(',')[-2]) for j in refs(qset)}
 near(q['Height'],h)
 if r['Author-confirmed concept net floor area m²']:
  near(q['NetFloorArea'],w*l);net+=q['NetFloorArea']
 else:assert 'NetFloorArea' not in q
assert len(spaces)==3
agg=[refs(v) for k,v in records.values() if k=='IFCRELAGGREGATES' and set(refs(v)[1:])==set(spaces)]
assert len(agg)==1 and records[agg[0][0]][0]=='IFCBUILDINGSTOREY'
near(footprint,73.92);near(net,55.68)
svg=ET.parse(p/'ArchiStudio-023-Studio-Plan.svg').getroot();assert svg.tag.endswith('svg')
assert len(list(svg.iter('{http://www.w3.org/2000/svg}line')))==6
assert len(list(svg.iter('{http://www.w3.org/2000/svg}g')))==3
qa=json.loads((p/'QA-Report.json').read_text());receipt=next(x for x in qa['receipts'] if x['kind']=='ifcSpaces')
assert receipt['sha256']==hashlib.sha256(raw).hexdigest() and receipt['verified'] and receipt['state']=='current'
assert next(x for x in qa['checks'] if x['id']=='authored-spaces')['state']=='review'
result={'spaces':len(spaces),'independentStepPrismDimensionsAndWorldPlacement':True,'geometricFootprintM2':round(footprint,2),'confirmedConceptNetAreaSubtotalM2':round(net,2),'missingNetAreaCount':1,'actualIFCSHA256':receipt['sha256'],'svgGeometry':True,'scope':'Independent synthetic STEP record/quantity/placement, CSV, SVG and actual file digest checks. Not general IFC schema validation or professional certification.'}
(p/'Independent-validation.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))
