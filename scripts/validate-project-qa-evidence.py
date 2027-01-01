#!/usr/bin/env python3
"""Read actual synthetic QA files independently; no client data, CPU-only evidence."""
import hashlib,json,re,struct,sys
from pathlib import Path
import fitz
p=Path(sys.argv[1]);r=json.loads((p/'ArchiStudio-Pavilion-QA-Report.json').read_bytes());s=json.loads((p/'qa-revised-model.json').read_bytes())
sha=lambda b: hashlib.sha256(b).hexdigest()
checks={x['id']:x for x in r['checks']};receipts={x['kind']:x for x in r['receipts']}
for optional in ('ifcSpaces','coordinationPDF','issuesPDF','documentsPDF'):
 if optional in receipts: assert receipts.pop(optional)['state']=='missing'
assert len(receipts)==6 and all(x['state']=='current' and x['verified'] for x in receipts.values())
for x in receipts.values():
 b=(p/x['name']).read_bytes();assert len(b)==x['bytes'] and sha(b)==x['sha256']
def glb(kind):
 b=(p/receipts[kind]['name']).read_bytes();magic,version,length,jlen,tag=struct.unpack_from('<5I',b);assert (magic,version,length,tag)==(0x46546c67,2,len(b),0x4e4f534a)
 d=json.loads(b[20:20+jlen]);assert d['images'] and all('bufferView' in i and 'uri' not in i for i in d['images']);return d
g=glb('textured');v=glb('scene');c=glb('cinematic')
for d in [v,c]:
 root=next(n['extras'] for n in d['nodes'] if 'archistudioVisualScene' in n.get('extras',{}))
 assert root['archistudioVisualScene']['sourceSHA256']==r['sourceShellSHA256']
 if d is c: assert root['archistudioCinematic']['fps']==24 and root['archistudioCinematic']['frameCount']==96
pdf=fitz.open(p/receipts['sheets']['name']);assert len(pdf)==8
for page in pdf:assert abs(page.rect.width*25.4/72-420)<.001 and abs(page.rect.height*25.4/72-297)<.001 and not page.get_images() and page.get_drawings()
assert checks['sheets']['metrics']['pages']==len(pdf) and checks['sheets']['metrics']['scale']=='1:50 at 100% print'
ifc=(p/receipts['ifc']['name']).read_text();counts={t:len(re.findall(r'=\s*'+t+r'\(',ifc)) for t in ['IFCWALL','IFCDOOR','IFCWINDOW','IFCSPACE']}
assert counts=={'IFCWALL':4,'IFCDOOR':1,'IFCWINDOW':3,'IFCSPACE':0}
space=json.loads((p/receipts['spaces']['name']).read_bytes());assert space['total']==0 and not space['scopeReview']['ready'] and all(x['countDelta'] is None and x['areaDelta'] is None for x in space['rows'])
assert space['source']['sha256']==receipts['ifc']['sha256'] and checks['space-source']['state']=='current' and checks['space-review']['state']=='review'
assert {x['kind'] for x in s['receipts'] if x['state']=='stale'}=={'ifc','textured','scene','cinematic','sheets'}
assert next(x for x in s['receipts'] if x['kind']=='spaces')['state']=='current'
assert next(x for x in s['checks'] if x['id']=='space-source')['state']=='review'
result={'version':1,'fixture':'Original fictional Garden Pavilion','actualFileHashesMatched':6,'embeddedGLBChecks':3,'glbSourceRecipesMatched':2,'cinematicRecipeFrames':96,'pdfPages':8,'pdfPaperMm':[420,297],'rasterImages':0,'ifcEntityCounts':counts,'exactIfcSpaceSourceMatched':True,'spaceReviewReady':False,'staleAfterHeightEdit':5,'checks':r['counts'],'scope':'Independent file hash and scoped structure read-back only; no native BIM, GPU, professional approval or actual new video rendering.'}
(p/'qa-independent.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))
