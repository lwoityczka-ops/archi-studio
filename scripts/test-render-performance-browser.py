#!/usr/bin/env python3
"""Local-only GPU / CPU / cadence evidence on original small and medium concept models.
Run on desktop with reviewed Chromium + existing Playwright; software and hardware
runs must be separate. Hardware classification is only a reported renderer hint.
"""
import argparse, json, math, platform, struct
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--port',type=int,default=7100);p.add_argument('--executable',required=True)
p.add_argument('--output',type=Path,required=True);p.add_argument('--mode',choices=['hardware','software'],required=True)
p.add_argument('--headed',action='store_true');args=p.parse_args()
args.output.mkdir(parents=True,exist_ok=True)
origin=f'http://127.0.0.1:{args.port}/'
def project(n):
 walls=[];doors=[];windows=[];next_id=1
 # Distinct original rectangular rooms on a grid, not a real building.
 for i in range(n):
  x=9*(i%8);y=7*(i//8)
  a=[(x,y),(x+8,y),(x+8,y+6),(x,y+6)]
  for j in range(4):
   v,w=a[j],a[(j+1)%4];wid=next_id;next_id+=1
   walls.append(dict(id=wid,x1=v[0],y1=v[1],x2=w[0],y2=w[1]))
   if j==0:doors.append(dict(id=next_id,wallId=wid,t=.25,width=1,height=2.1));next_id+=1
   if j in (0,1):windows.append(dict(id=next_id,wallId=wid,t=.7,width=1.4,sill=.8,height=1.2));next_id+=1
 return dict(projectName=f'Render QA - {n} synthetic shells',wallHeight=2.7,wallThickness=.2,matWalls='brick',matFloor='oak',walls=walls,doors=doors,windows=windows,rooms=[],elevations=[])
def geometry(page):return page.evaluate('JSON.stringify({walls:archiStudio.state.walls,doors:archiStudio.state.doors,windows:archiStudio.state.windows,rooms:archiStudio.state.rooms})')
def same_camera(a,b,epsilon=1e-5):
 return all(abs(x-y)<=epsilon for k in ['position','quaternion','target'] for x,y in zip(a['camera'][k],b['camera'][k]))
def glb_json(data):
 a,b,c,n,d=struct.unpack_from('<5I',data);assert (a,b,c,d)==(0x46546c67,2,len(data),0x4e4f534a)
 return json.loads(data[20:20+n])
flags=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] if args.mode=='software' else []
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.executable,headless=not args.headed,args=flags)
 ctx=browser.new_context(viewport={'width':1440,'height':900},device_scale_factor=1,accept_downloads=True)
 page=ctx.new_page();errors=[];external=[];bad=[]
 page.on('pageerror',lambda e:errors.append(str(e)));ctx.on('response',lambda r:bad.append((r.status,r.url)) if r.status>=400 else None)
 def route(r):
  if r.request.url.startswith(origin) or r.request.url.startswith('blob:'+origin[:-1]):r.continue_()
  else:external.append(r.request.url);r.abort()
 ctx.route('**/*',route)
 page.goto(origin,wait_until='networkidle');results=[]
 for n in (1,16):
  data=project(n);page.locator('#fileLoad').set_input_files({'name':'qa.astudio.json','mimeType':'application/json','buffer':json.dumps(data).encode()})
  expect(page.locator('#propName')).to_have_value(data['projectName'])
  if not page.locator('#view3d canvas').is_visible():page.locator('#tab3d').click()
  expect(page.locator('#view3d canvas')).to_be_visible();page.wait_for_timeout(800)
  page.locator('#cleanRender').check();page.locator('#btnConceptReset').click()
  if page.evaluate('archiStudio.conceptRender().quality')!='draft':page.locator('#btnQuality').click()
  page.locator('#presetSel').select_option('day');before=geometry(page);baseline=None
  for look,quality in [('classic','draft'),('studio','draft'),('studio','high')]:
   page.locator('#conceptLook').select_option(look)
   if page.evaluate('archiStudio.conceptRender().quality')!=quality:page.locator('#btnQuality').click()
   page.wait_for_timeout(1000)
   r=page.evaluate('archiStudio.benchmarkConcept()')
   assert r['status']=='complete' and r['cpu']['count']==120 and r['cadence']['count']==119,r
   assert same_camera(r['before'],r['after']) and geometry(page)==before
   if baseline is None:baseline=r['before']
   assert same_camera(baseline,r['before'])
   assert r['device']['framebuffer'][0]*r['device']['framebuffer'][1]<=8_000_000
   if r['gpu']['status']=='measured':assert r['gpu']['timing']['count']==120
   page.locator('#view3d canvas').screenshot(path=str(args.output/f'{n}-{look}-{quality}.png'))
   results.append({'fixture':n,'look':look,'quality':quality,**r})
  # Verify reset/repeated capture and no resource blow-up in active preview.
  page.locator('#btnConceptReset').click();page.wait_for_timeout(300);assert page.evaluate('archiStudio.conceptRender().mapCount')==0
  assert geometry(page)==before
  if n==1:
   page.locator('[data-ribbon="export"]').click()
   with page.expect_download() as dl:page.locator('#btnExportTexturedGLB').click()
   binary=dl.value.path().read_bytes();out=glb_json(binary);assert len(out['images'])==4 and len(out['textures'])==4
   (args.output/'browser-textured-shell.glb').write_bytes(binary);assert geometry(page)==before
  # Leave export ribbon and load next fixture without modifying its saved model.
 assert not errors and not external and not bad,(errors,external,bad)
 renderer=results[0]['device']['renderer'];hint='software' if any(x in renderer.lower() for x in ('swiftshader','llvmpipe','software')) else 'hardware-or-masked'
 report={'browser':browser.version,'platform':platform.platform(),'modeRequested':args.mode,'rendererHint':hint,'headed':args.headed,'results':results,'note':'No universal FPS target; cadence is frame-start intervals not display latency. GPU query samples are reported only when supported and not disjoint. Compare hardware results at identical viewport and source model; validate GPU driver/system independently.'}
 (args.output/'render-performance.json').write_text(json.dumps(report,indent=2))
 print(f'PASS: six benchmark cases, renderer hint: {hint}; inspect screenshots and timings.')
 if args.mode=='hardware' and hint=='software':raise RuntimeError('Hardware requested but software renderer observed; hardware gate not passed.')
 browser.close()
