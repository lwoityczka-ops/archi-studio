#!/usr/bin/env python3
"""Real browser test of actual download receipts; existing Playwright + Chromium."""
import argparse, json, hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--port',type=int,default=7100);p.add_argument('--executable',required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args();a.output.mkdir(parents=True,exist_ok=True)
origin=f'http://127.0.0.1:{a.port}/'
model={'projectName':'Synthetic QA pavilion','ifcLineage':'0123456789abcdef01234567','wallHeight':3,'wallThickness':.2,'matWalls':'white','matFloor':'oak','walls':[{'id':i+1,'x1':x,'y1':y,'x2':u,'y2':v} for i,(x,y,u,v) in enumerate([(0,0,8,0),(8,0,8,5),(8,5,0,5),(0,5,0,0)])],'doors':[{'id':5,'wallId':1,'t':.25,'width':1,'height':2.1}],'windows':[],'rooms':[],'elevations':[]}
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=a.executable,headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=browser.new_context(viewport={'width':1440,'height':900},accept_downloads=True);page=ctx.new_page();errors=[];external=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  if r.request.url.startswith(origin) or r.request.url.startswith('blob:'+origin[:-1]):r.continue_()
  else:external.append(r.request.url);r.abort()
 ctx.route('**/*',route);page.goto(origin,wait_until='networkidle')
 def load(m):
  page.locator('#fileLoad').set_input_files({'name':'qa.astudio.json','mimeType':'application/json','buffer':json.dumps(m).encode()});expect(page.locator('#propName')).to_have_value(m['projectName'])
 def qa():
  page.locator('[data-ribbon="research"]').click();page.locator('#btnQAOpen').click();expect(page.locator('#qaMessage')).to_contain_text('Review current scoped')
 def report(name):
  with page.expect_download() as dl:page.locator('#btnQAJSON').click()
  f=a.output/name;dl.value.save_as(f);return json.loads(f.read_text())
 load(model);page.locator('[data-ribbon="export"]').click()
 with page.expect_download() as dl:page.locator('#btnExportIFC').click()
 ifc=a.output/'qa.ifc';dl.value.save_as(ifc)
 qa();expect(page.locator('#qaReceipts')).to_contain_text('Concept IFC')
 page.locator('#qaFile').set_input_files(ifc);expect(page.locator('#qaMessage')).to_contain_text('Exact bytes match')
 r=report('qa-current.json');receipt=next(x for x in r['receipts'] if x['kind']=='ifc');assert receipt['state']=='current' and receipt['verified'] and receipt['sha256']==hashlib.sha256(ifc.read_bytes()).hexdigest()
 page.screenshot(path=str(a.output/'qa-desktop.png'));page.set_viewport_size({'width':390,'height':844});assert page.locator('#projectQADlg').evaluate('e=>e.scrollWidth<=e.clientWidth+2');page.screenshot(path=str(a.output/'qa-mobile.png'))
 page.locator('#btnQAClose').click();page.set_viewport_size({'width':1440,'height':900})
 # Edit live current source without a project-load reset.
 page.locator('#propHeight').fill('3.2');page.locator('#propHeight').dispatch_event('change')
 qa();r=report('qa-stale.json');assert next(x for x in r['receipts'] if x['kind']=='ifc')['state']=='stale'
 page.locator('#btnQAClose').click();load({**model,'projectName':'Other project'});qa();r=report('qa-reset.json');assert all(x['state']=='missing' for x in r['receipts'])
 assert not errors and not external,(errors,external);browser.close()
print('Project QA browser acceptance passed')
