"""Independently verify that actual source vertex, normal, index buffers and
transforms match the unstyled GLB, and inspect embedded original textures."""
import argparse, collections, hashlib, io, json, struct
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__);p.add_argument('baseline',type=Path);p.add_argument('scene',type=Path);p.add_argument('output',type=Path);a=p.parse_args()
def read(f):
 raw=f.read_bytes();m,v,total,n,tag=struct.unpack_from('<5I',raw)
 assert (m,v,total,tag)==(0x46546c67,2,len(raw),0x4e4f534a)
 return raw,json.loads(raw[20:20+n]),raw[28+n:]
def arr(g,bin,index):
 ac=g['accessors'][index];bv=g['bufferViews'][ac['bufferView']]
 size={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4}[ac['componentType']]*{'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[ac['type']]
 start=bv.get('byteOffset',0)+ac.get('byteOffset',0);stride=bv.get('byteStride',size)
 data=b''.join(bin[start+i*stride:start+i*stride+size] for i in range(ac['count']))
 assert len(data)==size*ac['count']
 return (ac['componentType'],ac['type'],ac['count'],hashlib.sha256(data).hexdigest())
def sig(g,b,n):
 keys=['matrix','translation','rotation','scale'];geometry=[]
 for prim in g['meshes'][n['mesh']]['primitives']:
  geometry.append({k:arr(g,b,prim['attributes'][k]) for k in ('POSITION','NORMAL') if k in prim['attributes']}|{'indices':arr(g,b,prim['indices']) if 'indices' in prim else None})
 return json.dumps({'name':n.get('name'),'transform':{k:n[k] for k in keys if k in n},'primitives':geometry},sort_keys=True)
base,bg,bb=read(a.baseline);raw,g,b=read(a.scene)
source=[n for n in g['nodes'] if 'mesh' in n and n.get('extras',{}).get('sourceRole')]
baseline=[n for n in bg['nodes'] if 'mesh' in n]
assert collections.Counter(sig(bg,bb,n) for n in baseline)==collections.Counter(sig(g,b,n) for n in source)
# All concept-source ancestors have identity transforms; no hidden group offset.
def inspect_ancestors(g,targets):
 parents={c:i for i,n in enumerate(g['nodes']) for c in n.get('children',[])}
 for i,n in enumerate(g['nodes']):
  if id(n) not in targets:continue
  parent=parents.get(i);seen=set()
  while parent is not None:
   assert parent not in seen;seen.add(parent)
   assert not any(k in g['nodes'][parent] for k in ('matrix','translation','rotation','scale'))
   parent=parents.get(parent)
inspect_ancestors(bg,{id(n) for n in baseline});inspect_ancestors(g,{id(n) for n in source})
recipes=[n['extras']['archistudioVisualScene'] for n in g['nodes'] if 'archistudioVisualScene' in n.get('extras',{})];assert len(recipes)==1;r=recipes[0]
obj=[n for n in g['nodes'] if n.get('extras',{}).get('visualIndex')]
assert len(obj)==len(r['objects'])
for n in obj:
 item=r['objects'][n['extras']['visualIndex']-1];expected=[item['x'],item['z'],-item['y']]
 m=n.get('matrix');actual=m[12:15] if m else n.get('translation',[0,0,0]);assert all(abs(x-y)<1e-5 for x,y in zip(actual,expected))
 scales=[sum(m[j*4+k]**2 for k in range(3))**.5 for j in range(3)] if m else n.get('scale',[1,1,1]);assert all(abs(x-item['scale'])<1e-5 for x in scales)
textures=[]
for i in g['images']:
 bv=g['bufferViews'][i['bufferView']];data=b[bv.get('byteOffset',0):bv.get('byteOffset',0)+bv['byteLength']]
 assert data[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack_from('>2I',data,16)==(256,256) and i.get('uri') is None
 textures.append(hashlib.sha256(data).hexdigest())
assert len(set(textures))==len(textures)
evidence={'baselineSHA256':hashlib.sha256(base).hexdigest(),'sceneSHA256':hashlib.sha256(raw).hexdigest(),'sourceSHA256':r['sourceSHA256'],'sourceMeshes':len(source),'unchangedPositionNormalIndexBuffersAndTransforms':True,'identitySourceAncestors':True,'authoredObjects':len(obj),'verifiedStagingTranslationScale':True,'images':len(textures),'textureSHA256':textures,'shots':len(r['shots'])}
a.output.write_text(json.dumps(evidence,indent=2));print(json.dumps(evidence,indent=2))
