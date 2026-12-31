#!/usr/bin/env python3
"""Real browser acceptance of local IFC space review on a fictional programme."""
import argparse,csv,io,json,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--port',type=int,default=7100);p.add_argument('--executable',required=True);p.add_argument('--output',type=Path,required=True)
args=p.parse_args();args.output.mkdir(parents=True,exist_ok=True)
origin=f'http://127.0.0.1:{args.port}/'
fixture=Path(__file__).resolve().parent.parent/'examples/openbim-space-reconciliation.ifc'
def row(i,name,count,area):
 return {'id':f'room-{i}','name':name,'scope':'indoor','zone':'Fictional','source':None,'templateId':None,'count':count,'countBasis':'Fictional target','mode':'area','area':area,'width':None,'length':None,'areaBasis':'Fictional net area'}
sample={'projectName':'Synthetic space review','walls':[{'id':1,'x1':0,'y1':0,'x2':5,'y2':0}],'doors':[],'windows':[],'rooms':[],'elevations':[],'roomProgramme':{'version':1,'sector':'workplace','workspaces':{'workplace':{'next':3,'rooms':[row(1,'Consultation',2,20),row(2,'Meeting',2,12)],'relations':[],'allowance':None}}}}
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=args.executable,headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 context=browser.new_context(viewport={'width':1440,'height':900},accept_downloads=True)
 page=context.new_page();errors=[];external=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('dialog',lambda d:d.accept())
 def route(r):
  if r.request.url.startswith(origin) or r.request.url.startswith('blob:'+origin[:-1]):r.continue_()
  else:external.append(r.request.url);r.abort()
 context.route('**/*',route)
 page.goto(origin,wait_until='networkidle')
 page.locator('#fileLoad').set_input_files({'name':'synthetic.astudio.json','mimeType':'application/json','buffer':json.dumps(sample).encode()})
 expect(page.locator('#propName')).to_have_value(sample['projectName'])
 state=page.evaluate('JSON.stringify(archiStudio.state)')
 page.locator('[data-ribbon="research"]').click();page.locator('#btnSpaceReconOpen').click()
 expect(page.locator('#spaceReconSector')).to_have_value('workplace')
 page.locator('#spaceReconFile').set_input_files(str(fixture))
 expect(page.locator('#spaceReconStatus')).to_contain_text('14 IFC spaces inventoried',timeout=60000)
 expect(page.locator('#spaceReconList article')).to_have_count(14)
 expect(page.locator('#spaceReconSource')).to_contain_text(hashlib.sha256(fixture.read_bytes()).hexdigest())
 for i in range(30,44):
  card=page.locator(f'[data-space-id="{i}"]')
  if i in (30,31,32):card.get_by_role('button',name='Use exact suggestion:',exact=False).click()
  else:
   card.get_by_label('Programme mapping').select_option('exclude');card.get_by_label('Exclusion reason').fill('Fictional unrelated / invalid input')
   card.get_by_role('button',name='Record decision').click()
 expect(page.locator('#spaceReconMetrics')).to_contain_text('Pending')
 page.locator('#spaceReconScopeNote').fill('Complete fictional source with exclusions reviewed')
 page.locator('#spaceReconScopeCheck').check();page.locator('#btnSpaceReconScope').click()
 for i in (1,2):
  c=page.locator(f'[data-room-type-id="room-{i}"]')
  c.get_by_label('Why the planned area and published net floor area are comparable (blank clears)').fill('Same fictional net basis')
  c.get_by_role('button',name='Record comparable area basis').click()
 with page.expect_download() as dl: page.locator('#btnSpaceReconJSON').click()
 review=json.loads(dl.value.path().read_bytes());assert review['unreviewed']==0 and review['assigned']==3
 assert review['rows'][0]['areaDelta']==0 and review['rows'][1]['countDelta']==-1 and review['rows'][1]['areaDelta']==-13
 with page.expect_download() as dl:page.locator('#btnSpaceReconEvidence').click()
 rows=list(csv.DictReader(io.StringIO(dl.value.path().read_text())));assert any(r['Name']=="'=Extra" for r in rows)
 page.screenshot(path=str(args.output/'space-reconciliation-desktop.png'))
 page.set_viewport_size({'width':390,'height':844});page.screenshot(path=str(args.output/'space-reconciliation-mobile.png'))
 assert page.locator('#spaceReconDlg').evaluate('el=>el.scrollWidth<=el.clientWidth+2')
 page.locator('#btnSpaceReconClose').click();expect(page.locator('#spaceReconDlg')).not_to_be_visible()
 assert page.evaluate('JSON.stringify(archiStudio.state)')==state
 page.set_viewport_size({'width':1440,'height':900});page.locator('#btnSpaceReconOpen').click();expect(page.locator('#spaceReconContent')).not_to_be_visible()
 assert not external,external;assert not errors,errors
 browser.close()
print('IFC space reconciliation browser acceptance passed')
