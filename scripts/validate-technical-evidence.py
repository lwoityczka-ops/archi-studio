#!/usr/bin/env python3
"""Independent read-back of real A3 PDF/DXF and raw source GLB vertices.
Fixture is the original axis-aligned fictional pavilion; no arbitrary IFC/GLB claims.
"""
import argparse, hashlib, itertools, json, math, struct
from pathlib import Path
import fitz, ezdxf
from collections import Counter
from PIL import Image, ImageDraw
p=argparse.ArgumentParser(description=__doc__);p.add_argument('job',type=Path);p.add_argument('source_glb',type=Path);args=p.parse_args();root=args.job
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
record=json.loads((root/'technical-geometry.json').read_bytes());ds=record['technical']
raw=args.source_glb.read_bytes();magic,version,total,n,tag=struct.unpack_from('<5I',raw);assert (magic,version,total,tag)==(0x46546c67,2,len(raw),0x4e4f534a)
g=json.loads(raw[20:20+n]);bin=raw[28+n:];nodes=g['nodes'];parents={c:i for i,q in enumerate(nodes) for c in q.get('children',[])}
solids=[]
for i,node in enumerate(nodes):
 role=node.get('extras',{}).get('sourceRole')
 if 'mesh' not in node or not role:continue
 parent=parents.get(i)
 while parent is not None:
  assert not any(k in nodes[parent] for k in ('matrix','translation','rotation','scale'))
  parent=parents.get(parent)
 m=node['matrix'];vertices=[]
 for prim in g['meshes'][node['mesh']]['primitives']:
  ac=g['accessors'][prim['attributes']['POSITION']];v=g['bufferViews'][ac['bufferView']]
  assert ac['componentType']==5126 and ac['type']=='VEC3'
  start=v.get('byteOffset',0)+ac.get('byteOffset',0);stride=v.get('byteStride',12)
  for j in range(ac['count']):
   x,y,z=struct.unpack_from('<3f',bin,start+j*stride)
   q=[m[k]*x+m[k+4]*y+m[k+8]*z+m[k+12] for k in range(3)]
   vertices.append((q[0],-q[2],q[1]))
 lo=[round(min(v[k] for v in vertices),5) for k in range(3)];hi=[round(max(v[k] for v in vertices),5) for k in range(3)]
 # This independent AABB oracle is valid only for axis-aligned box fixture.
 assert all(all(abs(v[k]-lo[k])<1e-5 or abs(v[k]-hi[k])<1e-5 for k in range(3)) for v in vertices)
 solids.append((lo,hi,'frame' if role=='opening-frame' else role,node.get('extras',{}).get('wallId')))
assert len(solids)==35
source_recipe=next(node['extras']['archistudioVisualScene'] for node in nodes if 'archistudioVisualScene' in node.get('extras',{}))
assert all(hashlib.sha256(json.loads(d['binding'])['source'].encode()).hexdigest()==source_recipe['sourceSHA256'] for d in ds)
direction={'minY':(0,1,1,1),'maxY':(0,-1,1,-1),'minX':(1,-1,0,1),'maxX':(1,1,0,-1)}
priority={'wall':0,'floor':1,'ceiling':2,'frame':3,'glazing':4}
pdfpath=root/'ArchiStudio-Pavilion-Technical-A3.pdf';pdf=fitz.open(pdfpath);assert len(pdf)==8
pt=72/25.4
for page in pdf:
 assert abs(page.rect.width/pt-420)<.0001 and abs(page.rect.height/pt-297)<.0001
 assert not page.get_images() and page.get_drawings()
 assert all(page.rect.contains(fitz.Rect(b[:4])) for b in page.get_text('blocks'))
assert 'S01' in pdf[0].get_text() and 'S02' in pdf[0].get_text()
assert 'REVISION REGISTER' in pdf[-1].get_text()
reports=[]
files=sorted(root.glob('*.dxf'));assert len(files)==len(ds)
def edge_key(a,b):
 return tuple(sorted((tuple(round(v,5) for v in a),tuple(round(v,5) for v in b))))
for i,d in enumerate(ds):
 ux,us,ax,sign=direction[d['direction']];cut=d['cut'];items=[]
 for lo,hi,role,wid in solids:
  if d['kind']=='section' and not lo[ax]+1e-5<cut<hi[ax]-1e-5:continue
  u0,u1=sorted([lo[ux]*us,hi[ux]*us]);depth=min(lo[ax]*sign,hi[ax]*sign) if d['kind']=='elevation' else 0
  items.append((u0,u1,lo[2],hi[2],depth,role,wid))
 # Examine every open cell from the union of raw GLB boundaries and vector output.
 uset=sorted({round(v,5) for q in items for v in q[:2]}|{round(f[k],5) for f in d['faces'] for k in ['u0','u1']})
 zset=sorted({round(v,5) for q in items for v in q[2:4]}|{round(f[k],5) for f in d['faces'] for k in ['z0','z1']})
 assert d['bounds']=={'min':[min(uset),min(zset)],'max':[max(uset),max(zset)]}
 cells=0
 for (u0,u1),(z0,z1) in itertools.product(zip(uset,uset[1:]),zip(zset,zset[1:])):
  if min(u1-u0,z1-z0)<.00002:continue
  u,z=(u0+u1)/2,(z0+z1)/2
  candidates=[q for q in items if q[0]<u<q[1] and q[2]<z<q[3]]
  actual=[f for f in d['faces'] if f['u0']<u<f['u1'] and f['z0']<z<f['z1']]
  assert len(actual)<=1
  if not candidates:assert not actual,(d['title'],u,z)
  else:
   closest=min((q[4],priority[q[5]]) for q in candidates)
   valid={(q[5],q[6]) for q in candidates if abs(q[4]-closest[0])<.00001 and priority[q[5]]==closest[1]}
   assert actual and (actual[0]['role'],actual[0]['wallId']) in valid,(d['title'],u,z,valid,actual)
  cells+=1
 file=files[i];doc=ezdxf.readfile(file);audit=doc.audit();assert not audit.errors and not audit.fixes and doc.units==6
 entities=list(doc.modelspace());assert all(e.dxftype()=='LINE' and abs(e.dxf.start.z)<1e-10 and abs(e.dxf.end.z)<1e-10 for e in entities)
 layer={'cut':'CUT','outline':'OUTLINE','seam':'SURFACE','detail':'OPENING_DETAIL'}
 assert Counter((e.dxf.layer,edge_key(tuple(e.dxf.start)[:2],tuple(e.dxf.end)[:2])) for e in entities)==Counter((layer[e['type']],edge_key(e['a'],e['b'])) for e in d['edges'])
 # Match every actual PDF stroke coordinate to the model at exact printed 1:50.
 page=pdf[i+1];layout=record['pages'][i+1]['placement'];assert layout['factor']==20
 def paper(v):return [(layout['x']+(v[0]-d['bounds']['min'][0])*20)*pt,(layout['y']+(d['bounds']['max'][1]-v[1])*20)*pt]
 paths=page.get_drawings();strokes=[]
 for path in paths:
  for item in path['items']:
   if item[0]=='l':strokes.append((list(item[1]),list(item[2]),path['width']))
 def near(a,b):return math.dist(a,b)<.002
 for e in d['edges']:
  a,b=paper(e['a']),paper(e['b']);weight={'cut':.5,'outline':.35,'seam':.18,'detail':.13}[e['type']]
  assert any(w is not None and abs(w/pt-weight)<.0002 and ((near(a,x) and near(b,y)) or (near(a,y) and near(b,x))) for x,y,w in strokes),(d['title'],e)
 width=max(f['u1'] for f in d['faces'])-min(f['u0'] for f in d['faces'])
 assert any(abs(math.dist(x,y)/pt-width*20)<.001 and abs(x[1]-y[1])<.001 for x,y,w in strokes)
 text=page.get_text()
 def label(m):return f'{round(m*1000):,} mm'.replace(',',' ')
 assert '1:50 at 100% print' in text and label(width) in text and label(d['bounds']['max'][1]-d['bounds']['min'][1]) in text
 hatches=[(x,y) for x,y,w in strokes if w is not None and abs(w/pt-.10)<.0002]
 if d['kind']=='section':
  assert hatches
  # All hatch segment endpoints fall within or on the boundary of a single actual cut face.
  def model(v):return [(v[0]/pt-layout['x'])/20+d['bounds']['min'][0],d['bounds']['max'][1]-(v[1]/pt-layout['y'])/20]
  for x,y in hatches:
   aa,bb=model(x),model(y)
   assert any(f['role'] in ('wall','floor','ceiling') and all(f['u0']-.0001<=u<=f['u1']+.0001 and f['z0']-.0001<=z<=f['z1']+.0001 for u,z in [aa,bb]) for f in d['faces'])
 else:assert not hatches
 reports.append({'title':d['title'],'oracleCells':cells,'dxfEntities':len(entities),'dxfSHA256':sha(file),'exactPdfStrokes':len(d['edges']),'printedWidthMm':round(width*20,5),'verifiedHatchLines':len(hatches),'dxfAuditErrors':0,'dxfAuditFixes':0})
for i,page in enumerate(pdf):
 pix=page.get_pixmap(matrix=fitz.Matrix(1.25,1.25),alpha=False);pix.save(root/f'page-{i+1:02}.png')
overview=Image.new('RGB',(1000,4*367),'#d9e1e1')
for i,page in enumerate(pdf):
 im=Image.open(root/f'page-{i+1:02}.png');im.thumbnail((490,348));x=(i%2)*500+5;y=(i//2)*367+3;overview.paste(im,(x,y));ImageDraw.Draw(overview).text((x+3,y+350),f'Sheet {i+1:02}',fill='#123332')
overview.save(root/'ArchiStudio-Pavilion-Technical-Overview.png')
evidence={'format':'archistudio-technical-evidence','version':1,'sourceGLBSHA256':sha(args.source_glb),'pdfSHA256':sha(pdfpath),'sourcePrisms':len(solids),'pages':len(pdf),'paperMm':[420,297],'scale':50,'rasterImages':0,'sourceOracle':'Raw transformed GLB position buffers, axis-aligned synthetic box cells; compare independently all open cells','drawings':reports,'sourceFingerprintMatched':True,'sectionReferencesVerified':True,'limitations':'Analytic cut-only section and graphic elevation, concept shell, no native IFC sectioning or construction certification.'}
(root/'technical-independent.json').write_text(json.dumps(evidence,indent=2));print(json.dumps(evidence,indent=2))
