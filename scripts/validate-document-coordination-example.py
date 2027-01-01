#!/usr/bin/env python3
"""Independent PDF/CSV/file-byte reader for the original fictional example."""
import csv,hashlib,json,sys
from pathlib import Path
import fitz
p=Path(sys.argv[1]);r=json.loads((p/'Document-register.json').read_text());q=json.loads((p/'Project-QA.json').read_text());project=json.loads((p/'Studio-documents.astudio.json').read_text())
assert len(r['documents'])==4 and len(r['links'])==5 and len(r['documents'][0]['revisions'])==2
assert r['counts']=={'current':2,'review-required':2,'retired':1,'foreign':0,'inactive-sector':0}
assert r['links'][0]['revisionState']=='superseded' and r['links'][0]['targetState']=='changed'
assert r['links'][1]['effectiveStatus']=='current' and r['links'][1]['recorded']['locator']=='P02 A3 plan and schedule'
assert r['links'][4]['targetState']=='changed' and r['links'][3]['effectiveStatus']=='retired'
assert all(i['status']=='open' for i in project['architecturalIssues']['issues'])
for doc in r['documents']:
 for rev in doc['revisions']:
  f=rev['file'];b=(p/f['name']).read_bytes();assert len(b)==f['bytes'] and hashlib.sha256(b).hexdigest()==f['sha256']
for l in r['links']:
 d=next(d for d in r['documents'] if d['id']==l['documentId'])
 for h in l['history']:
  assert h['fileSHA256']==d['revisions'][h['revision']-1]['file']['sha256']
with (p/'Document-register.csv').open(newline='') as f: rows=list(csv.DictReader(f))
assert len(rows)==6 and {row['Effective status'] for row in rows}=={'current','review-required','retired',''}
for rev in ['P01','P02']:
 doc=fitz.open(p/f'A-101-{rev}.pdf')
 assert len(doc)>=2 and abs(doc[0].rect.width-1190.55)<1 and abs(doc[0].rect.height-841.89)<1
 assert rev in doc[0].get_text() and '1:50' in doc[0].get_text()
pdf=p/'ArchiStudio-026-Document-Register.pdf';d=fitz.open(pdf);assert len(d)==4
text='\n'.join(page.get_text() for page in d)
for term in ['A-101','S-001','M-001','C-001','SUPERSEDED'.lower(),'REVIEW-REQUIRED','RETIRED','Clause 01','P02 A3 plan and schedule']:
 assert term in text,term
for i,page in enumerate(d):
 assert abs(page.rect.width-595.28)<1 and abs(page.rect.height-841.89)<1
 for block in page.get_text('dict')['blocks']:
  for line in block.get('lines',[]):
   x0,y0,x1,y1=line['bbox'];assert 10<x0<x1<page.rect.width-10 and 10<y0<y1<page.rect.height-10,(i,line)
 page.get_pixmap(matrix=fitz.Matrix(1,1)).save(p/f'Register-Page-{i+1}.png')
receipt=next(x for x in q['receipts'] if x['kind']=='documentsPDF')
assert receipt['state']=='current' and receipt['verified'] and receipt['bytes']==pdf.stat().st_size and receipt['sha256']==hashlib.sha256(pdf.read_bytes()).hexdigest()
assert next(x for x in q['checks'] if x['id']=='document-coordination')['state']=='stale'
print('Independent checks PASS: 5 actual revision files, all link history hashes, P01/P02 A3 drawings and scale labels, 4 A4 register pages, CSV, exact QA byte receipt and unresolved source states.')
