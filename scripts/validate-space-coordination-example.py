#!/usr/bin/env python3
"""Independent actual PDF drawing/IFC identity/CSV/QA-byte fixture measurement."""
import csv,json,hashlib,math,re,sys
from pathlib import Path
import fitz
p=Path(sys.argv[1]);report=json.loads((p/'Coordination-report.json').read_text());placement=json.loads((p/'Drawing-placement.json').read_text())
pdf=p/'ArchiStudio-024-Coordinated-Space-Drawings.pdf';doc=fitz.open(pdf)
assert len(doc)==placement['pages']==4
mm=25.4/72
for page in doc:
 assert abs(page.rect.width*mm-420)<.001 and abs(page.rect.height*mm-297)<.001
 assert not page.get_images() and page.get_drawings()
 for block in page.get_text('blocks'):
  assert block[0]>=0 and block[1]>=0 and block[2]<=page.rect.width+.01 and block[3]<=page.rect.height+.01,block
plan=doc[0];assert '1:50 at 100% print' in plan.get_text()
for s in report['spaces']:assert s['tag'] in plan.get_text() and s['tag'] in doc[1].get_text()
# independently derive actual colored rectangles from PDF paths, in physical millimetres
rects=[]
for path in plan.get_drawings():
 fill=path.get('fill')
 if fill and (all(abs(x-y/255)<1e-3 for x,y in zip(fill,[216,235,227])) or all(abs(x-y/255)<1e-3 for x,y in zip(fill,[247,232,205]))):rects.append(path['rect'])
assert len(rects)==3
expected=[(92,156),(96,76),(96,76)]
actual=sorted((round(r.width*mm,3),round(r.height*mm,3)) for r in rects)
assert actual==sorted(expected),(actual,expected)
# real STEP entity GUIDs correspond to exact schedule occurrences, not source-local STEP IDs
ifc=(p/'Studio-P02.ifc').read_text();ids=dict((code,guid) for guid,code in re.findall(r"=IFCSPACE\('([^']+)',\$,'([^']+)'",ifc))
rows=list(csv.DictReader((p/'Coordinated-occurrences.csv').open()))
for row in rows:assert ids[row['Occurrence code']]==row['GlobalId']
assert rows[2]['Confirmed concept net m²']==''
progs={r['Room type']:r for r in csv.DictReader((p/'Coordinated-programme.csv').open())}
assert float(progs['Consultation']['Area delta m²'])==-.12
assert progs['Workshop']['Count delta']=='-1' and progs['Workshop']['Area delta m²']==''
assert progs['Storage']['Count delta']=='-1' and progs['Storage']['Known confirmed net subtotal m²']==''
req=list(csv.DictReader((p/'Coordination-requirements.csv').open()))
brief=[r for r in req if r['Register source']=='Client brief']
sheet=[r for r in req if r['Register source']=='Room data sheet' and r['Room type']=='Consultation']
missing=[r for r in req if r['Review status']=='missing']
assert len(brief)==report['briefOpen'] and len(sheet)==report['rows'][0]['dataSheet']['open'] and len(missing)==2
assert {r['Requirement ID'] for r in sheet}=={r['id'] for r in report['rows'][0]['pendingRequirements']}
assert report['scopeReady'] and len(report['revision']['spaces'])==1 and len(report['revision']['rooms'])==2
qa=json.loads((p/'Project-QA.json').read_text());rec=next(r for r in qa['receipts'] if r['kind']=='coordinationPDF')
assert rec['state']=='current' and rec['verified'] and rec['sha256']==hashlib.sha256(pdf.read_bytes()).hexdigest()
assert next(r for r in qa['checks'] if r['id']=='space-coordination')['state']=='review'
result={'a3Pages':len(doc),'actualVectorRectanglesMm':actual,'physicalScale':'1:50','noRasterImages':True,'linkedStableIFCSpaceGUIDs':len(ids),'workshopCountDelta':-1,'workshopAreaDelta':None,'storageCountDelta':-1,'consultationAreaDeltaM2':-.12,'revisionSpaceChanges':1,'revisionProgrammeChanges':2,'clientBriefOpenPrompts':len(brief),'roomDataOpenPrompts':len(sheet),'missingRoomDataSheets':len(missing),'actualPDFSHA256':rec['sha256'],'scope':'Independent actual PDF/STEP/CSV and exact digest checks of original synthetic fixture, not general IFC schema, construction or professional validation.'}
(p/'Independent-validation.json').write_text(json.dumps(result,indent=2)+'\n')
for i,page in enumerate(doc):page.get_pixmap(matrix=fitz.Matrix(1.1,1.1),alpha=False).save(str(p/f'preview-{i+1}.png'))
print(json.dumps(result,indent=2))
