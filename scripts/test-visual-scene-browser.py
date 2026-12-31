#!/usr/bin/env python3
"""Offline scene-studio browser acceptance with an original concept shell."""
import argparse,json,struct
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--port',type=int,default=7100);p.add_argument('--executable',required=True);p.add_argument('--output',type=Path,required=True);args=p.parse_args();args.output.mkdir(parents=True,exist_ok=True)
origin=f'http://127.0.0.1:{args.port}/'
fixture={'projectName':'Synthetic visual studio','wallHeight':2.7,'wallThickness':.2,'matWalls':'white','matFloor':'oak','walls':[{'id':i+1,'x1':a[0],'y1':a[1],'x2':b[0],'y2':b[1]} for i,(a,b) in enumerate(zip([(0,0),(8,0),(8,6),(0,6)],[(8,0),(8,6),(0,6),(0,0)]))],'doors':[],'windows':[],'rooms':[],'elevations':[]}
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.executable,headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=browser.new_context(viewport={'width':1440,'height':900},accept_downloads=True);page=ctx.new_page();errors=[];external=[]
 page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 def route(r):
  if r.request.url.startswith(origin) or r.request.url.startswith('blob:'+origin[:-1]):r.continue_()
  else:external.append(r.request.url);r.abort()
 ctx.route('**/*',route);page.goto(origin,wait_until='networkidle')
 def load(data):
  page.locator('#fileLoad').set_input_files({'name':'visual.astudio.json','mimeType':'application/json','buffer':json.dumps(data).encode()})
  expect(page.locator('#propName')).to_have_value(data['projectName'])
 def open_studio():
  page.locator('[data-ribbon="visualize"]').click();page.locator('#btnVisualSceneOpen').click();expect(page.locator('#visualSceneDlg')).to_be_visible()
 def geometry():return page.evaluate('JSON.stringify({walls:archiStudio.state.walls,doors:archiStudio.state.doors,windows:archiStudio.state.windows,wallHeight:archiStudio.state.wallHeight,matWalls:archiStudio.state.matWalls,matFloor:archiStudio.state.matFloor})')
 load(fixture);before=geometry();open_studio();page.locator('#btnVisualSceneCreate').click();expect(page.locator('#visualSceneContent')).to_contain_text('Source shell current')
 page.get_by_label('Floor finish').select_option('tile');page.get_by_role('button',name='Record palette').click()
 page.get_by_label('Wall',exact=True).select_option('2');page.get_by_label('Finish',exact=True).select_option('wood');page.get_by_role('button',name='Record wall finish').click()
 page.get_by_label('Asset',exact=True).select_option('sofa');page.get_by_label('Plan X (m)').fill('3');page.get_by_label('Plan Y (m)').fill('2');page.get_by_role('button',name='Record object').click()
 expect(page.locator('#visualSceneContent')).to_contain_text('1 / 40 staging objects')
 with page.expect_download() as dl:page.locator('#btnVisualSceneExport').click()
 binary=dl.value.path().read_bytes();magic,ver,length,n,tag=struct.unpack_from('<5I',binary);assert (magic,ver,length,tag)==(0x46546c67,2,len(binary),0x4e4f534a)
 g=json.loads(binary[20:20+n]);r=next(n['extras']['archistudioVisualScene'] for n in g['nodes'] if 'archistudioVisualScene' in n.get('extras',{}))
 assert r['floor']=='tile' and r['wallFinishes']==[{'wallId':2,'finish':'wood'}] and len(r['objects'])==1
 (args.output/'browser-authored-scene.glb').write_bytes(binary);assert geometry()==before
 page.screenshot(path=str(args.output/'scene-studio-desktop.png'));page.set_viewport_size({'width':390,'height':844});assert page.locator('#visualSceneDlg').evaluate('el=>el.scrollWidth<=el.clientWidth+2');page.screenshot(path=str(args.output/'scene-studio-mobile.png'));page.locator('#btnVisualSceneClose').click()
 page.set_viewport_size({'width':1440,'height':900})
 with page.expect_download() as dl:page.locator('#btnSave').click()
 saved=json.loads(dl.value.path().read_bytes());saved['projectName']='Visual saved project';load(saved);open_studio();expect(page.locator('#visualSceneContent')).to_contain_text('1 / 40 staging objects');page.locator('#btnVisualSceneClose').click()
 page.locator('#propHeight').fill('3.1');page.locator('#propHeight').press('Tab');open_studio();expect(page.locator('#visualSceneContent')).to_contain_text('source shell changed');expect(page.locator('#btnVisualSceneExport')).to_be_disabled();page.locator('#btnVisualSceneClose').click()
 fixture['projectName']='Older visual project';load(fixture);open_studio();expect(page.locator('#btnVisualSceneExport')).to_be_disabled();assert not errors and not external,(errors,external)
 browser.close()
print('Visual scene browser acceptance passed')
