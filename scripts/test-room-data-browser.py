#!/usr/bin/env python3
"""Browser acceptance of local room-type requirements, downloads and project round trip."""
import argparse, csv, io, json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--port',type=int,default=7100)
p.add_argument('--executable',required=True)
p.add_argument('--output',type=Path,required=True)
args=p.parse_args();args.output.mkdir(parents=True,exist_ok=True)
origin=f'http://127.0.0.1:{args.port}/'
room={'id':'room-1','name':'Fictional consultation','scope':'indoor','zone':'Clinical','source':None,'templateId':None,'count':2,'countBasis':'Fictional target','mode':'unknown','area':None,'width':None,'length':None,'areaBasis':''}
sample={'projectName':'Synthetic room data','walls':[{'id':1,'x1':0,'y1':0,'x2':5,'y2':0}],'doors':[],'windows':[],'rooms':[],'elevations':[],'roomProgramme':{'version':1,'sector':'healthcare','workspaces':{'healthcare':{'next':2,'rooms':[room],'relations':[],'allowance':None}}}}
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
 def load(data):
  page.locator('#fileLoad').set_input_files({'name':'synthetic.astudio.json','mimeType':'application/json','buffer':json.dumps(data).encode()})
  expect(page.locator('#propName')).to_have_value(data['projectName'])
 def open_sheet():
  page.locator('[data-ribbon="research"]').click()
  page.locator('#btnRoomDataOpen').click()
  expect(page.locator('#roomDataRoom')).to_have_value('room-1')
 load(sample)
 walls=page.evaluate('JSON.stringify(archiStudio.state.walls)')
 open_sheet()
 page.locator('#btnRoomDataCreate').click()
 expect(page.locator('#roomDataMetrics')).to_contain_text('open')
 page.locator('#roomDataSearch').fill('Furniture');page.locator('#roomDataSearch').press('Tab')
 c=page.locator('[data-requirement-id="common:furniture"]')
 c.get_by_label('Decision status').select_option('recorded')
 c.get_by_label('Responsible reviewer').fill('Fictional reviewer')
 c.get_by_label('Decision / evidence / reason').fill('Illustrative quantities only')
 c.get_by_label('Explicit quantity (blank = unknown)').fill('2')
 c.get_by_label('Unit',exact=True).select_option('nr')
 c.get_by_label('Quantity scope').select_option('per-instance')
 c.get_by_label('Quantity basis').fill('Fictional per room count')
 c.get_by_label('Drawing / specification reference (optional)').fill('=1+1')
 c.get_by_role('button',name='Record requirement').click()
 expect(c).to_contain_text('provisional room-type quantity: 4')
 with page.expect_download() as dl:page.locator('#btnRoomDataJSON').click()
 report=json.loads(dl.value.path().read_bytes())
 item=next(x for x in report['items'] if x['id']=='common:furniture')
 assert item['plannedQuantity']==4 and item['effectiveStatus']=='recorded'
 with page.expect_download() as dl:page.locator('#btnRoomDataCSV').click()
 rows=list(csv.DictReader(io.StringIO(dl.value.path().read_text())))
 assert next(r for r in rows if r['Requirement ID']=='common:furniture')['Drawing / specification reference']=="'=1+1"
 with page.expect_download() as dl:page.locator('#btnRoomDataPDF').click()
 assert dl.value.path().read_bytes().startswith(b'%PDF')
 page.screenshot(path=str(args.output/'room-data-desktop.png'))
 page.set_viewport_size({'width':390,'height':844})
 page.screenshot(path=str(args.output/'room-data-mobile.png'))
 assert page.locator('#roomDataDlg').evaluate('el=>el.scrollWidth<=el.clientWidth+2')
 page.locator('#btnRoomDataClose').click()
 assert page.evaluate('JSON.stringify(archiStudio.state.walls)')==walls
 page.set_viewport_size({'width':1440,'height':900})
 with page.expect_download() as dl:page.locator('#btnSave').click()
 saved=json.loads(dl.value.path().read_bytes());saved['projectName']='Synthetic round trip'
 load(saved);open_sheet();expect(page.locator('#roomDataMetrics')).to_contain_text('recorded')
 page.locator('#btnRoomDataClose').click()
 sample['projectName']='Synthetic older project'
 load(sample);open_sheet();expect(page.locator('#btnRoomDataCreate')).to_be_enabled()
 assert not errors,errors
 assert not external,external
 browser.close()
print('Room data sheets browser acceptance passed')
