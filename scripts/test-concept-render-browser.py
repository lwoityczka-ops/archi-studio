#!/usr/bin/env python3
"""Local synthetic Studio rendering acceptance; requires a reviewed Chromium and existing Playwright/Pillow."""
import argparse, io, json, math, struct
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright,expect

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--port',type=int,default=7100)
parser.add_argument('--executable',required=True)
parser.add_argument('--output',type=Path,required=True)
args=parser.parse_args();args.output.mkdir(parents=True,exist_ok=True)
origin=f'http://127.0.0.1:{args.port}/'
project={'projectName':'Studio sample','wallHeight':2.7,'wallThickness':.2,'matWalls':'brick','matFloor':'oak',
         'walls':[{'id':1,'x1':0,'y1':0,'x2':8,'y2':0},{'id':2,'x1':8,'y1':0,'x2':8,'y2':6},{'id':3,'x1':8,'y1':6,'x2':0,'y2':6},{'id':4,'x1':0,'y1':6,'x2':0,'y2':0}],
         'doors':[{'id':5,'wallId':1,'t':.25,'width':1,'height':2.1}],
         'windows':[{'id':6,'wallId':1,'t':.7,'width':1.4,'sill':.8,'height':1.2},{'id':7,'wallId':2,'t':.5,'width':1.6,'sill':.8,'height':1.2}],
         'rooms':[{'id':8,'x':4,'y':3,'name':'Studio','color':'#7fb3fa'}],'elevations':[]}
def difference(a,b):
    return sum(ImageStat.Stat(ImageChops.difference(a.convert('RGB'),b.convert('RGB'))).mean)/3
def camera_close(a,b):
    for key in ['position','quaternion','target']:
        for x,y in zip(a[key],b[key]):assert math.isclose(x,y,rel_tol=0,abs_tol=1e-5),(key,x,y)
def glb_json(data):
    magic,version,total,n,tag=struct.unpack_from('<5I',data)
    assert (magic,version,total,tag)==(0x46546c67,2,len(data),0x4e4f534a)
    return json.loads(data[20:20+n])
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=args.executable,headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    context=browser.new_context(viewport={'width':1440,'height':900},device_scale_factor=1,accept_downloads=True)
    page=context.new_page();errors=[];external=[];bad=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    context.on('response',lambda r:bad.append((r.status,r.url)) if r.status>=400 else None)
    def route(r):
        if r.request.url.startswith(origin):r.continue_()
        else:external.append(r.request.url);r.abort()
    context.route('**/*',route)
    page.goto(origin,wait_until='networkidle')
    page.locator('#fileLoad').set_input_files({'name':'studio.astudio.json','mimeType':'application/json','buffer':json.dumps(project).encode()})
    expect(page.locator('#propName')).to_have_value('Studio sample')
    page.locator('#tab3d').click();expect(page.locator('#view3d canvas')).to_be_visible()
    page.locator('#cleanRender').check()
    page.wait_for_timeout(450)
    def status():return page.evaluate('archiStudio.conceptRender()')
    def geometry():return page.evaluate('({walls:archiStudio.state.walls,doors:archiStudio.state.doors,windows:archiStudio.state.windows,rooms:archiStudio.state.rooms})')
    def shot(name):
        page.wait_for_timeout(250)
        data=page.locator('#view3d canvas').screenshot(path=str(args.output/name))
        return Image.open(io.BytesIO(data))
    before=geometry();classic=status();assert classic['look']=='classic' and classic['mapCount']==0
    a=shot('classic.png')
    page.locator('#conceptLook').select_option('studio')
    expect(page.locator('#conceptRenderStatus')).to_contain_text('4 local maps')
    studio=status();assert studio['look']=='studio' and studio['reflections'] and not studio['reflectionFallback']
    camera_close(classic['camera'],studio['camera']);assert geometry()==before
    b=shot('studio.png');assert difference(a,b)>1.0,'same-camera pixels were not changed by Studio surfaces'
    page.locator('#conceptExposure').evaluate("el=>{el.value='1.0';el.dispatchEvent(new Event('input',{bubbles:true}));}")
    expect(page.locator('#conceptExposureValue')).to_have_text('+1.0 EV')
    c=shot('studio-exposure.png');assert difference(b,c)>1.0
    camera_close(studio['camera'],status()['camera']);assert geometry()==before
    with page.expect_download() as download:page.locator('#btnConceptReport').click()
    report=json.loads(download.value.path().read_text());assert report['sourceViewport']['look']=='studio' and report['sourceViewport']['exposure']==1
    with page.expect_download() as download:page.locator('#btnSave').click()
    saved=json.loads(download.value.path().read_text());assert saved['renderStudio']=={'look':'studio','exposure':1}
    page.locator('#btnConceptReset').click()
    expect(page.locator('#conceptLook')).to_have_value('classic')
    assert status()['mapCount']==0 and not status()['reflections']
    restored=shot('classic-restored.png');assert difference(a,restored)<1.5
    page.locator('#conceptLook').select_option('studio');page.locator('#btnQuality').click()
    expect(page.locator('#conceptRenderStatus')).to_contain_text('shadow')
    high=status();assert high['shadow']['enabled'] and high['shadow']['mapSize']<=2048
    shot('studio-high.png')
    page.locator('#presetSel').select_option('night');assert not status()['shadow']['enabled']
    shot('studio-night.png')
    page.locator('#presetSel').select_option('day')
    page.locator('[data-ribbon="export"]').click()
    with page.expect_download() as download:page.locator('#btnShotHQ').click()
    output=download.value.path();image=Image.open(output);assert image.width*image.height<=16_000_000
    with page.expect_download() as download:page.locator('#btnExportGLB').click()
    glb=download.value.path().read_bytes();(args.output/'classic-source.glb').write_bytes(glb)
    data=glb_json(glb);assert not data.get('images') and not data.get('textures') and data.get('meshes')
    assert status()['mapCount']==4 and geometry()==before
    # Older saves restore Classic despite previous Studio session.
    page.locator('#fileLoad').set_input_files({'name':'old.astudio.json','mimeType':'application/json','buffer':json.dumps(project).encode()})
    expect(page.locator('#propName')).to_have_value('Studio sample');page.wait_for_timeout(300)
    assert status()['look']=='classic' and status()['exposure']==0
    page.locator('#fileLoad').set_input_files({'name':'saved.astudio.json','mimeType':'application/json','buffer':json.dumps(saved).encode()})
    page.wait_for_timeout(400);assert status()['look']=='studio' and status()['exposure']==1
    assert not errors and not external and not bad,(errors,external,bad)
    (args.output/'render-browser-evidence.json').write_text(json.dumps({'browser':browser.version,'classicStudioMeanDifference':difference(a,b),'restoredMeanDifference':difference(a,restored),'status':status()},indent=2))
    print('PASS: same-camera real pixels, exposure, classic restoration, high shadow cap, night, local status/setup, PNG and classic GLB, project migration, no page errors/external requests.')
    browser.close()
