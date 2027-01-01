#!/usr/bin/env python3
"""Read the produced PDF, CSV, saved source and original evidence using independent tools."""
import csv,hashlib,json,sys
from pathlib import Path
import fitz
p=Path(sys.argv[1])
r=json.loads((p/'Issue-register.json').read_text())
q=json.loads((p/'Project-QA.json').read_text())
project=json.loads((p/'Studio-issues.astudio.json').read_text())
assert len(r['issues'])==5 and project['architecturalIssues']['version']==1
assert r['issues'][2]['status']=='closed' and r['issues'][2]['effectiveStatus']=='review-required'
assert r['issues'][4]['effectiveStatus']=='closed'
assert r['pendingSources']>len(r['untracked'])>=0
for i in r['issues']:
 for event in i['history']:
  if event['evidence']:
   e=event['evidence'];b=(p/e['name']).read_bytes()
   assert hashlib.sha256(b).hexdigest()==e['sha256'] and len(b)==e['bytes']
with (p/'Issue-register.csv').open(newline='') as f:
 rows=list(csv.DictReader(f))
assert len(rows)==5 and rows[2]['Effective status']=='review-required' and rows[4]['Reviewer']=='Studio coordinator'
pdf=p/'ArchiStudio-025-Issue-Register.pdf'
d=fitz.open(pdf)
assert len(d)==3
alltext='\n'.join(page.get_text() for page in d)
for page in d:
 assert abs(page.rect.width-595.28)<1 and abs(page.rect.height-841.89)<1
 for block in page.get_text('dict')['blocks']:
  if 'lines' in block:
   for line in block['lines']:
    x0,y0,x1,y1=line['bbox'];assert 10<x0<x1<page.rect.width-10 and 10<y0<y1<page.rect.height-10
for i in range(1,6):assert f'AI-{i}' in alltext
assert 'REVIEW-REQUIRED' in alltext and 'CLOSED' in alltext and 'not professional sign-off' in alltext
for i,page in enumerate(d):page.get_pixmap(matrix=fitz.Matrix(1,1)).save(p/f'Page-{i+1}.png')
receipt=next(x for x in q['receipts'] if x['kind']=='issuesPDF')
assert receipt['state']=='current' and receipt['verified'] and receipt['bytes']==pdf.stat().st_size and receipt['sha256']==hashlib.sha256(pdf.read_bytes()).hexdigest()
assert next(x for x in q['checks'] if x['id']=='architectural-issues')['state']=='stale'
print('Independent checks PASS: PDF pages/geometry/text, CSV issue states, file hashes/history, QA exact digest and stale-source state.')
