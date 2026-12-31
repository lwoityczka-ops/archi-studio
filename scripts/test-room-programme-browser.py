#!/usr/bin/env python3
"""Real Chromium acceptance: original synthetic programme, zero external requests."""
import argparse,csv,io,json,xml.etree.ElementTree as ET
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
ap=argparse.ArgumentParser(description=__doc__)
ap.add_argument('--port',type=int,default=7100);ap.add_argument('--executable',required=True);ap.add_argument('--output',type=Path,required=True)
args=ap.parse_args();args.output.mkdir(parents=True,exist_ok=True)
origin=f'http://127.0.0.1:{args.port}/'
sample={'projectName':'Synthetic planning review','walls':[{'id':1,'x1':0,'y1':0,'x2':5,'y2':0}],'doors':[],'windows':[],'rooms':[],'elevations':[]}
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=args.executable,headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 ctx=browser.new_context(viewport={'width':1440,'height':900},accept_downloads=True)
 page=ctx.new_page();errors=[];external=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  if r.request.url.startswith(origin) or r.request.url.startswith('blob:'+origin[:-1]):r.continue_()
  else:external.append(r.request.url);r.abort()
 ctx.route('**/*',route)
 page.goto(origin,wait_until='networkidle')
 def load(data):
  page.locator('#fileLoad').set_input_files({'name':'synthetic.astudio.json','mimeType':'application/json','buffer':data})
 load(json.dumps(sample).encode());expect(page.locator('#propName')).to_have_value(sample['projectName'])
 walls=page.evaluate('JSON.stringify(archiStudio.state.walls)')
 page.locator('[data-ribbon="research"]').click();page.locator('#btnProgrammeOpen').click()
 expect(page.locator('#programmeDlg')).to_be_visible()
 page.locator('#programmeSector').select_option('workplace')
 for template in ['reception','meeting']:
  page.locator('#programmeTemplate').select_option(template);page.locator('#btnProgrammeAddTemplate').click()
 expect(page.locator('#programmeRoomList article')).to_have_count(2)
 card=page.locator('#programmeRoomList article').first
 expect(card.get_by_label('Count (blank = unknown)')).to_have_value('')
 card.get_by_label('Count (blank = unknown)').fill('2');card.get_by_label('Count basis').fill('Synthetic review')
 card.get_by_label('Area method').select_option('dimensions');card.get_by_label('Width (m)').fill('4');card.get_by_label('Length (m)').fill('5');card.get_by_label('Area basis').fill('Fictional dimensions')
 card.get_by_role('button',name='Record room inputs').click()
 expect(page.locator('#programmeMetrics')).to_contain_text('40 m²')
 page.locator('#btnProgrammeAdjacency').click();page.locator('#programmeSuggestions').get_by_role('button',name='Record preference').click()
 expect(page.locator('#programmeRelationList')).to_contain_text('Reception / Meeting room')
 with page.expect_download() as dl:page.locator('#btnProgrammeSVG').click()
 root=ET.fromstring(dl.value.path().read_bytes());assert root.tag.endswith('svg')
 with page.expect_download() as dl:page.locator('#btnProgrammeCSV').click()
 rows=list(csv.DictReader(io.StringIO(dl.value.path().read_text())));assert len(rows)==2 and rows[0]['Total programmed area m²']=='40' and rows[1]['Count (user input)']==''
 page.locator('#btnProgrammeSketch').click();expect(page.locator('#programmeStatus')).to_contain_text('Review and confirm source')
 page.screenshot(path=str(args.output/'programme-adjacency.png'))
 page.set_viewport_size({'width':390,'height':844});page.screenshot(path=str(args.output/'programme-mobile.png'))
 assert page.locator('#programmeDlg').evaluate('el=>el.scrollWidth<=el.clientWidth+2')
 page.set_viewport_size({'width':1440,'height':900});page.locator('#btnProgrammeClose').click()
 assert page.evaluate('JSON.stringify(archiStudio.state.walls)')==walls
 with page.expect_download() as dl:page.locator('#btnSave').click()
 saved=dl.value.path().read_bytes();load(json.dumps(sample).encode())
 page.wait_for_function('Object.keys(archiStudio.state.roomProgramme.workspaces).length===0')
 load(saved);page.wait_for_function('archiStudio.state.roomProgramme.workspaces.workplace?.rooms.length===2')
 assert not errors,errors
 assert not external,external
 browser.close()
print('Room programme browser acceptance passed')
