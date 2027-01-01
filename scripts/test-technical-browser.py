#!/usr/bin/env python3
"""Targeted real-browser test. Requires existing Playwright, Chromium, PyMuPDF, ezdxf."""
import argparse,json
from pathlib import Path
import fitz,ezdxf
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--port',type=int,default=7100);p.add_argument('--executable',required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args();a.output.mkdir(parents=True,exist_ok=True)
origin=f'http://127.0.0.1:{a.port}/'
project={'projectName':'Synthetic technical shell','wallHeight':3,'wallThickness':.2,'matWalls':'white','matFloor':'oak','walls':[{'id':i+1,'x1':x,'y1':y,'x2':u,'y2':v} for i,(x,y,u,v) in enumerate([(0,0,8,0),(8,0,8,5),(8,5,0,5),(0,5,0,0)])],'doors':[{'id':5,'wallId':1,'t':.25,'width':1,'height':2.1}],'windows':[{'id':6,'wallId':1,'t':.65,'width':2,'sill':.8,'height':1.4}],'rooms':[],'elevations':[]}
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=a.executable,headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 context=browser.new_context(viewport={'width':1440,'height':900},accept_downloads=True);page=context.new_page();errors=[];external=[]
 page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 def route(r):
  if r.request.url.startswith(origin) or r.request.url.startswith('blob:'+origin[:-1]):r.continue_()
  else:external.append(r.request.url);r.abort()
 context.route('**/*',route);page.goto(origin,wait_until='networkidle')
 def load(data):
  page.locator('#fileLoad').set_input_files({'name':'technical.astudio.json','mimeType':'application/json','buffer':json.dumps(data).encode()})
  expect(page.locator('#propName')).to_have_value(data['projectName'])
 def open_sheet():
  page.locator('[data-ribbon="export"]').click();page.locator('#btnSheetOpen').click()
 def geometry():return page.evaluate('JSON.stringify({walls:archiStudio.state.walls,doors:archiStudio.state.doors,windows:archiStudio.state.windows,wallHeight:archiStudio.state.wallHeight})')
 load(project);before=geometry();open_sheet();page.locator('#btnSheetAddPlan').click();page.locator('#btnSheetAllElevations').click()
 expect(page.locator('#sheetTechnicalCards .sheet-item')).to_have_count(4);page.locator('#sheetTechKind').select_option('section');page.locator('#sheetTechDirection').select_option('maxX');page.locator('#sheetTechCut').fill('2');page.locator('#btnSheetAddTechnical').click()
 expect(page.locator('#sheetTechnicalCards .sheet-item')).to_have_count(5)
 page.locator('#sheetFormat').select_option('A3');page.locator('#sheetOrientation').select_option('landscape');page.locator('#sheetPlanScale').select_option('50')
 with page.expect_download() as d:page.locator('#btnSheetPDF').click()
 f=a.output/'browser-technical.pdf';d.value.save_as(f);pdf=fitz.open(f);assert len(pdf)==6 and all(not p.get_images() for p in pdf);assert 'S01' in pdf[0].get_text()
 with page.expect_download() as d:page.locator('#sheetTechnicalCards .sheet-item').first.get_by_role('button',name='DXF linework').click()
 f=a.output/'browser-elevation.dxf';d.value.save_as(f);doc=ezdxf.readfile(f);assert doc.units==6 and not doc.audit().errors
 assert before==geometry();page.screenshot(path=str(a.output/'desktop.png'));page.set_viewport_size({'width':390,'height':844});assert page.locator('#sheetDialog').evaluate('el=>el.scrollWidth<=el.clientWidth+2');page.screenshot(path=str(a.output/'mobile.png'));page.locator('#btnSheetClose').click()
 page.set_viewport_size({'width':1440,'height':900});load({**project,'projectName':'Revised shell','wallHeight':3.2});open_sheet()
 expect(page.locator('#sheetPageCount')).to_contain_text('source changed');expect(page.locator('#btnSheetPDF')).to_be_disabled()
 expect(page.locator('#sheetTechnicalCards .sheet-item').first.get_by_role('button',name='DXF linework')).to_be_disabled()
 page.locator('#btnSheetClear').click();page.locator('#btnSheetAllElevations').click();expect(page.locator('#btnSheetPDF')).to_be_enabled()
 assert not errors and not external,(errors,external);browser.close()
print('Technical drawing browser acceptance passed')
