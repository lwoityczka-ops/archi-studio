#!/usr/bin/env python3
"""Browser-only local coordination acceptance. Requires Playwright and Chromium already installed."""
import argparse,json,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
parser=argparse.ArgumentParser();parser.add_argument('--port',type=int,default=7100);parser.add_argument('--executable',required=True);parser.add_argument('--output',type=Path,required=True);parser.add_argument('--project',type=Path,required=True);a=parser.parse_args();a.output.mkdir(parents=True,exist_ok=True)
origin=f'http://127.0.0.1:{a.port}/'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=a.executable,headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=browser.new_context(viewport={'width':1440,'height':900},accept_downloads=True);page=ctx.new_page();errors=[];external=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('dialog',lambda d:d.accept())
 def route(r):
  if r.request.url.startswith(origin) or r.request.url.startswith('blob:'+origin[:-1]):r.continue_()
  else:external.append(r.request.url);r.abort()
 ctx.route('**/*',route);page.goto(origin,wait_until='networkidle')
 page.locator('#fileLoad').set_input_files(a.project)
 expect(page.locator('#propName')).to_have_value(json.loads(a.project.read_text())['projectName'])
 def open_coord():
  page.locator('[data-ribbon="research"]').click();page.locator('#btnSpaceCoordOpen').click()
 def save(selector,name):
  with page.expect_download() as dl:page.locator(selector).click()
  f=a.output/name;dl.value.save_as(f);return f
 open_coord();expect(page.locator('#spaceCoordSource')).to_contain_text('workplace')
 expect(page.locator('#spaceCoordRooms')).to_contain_text('delta -0.12')
 expect(page.locator('#spaceCoordDrawingInfo')).to_contain_text('1:50')
 expect(page.locator('#spaceCoordChanges')).to_contain_text('Baseline P01')
 page.screenshot(path=str(a.output/'coordination-desktop.png'))
 pdf=save('#spaceCoordPDF','coordinated.pdf');assert pdf.read_bytes().startswith(b'%PDF')
 r=json.loads(save('#spaceCoordJSON','coordination.json').read_text());assert r['scopeReady'] and len(r['spaces'])==3
 page.locator('#btnSpaceCoordClose').click();page.locator('#btnQAOpen').click();expect(page.locator('#qaMessage')).to_contain_text('Review current scoped')
 page.locator('#qaFile').set_input_files(pdf);expect(page.locator('#qaMessage')).to_contain_text('Exact bytes match')
 qa=json.loads(save('#btnQAJSON','qa.json').read_text());rec=next(r for r in qa['receipts'] if r['kind']=='coordinationPDF');assert rec['verified'] and rec['state']=='current' and rec['sha256']==hashlib.sha256(pdf.read_bytes()).hexdigest()
 page.locator('#btnQAClose').click();open_coord()
 page.locator('#spaceCoordOccurrence').select_option('2');page.locator('#spaceCoordType').select_option('unreviewed');page.locator('#spaceCoordMapSave').click()
 expect(page.locator('#spaceCoordMetrics')).to_contain_text('Pending / stale')
 r=json.loads(save('#spaceCoordJSON','coordination-stale.json').read_text());assert not r['scopeReady'] and all(x['countDelta'] is None for x in r['rows'])
 page.set_viewport_size({'width':390,'height':844});assert page.locator('#spaceCoordDlg').evaluate('e=>e.scrollWidth<=e.clientWidth+2')
 page.screenshot(path=str(a.output/'coordination-mobile.png'));page.locator('#btnSpaceCoordClose').click()
 assert not errors and not external,(errors,external);browser.close()
print('Space drawing coordination browser acceptance passed')
