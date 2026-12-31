#!/usr/bin/env python3
"""Browser authoring, save/reload, source invalidation and GLB download acceptance."""
import argparse,json,struct
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--port',type=int,default=7100);p.add_argument('--executable',required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args();a.output.mkdir(parents=True,exist_ok=True)
origin=f'http://127.0.0.1:{a.port}/'
fixture={'projectName':'Synthetic cinematic studio','wallHeight':2.7,'wallThickness':.2,'matWalls':'white','matFloor':'oak','walls':[{'id':i+1,'x1':x,'y1':y,'x2':u,'y2':v} for i,(x,y,u,v) in enumerate([(0,0,8,0),(8,0,8,6),(8,6,0,6),(0,6,0,0)])],'doors':[],'windows':[],'rooms':[],'elevations':[]}
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=a.executable,headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=browser.new_context(viewport={'width':1440,'height':900},accept_downloads=True);page=ctx.new_page();errors=[];external=[]
 page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 def route(r):
  if r.request.url.startswith(origin) or r.request.url.startswith('blob:'+origin[:-1]):r.continue_()
  else:external.append(r.request.url);r.abort()
 ctx.route('**/*',route);page.goto(origin,wait_until='networkidle')
 def load(data):
  page.locator('#fileLoad').set_input_files({'name':'cinematic.astudio.json','mimeType':'application/json','buffer':json.dumps(data).encode()})
  expect(page.locator('#propName')).to_have_value(data['projectName'])
 def open_dialog(id):
  page.locator('[data-ribbon="visualize"]').click();page.locator('#'+id).click()
 def geometry():return page.evaluate('JSON.stringify({walls:archiStudio.state.walls,doors:archiStudio.state.doors,windows:archiStudio.state.windows,wallHeight:archiStudio.state.wallHeight,matWalls:archiStudio.state.matWalls,matFloor:archiStudio.state.matFloor})')
 load(fixture);before=geometry();open_dialog('btnVisualSceneOpen');page.locator('#btnVisualSceneCreate').click();page.locator('#btnVisualSceneClose').click()
 open_dialog('btnCinematicOpen');expect(page.locator('#cinematicDlg')).to_be_visible();page.locator('#btnCinematicCreate').click()
 page.get_by_label('Frames (24 frames = 1 second)').fill('24');page.get_by_role('button',name='Record clip',exact=True).click()
 expect(page.locator('#cinematicContent')).to_contain_text('24 / 480 frames')
 page.get_by_role('button',name='Edit',exact=True).click();page.get_by_label('Frames (24 frames = 1 second)').fill('48');page.get_by_role('button',name='Update clip').click()
 expect(page.locator('#cinematicContent')).to_contain_text('48 / 480 frames')
 with page.expect_download() as dl:page.locator('#btnCinematicExport').click()
 raw=dl.value.path().read_bytes();magic,version,length,n,tag=struct.unpack_from('<5I',raw);assert (magic,version,length,tag)==(0x46546c67,2,len(raw),0x4e4f534a)
 g=json.loads(raw[20:20+n]);c=next(x['extras']['archistudioCinematic'] for x in g['nodes'] if 'archistudioCinematic' in x.get('extras',{}));assert c['frameCount']==48 and c['fps']==24
 (a.output/'browser-cinematic.glb').write_bytes(raw);assert before==geometry()
 page.screenshot(path=str(a.output/'desktop.png'));page.set_viewport_size({'width':390,'height':844});assert page.locator('#cinematicDlg').evaluate('el=>el.scrollWidth<=el.clientWidth+2');page.screenshot(path=str(a.output/'mobile.png'));page.locator('#btnCinematicClose').click()
 page.set_viewport_size({'width':1440,'height':900})
 with page.expect_download() as dl:page.locator('#btnSave').click()
 saved=json.loads(dl.value.path().read_bytes());saved['projectName']='Cinematic saved';load(saved);open_dialog('btnCinematicOpen');expect(page.locator('#cinematicContent')).to_contain_text('48 / 480 frames');page.locator('#btnCinematicClose').click()
 open_dialog('btnVisualSceneOpen');page.get_by_label('Floor finish').select_option('tile');page.get_by_role('button',name='Record palette').click();page.locator('#btnVisualSceneClose').click()
 open_dialog('btnCinematicOpen');expect(page.locator('#cinematicContent')).to_contain_text('Source or scene changed');expect(page.locator('#btnCinematicExport')).to_be_disabled();page.locator('#btnCinematicClose').click()
 load(fixture);open_dialog('btnCinematicOpen');expect(page.locator('#btnCinematicExport')).to_be_disabled();assert not errors and not external,(errors,external)
 browser.close()
print('Cinematic browser acceptance passed')
