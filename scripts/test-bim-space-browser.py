#!/usr/bin/env python3
"""Actual local browser interaction and output acceptance; requires installed Playwright/Chromium."""
import argparse,json,re,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
parser=argparse.ArgumentParser();parser.add_argument('--port',type=int,default=7100);parser.add_argument('--executable',required=True);parser.add_argument('--output',type=Path,required=True);a=parser.parse_args();a.output.mkdir(parents=True,exist_ok=True)
origin=f'http://127.0.0.1:{a.port}/'
model={'projectName':'Synthetic space browser','ifcLineage':'123456789abcdef012345678','wallHeight':3,'wallThickness':.2,'matWalls':'white','matFloor':'oak','walls':[{'id':i+1,'x1':x,'y1':y,'x2':u,'y2':v} for i,(x,y,u,v) in enumerate([(0,0,10,0),(10,0,10,8),(10,8,0,8),(0,8,0,0),(5,0,5,8)])],'doors':[],'windows':[],'rooms':[],'elevations':[]}
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=a.executable,headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=browser.new_context(viewport={'width':1440,'height':900},accept_downloads=True);page=ctx.new_page();errors=[];external=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('dialog',lambda d:d.accept())
 def route(r):
  if r.request.url.startswith(origin) or r.request.url.startswith('blob:'+origin[:-1]):r.continue_()
  else: external.append(r.request.url);r.abort()
 ctx.route('**/*',route);page.goto(origin,wait_until='networkidle')
 def load(m):
  page.locator('#fileLoad').set_input_files({'name':'spaces.astudio.json','mimeType':'application/json','buffer':json.dumps(m).encode()});expect(page.locator('#propName')).to_have_value(m['projectName'])
 def open_space():
  page.locator('[data-ribbon="export"]').click();page.locator('#btnBIMSpaceOpen').click()
 def add(code,name,x,net):
  for k,v in [('Code',code),('Name',name),('X',x),('Y',.1),('Width',4.8),('Length',7.8),('Height',3)]:page.locator('#bimSpace'+k).fill(str(v))
  page.locator('#bimSpaceReviewed').check()
  if net:page.locator('#bimSpaceNet').check()
  page.locator('#bimSpaceSave').click();expect(page.locator('#bimSpaceMessage')).to_contain_text('Space saved')
 def save(selector,name):
  with page.expect_download() as dl:page.locator(selector).click()
  f=a.output/name;dl.value.save_as(f);return f
 load(model);open_space();expect(page.locator('#bimSpaceIFC')).to_be_disabled()
 add('A01','Consultation',.1,True);add('A02','Waiting',5.1,False)
 expect(page.locator('#bimSpaceList')).to_contain_text('net area unconfirmed')
 expect(page.locator('#bimSpacePreview')).to_be_visible()
 page.screenshot(path=str(a.output/'space-desktop.png'))
 ifc=save('#bimSpaceIFC','spaces.ifc');assert len(re.findall(r'=IFCSPACE\(',ifc.read_text()))==2
 assert len(re.findall(r"=IFCQUANTITYAREA\('NetFloorArea'",ifc.read_text()))==1
 save('#bimSpaceCSV','space-schedule.csv');save('#bimSpaceSVG','space-plan.svg')
 page.locator('#btnBIMSpaceClose').click();page.locator('[data-ribbon="research"]').click();page.locator('#btnQAOpen').click();expect(page.locator('#qaMessage')).to_contain_text('Review current scoped')
 page.locator('#qaFile').set_input_files(ifc);expect(page.locator('#qaMessage')).to_contain_text('Exact bytes match')
 report=json.loads(save('#btnQAJSON','qa.json').read_text());r=next(x for x in report['receipts'] if x['kind']=='ifcSpaces');assert r['verified'] and r['state']=='current' and r['sha256']==hashlib.sha256(ifc.read_bytes()).hexdigest()
 page.locator('#btnQAClose').click();page.locator('#propHeight').fill('3.2');page.locator('#propHeight').dispatch_event('change');open_space()
 expect(page.locator('#bimSpaceSource')).to_contain_text('stale');expect(page.locator('#bimSpaceIFC')).to_be_disabled()
 page.locator('#bimSpaceRebind').click();expect(page.locator('#bimSpaceSource')).to_contain_text('review');expect(page.locator('#bimSpaceIFC')).to_be_disabled()
 page.set_viewport_size({'width':390,'height':844});assert page.locator('#bimSpaceDlg').evaluate('e=>e.scrollWidth<=e.clientWidth+2')
 page.screenshot(path=str(a.output/'space-mobile.png'));page.locator('#btnBIMSpaceClose').click()
 page.set_viewport_size({'width':1440,'height':900});load({**model,'projectName':'Other project'});open_space();expect(page.locator('#bimSpaceSource')).to_contain_text('0 occurrence')
 assert not errors and not external,(errors,external);browser.close()
print('BIM space browser acceptance passed')
