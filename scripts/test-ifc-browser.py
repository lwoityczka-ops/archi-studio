#!/usr/bin/env python3
"""Optional local browser smoke; requires Playwright and a Chromium installation.
Start npm run dev before executing. No client files or network services used.
"""
import argparse
import csv
import json
import struct
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--executable',help='Optional local Chromium executable path')
parser.add_argument('--port',type=int,default=7100)
parser.add_argument('--software-webgl',action='store_true',help='Use software GPU for local synthetic checks')
parser.add_argument('--revit-example',type=Path,help='Optional reviewed Revit 2021 sample from milestone 003')
parser.add_argument('--screenshot',type=Path,help='Optional screenshot output path')
args=parser.parse_args()
root=Path(__file__).resolve().parent.parent
origin=f'http://127.0.0.1:{args.port}/'
flags=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] if args.software_webgl else []
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=args.executable,headless=True,args=flags)
    context=browser.new_context(viewport={'width':1280,'height':900},device_scale_factor=1,accept_downloads=True)
    page=context.new_page();errors=[];external=[];bad=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    context.on('response',lambda r:bad.append((r.status,r.url)) if r.status>=400 else None)
    def route(r):
        if r.request.url.startswith(origin):r.continue_()
        else:external.append(r.request.url);r.abort()
    context.route('**/*',route)
    page.goto(origin,wait_until='networkidle')
    project={'projectName':'Synthetic untouched plan','wallHeight':2.7,'wallThickness':.2,'walls':[{'id':1,'x1':0,'y1':0,'x2':6,'y2':0},{'id':2,'x1':6,'y1':0,'x2':6,'y2':4}],'doors':[{'id':3,'wallId':1,'t':.3,'width':1,'height':2.1}],'windows':[{'id':4,'wallId':2,'t':.5,'width':1.2,'height':1.1,'sill':.8}]}
    page.locator('#fileLoad').set_input_files({'name':'synthetic.astudio.json','mimeType':'application/json','buffer':json.dumps(project).encode()})
    expect(page.locator('#propName')).to_have_value(project['projectName'])
    def save():
        with page.expect_download() as d:page.locator('#btnSave').click()
        return json.loads(d.value.path().read_text())
    before=save()
    page.locator('[data-ribbon="export"]').click()
    page.locator('#fileIFCGeometry').set_input_files(str(root/'examples/openbim-concept.ifc'))
    expect(page.locator('#ifcGeometryStatus')).to_contain_text('4 rendered elements',timeout=60000)
    expect(page.locator('#ifcGeometryHost canvas')).to_be_visible()
    expect(page.locator('#ifcElementSelect')).to_be_enabled()
    page.locator('#ifcElementSelect').select_option(index=1)
    expect(page.locator('#ifcElementDetails')).to_contain_text('GlobalId:')
    page.locator('#btnIFCFit').click()
    if args.screenshot:page.screenshot(path=str(args.screenshot))
    print('IFC preview:',page.locator('#ifcGeometryStatus').inner_text())
    page.locator('#btnIFCCloseGeometry').click()
    expect(page.locator('#ifcGeometryDialog')).not_to_be_visible()
    expect(page.locator('#ifcGeometryHost canvas')).to_have_count(0)
    page.set_viewport_size({'width':390,'height':844})
    page.locator('#fileIFCGeometry').set_input_files(str(root/'examples/openbim-millimetres.ifc'))
    expect(page.locator('#ifcGeometryStatus')).to_contain_text('6.10 × 2.70 × 4.10',timeout=60000)
    box=page.locator('#ifcGeometryDialog').bounding_box()
    assert box['x']>=0 and box['width']<=390 and box['height']<=844,box
    page.locator('#ifcPresentationPanel summary').click()
    expect(page.locator('#ifcExplode')).to_be_disabled()
    page.locator('#ifcSectionAxis').select_option('x')
    page.locator('#ifcViewPreset').select_option('top')
    assert page.locator('#ifcGeometryDialog').evaluate('(e)=>e.scrollWidth<=e.clientWidth+2')
    page.locator('#btnIFCResetPresentation').click()
    page.locator('#ifcPresentationPanel summary').click()
    page.locator('#ifcStudioPanel summary').click()
    expect(page.locator('#ifcFinish')).to_be_disabled()
    page.locator('#ifcLighting').select_option('overcast')
    expect(page.locator('#ifcStudioStatus')).to_contain_text('Local reflections',timeout=30000)
    assert page.locator('#ifcGeometryDialog').evaluate('(e)=>e.scrollWidth<=e.clientWidth+2')
    page.locator('#btnIFCResetStudio').click()
    page.locator('#btnIFCCloseGeometry').click()
    page.set_viewport_size({'width':1280,'height':900})
    page.locator('#fileIFCGeometry').set_input_files(str(root/'examples/openbim-navigation.ifc'))
    expect(page.locator('#ifcVisibleCount')).to_have_text('5 of 5 elements visible',timeout=60000)
    upper=page.locator('#ifcStoreySelect option').filter(has_text='Upper').get_attribute('value')
    page.locator('#ifcStoreySelect').select_option(upper)
    expect(page.locator('#ifcVisibleCount')).to_have_text('3 of 5 elements visible')
    expect(page.locator('#ifcElementSelect option')).to_have_count(4)
    page.locator('#ifcClassSelect').select_option('IfcWall')
    expect(page.locator('#ifcVisibleCount')).to_have_text('1 of 5 elements visible')
    page.locator('#ifcElementSelect').select_option(index=1)
    expect(page.locator('#ifcElementDetails')).to_contain_text('Storey: Upper')
    page.locator('#btnIFCHide').click()
    expect(page.locator('#ifcVisibleCount')).to_have_text('0 of 5 elements visible')
    expect(page.locator('#ifcElementSelect')).to_be_disabled()
    expect(page.locator('#btnIFCFit')).to_be_disabled()
    expect(page.locator('#btnIFCHide')).to_be_disabled()
    page.locator('#btnIFCResetVisibility').click()
    expect(page.locator('#ifcVisibleCount')).to_have_text('5 of 5 elements visible')
    page.locator('#ifcStoreySelect').select_option('unassigned')
    expect(page.locator('#ifcVisibleCount')).to_have_text('1 of 5 elements visible')
    page.locator('#ifcElementSelect').select_option(index=1)
    expect(page.locator('#ifcElementDetails')).to_contain_text('Storey: Unassigned')
    page.locator('#btnIFCResetVisibility').click()
    page.locator('#ifcElementSelect').select_option(index=1)
    page.locator('#btnIFCIsolate').click()
    expect(page.locator('#ifcVisibleCount')).to_have_text('1 of 5 elements visible')
    page.locator('#btnIFCFit').click()
    page.locator('#btnIFCResetVisibility').click()
    expect(page.locator('#ifcVisibleCount')).to_have_text('5 of 5 elements visible')
    page.locator('#btnIFCCloseGeometry').click()
    page.locator('#fileIFCGeometry').set_input_files(str(root/'examples/openbim-intelligence.ifc'))
    expect(page.locator('#ifcScheduleStatus')).to_have_text('3/5 visible elements with occurrence quantities',timeout=60000)
    ground=page.locator('#ifcElementSelect option').filter(has_text='Ground wall').get_attribute('value')
    page.locator('#ifcElementSelect').select_option(ground)
    inspector=page.locator('#ifcInspectorData')
    for value in ['90 min','60 min','Synthetic concrete','W-01','MILLI METRE','Mesh extent estimate','<fixture> & local only']:
        expect(inspector).to_contain_text(value)
    expect(inspector.locator('fixture')).to_have_count(0)
    if args.screenshot:page.screenshot(path=str(args.screenshot))
    page.locator('#ifcPresentationPanel summary').click()
    expect(page.locator('#ifcSectionPosition')).to_be_disabled()
    page.locator('#ifcSectionAxis').select_option('y')
    expect(page.locator('#ifcSectionPosition')).to_be_enabled()
    page.locator('#ifcSectionPosition').fill('45')
    expect(page.locator('#ifcSectionValue')).to_contain_text('45%')
    page.locator('#ifcSectionSide').select_option('upper')
    page.locator('#ifcViewPreset').select_option('front')
    page.locator('#btnIFCFit').click()
    expect(page.locator('#ifcScheduleStatus')).to_have_text('3/5 visible elements with occurrence quantities')
    expect(inspector).to_contain_text('Mesh extent estimate')
    page.locator('#ifcSectionAxis').select_option('off')
    page.locator('#ifcExplode').fill('100')
    expect(page.locator('#ifcExplodeValue')).not_to_have_text('0 m / level')
    page.locator('#ifcViewPreset').select_option('axon')
    page.locator('#ifcRenderStyle').select_option('clay')
    expect(page.locator('#ifcVisibleCount')).to_have_text('5 of 5 elements visible')
    canvas=page.locator('#ifcGeometryHost canvas')
    before_capture=canvas.evaluate('(e)=>[e.width,e.height,e.clientWidth,e.clientHeight]')
    if args.screenshot:page.screenshot(path=str(args.screenshot))
    with page.expect_download() as png:
        page.locator('#btnIFCViewPNG').click()
    content=png.value.path().read_bytes()
    assert content.startswith(b'\x89PNG\r\n\x1a\n')
    size=struct.unpack('>II',content[16:24])
    assert 0<size[0]<=2560 and 0<size[1]<=2560 and size[0]*size[1]<=3686400,size
    assert canvas.evaluate('(e)=>[e.width,e.height,e.clientWidth,e.clientHeight]')==before_capture
    expect(page.locator('#ifcPresentationStatus')).to_contain_text('PNG captured')
    page.locator('#btnIFCResetPresentation').click()
    expect(page.locator('#ifcSectionAxis')).to_have_value('off')
    expect(page.locator('#ifcExplode')).to_have_value('0')
    expect(page.locator('#ifcViewPreset')).to_have_value('perspective')
    expect(page.locator('#ifcRenderStyle')).to_have_value('source')
    page.locator('#ifcPresentationPanel summary').click()
    page.locator('#ifcStudioPanel summary').click()
    page.locator('#ifcLighting').select_option('day')
    expect(page.locator('#ifcStudioStatus')).to_contain_text('Local reflections',timeout=30000)
    page.locator('#ifcFinish').select_option('timber')
    expect(page.locator('#ifcStudioStatus')).to_contain_text('1 finish override')
    page.locator('#ifcExposure').fill('0.5')
    page.locator('#ifcShadows').check()
    expect(page.locator('#ifcStudioStatus')).to_contain_text('Self-shadows')
    expect(page.locator('#ifcScheduleStatus')).to_have_text('3/5 visible elements with occurrence quantities')
    expect(inspector).to_contain_text('Synthetic concrete')
    page.locator('#ifcPresentationPanel summary').click()
    with page.expect_download() as studio_png:
        page.locator('#btnIFCViewPNG').click()
    assert studio_png.value.path().read_bytes().startswith(b'\x89PNG\r\n\x1a\n')
    page.locator('#ifcSectionAxis').select_option('z')
    expect(page.locator('#ifcStudioStatus')).to_contain_text('Shadows paused: section')
    page.locator('#ifcSectionAxis').select_option('off')
    expect(page.locator('#ifcStudioStatus')).to_contain_text('Self-shadows')
    page.locator('#ifcRenderStyle').select_option('clay')
    expect(page.locator('#ifcFinish')).to_be_disabled()
    expect(page.locator('#ifcStudioStatus')).to_contain_text('masked by clay')
    page.locator('#ifcRenderStyle').select_option('source')
    expect(page.locator('#ifcFinish')).to_have_value('timber')
    page.locator('#btnIFCResetStudio').click()
    expect(page.locator('#ifcFinish')).to_have_value('source')
    expect(page.locator('#ifcStudioStatus')).to_contain_text('0 finish overrides')
    page.locator('#ifcStudioPanel summary').click()
    page.locator('#ifcPresentationPanel summary').click()
    print('PASS: render studio controls, local reflections, explicit finish, exposure, PNG, source property invariance and shadow suppression.')
    print('PASS: presentation controls, orthographic view, PNG dimensions/restore and unchanged schedule',size)
    page.locator('#ifcSchedulePanel summary').click()
    expect(page.locator('#ifcScheduleData')).to_contain_text('Partial coverage')
    expect(page.locator('#ifcScheduleData')).to_contain_text('10 m²')
    expect(page.locator('#ifcScheduleData')).to_contain_text('3 type quantity entries excluded')
    with page.expect_download() as d:
        page.locator('#btnIFCScheduleCSV').click()
    data=list(csv.DictReader(d.value.path().read_text().splitlines()))
    assert len(data)==11 and sum(r['Origin']=='occurrence' for r in data)==9,data
    assert any(r['Element name']=="'=Site wall" for r in data),data
    assert all(r['Origin']!='type' for r in data),data
    ground_storey=page.locator('#ifcStoreySelect option').filter(has_text='Ground').get_attribute('value')
    page.locator('#ifcStoreySelect').select_option(ground_storey)
    expect(page.locator('#ifcScheduleStatus')).to_have_text('2/2 visible elements with occurrence quantities')
    expect(page.locator('#ifcScheduleData')).to_contain_text('4 m')
    page.locator('#ifcClassSelect').select_option('IfcColumn')
    expect(page.locator('#ifcScheduleStatus')).to_have_text('0/0 visible elements with occurrence quantities')
    expect(page.locator('#btnIFCScheduleCSV')).to_be_disabled()
    page.locator('#btnIFCCloseGeometry').click()
    expect(page.locator('#ifcInspectorData')).to_be_empty()
    expect(page.locator('#ifcScheduleData')).to_be_empty()
    print('PASS: source property inspector, type/occurrence provenance, safe CSV, visible schedule and cleanup.')
    if args.revit_example:
        page.locator('#fileIFCGeometry').set_input_files(str(args.revit_example))
        expect(page.locator('#ifcVisibleCount')).to_have_text('115 of 115 elements visible',timeout=60000)
        expect(page.locator('#ifcGeometryStatus')).to_contain_text('IFC2X3')
        expect(page.locator('#ifcScheduleStatus')).to_have_text('0/115 visible elements with occurrence quantities')
        level1=page.locator('#ifcStoreySelect option').filter(has_text='Level 1').get_attribute('value')
        level2=page.locator('#ifcStoreySelect option').filter(has_text='Level 2').get_attribute('value')
        page.locator('#ifcStoreySelect').select_option(level1)
        expect(page.locator('#ifcVisibleCount')).to_have_text('46 of 115 elements visible')
        page.locator('#ifcStoreySelect').select_option(level2)
        expect(page.locator('#ifcVisibleCount')).to_have_text('69 of 115 elements visible')
        page.locator('#btnIFCFit').click()
        page.locator('#btnIFCResetVisibility').click()
        page.locator('#btnIFCFit').click()
        page.locator('#ifcPresentationPanel summary').click()
        page.locator('#ifcExplode').fill('70')
        page.locator('#ifcSectionAxis').select_option('z')
        page.locator('#ifcSectionPosition').fill('45')
        page.locator('#ifcViewPreset').select_option('axon')
        page.locator('#ifcRenderStyle').select_option('clay')
        page.locator('#btnIFCFit').click()
        expect(page.locator('#ifcVisibleCount')).to_have_text('115 of 115 elements visible')
        expect(page.locator('#ifcScheduleStatus')).to_have_text('0/115 visible elements with occurrence quantities')
        with page.expect_download() as revit_png:
            page.locator('#btnIFCViewPNG').click()
        assert revit_png.value.path().read_bytes().startswith(b'\x89PNG\r\n\x1a\n')
        page.locator('#btnIFCResetPresentation').click()
        page.locator('#ifcPresentationPanel summary').click()
        page.locator('#ifcStudioPanel summary').click()
        page.locator('#ifcLighting').select_option('day')
        page.locator('#ifcShadows').check()
        expect(page.locator('#ifcStudioStatus')).to_contain_text('Self-shadows',timeout=30000)
        page.locator('#ifcElementSelect').select_option(index=1)
        page.locator('#ifcFinish').select_option('steel')
        page.locator('#ifcElementSelect').select_option('')
        expect(page.locator('#ifcStudioStatus')).to_contain_text('1 finish override')
        expect(page.locator('#ifcScheduleStatus')).to_have_text('0/115 visible elements with occurrence quantities')
        page.locator('#ifcPresentationPanel summary').click()
        page.locator('#ifcViewPreset').select_option('axon')
        page.locator('#ifcPresentationPanel summary').click()
        if args.screenshot:page.screenshot(path=str(args.screenshot.with_name(args.screenshot.stem+'-revit.png')))
        with page.expect_download() as advanced_png:
            page.locator('#btnIFCViewPNG').click()
        assert advanced_png.value.path().read_bytes().startswith(b'\x89PNG\r\n\x1a\n')
        page.locator('#btnIFCResetStudio').click()
        page.locator('#btnIFCCloseGeometry').click()
        print('PASS: Revit render studio daylight, self-shadows, explicit finish and PNG.')
        print('PASS: Revit IFC2X3, two storeys, visibility, fit, clipped exploded clay axonometric PNG and unchanged quantity coverage.')
    page.locator('#fileIFCGeometry').set_input_files({'name':'bad.ifc','mimeType':'application/octet-stream','buffer':b'NOT A STEP'})
    expect(page.locator('#ifcGeometryStatus')).to_contain_text('Not an IFC STEP file',timeout=15000)
    page.locator('#btnIFCCloseGeometry').click()
    # Direct real-WebGL test with two original synthetic overlapping triangles.
    # The front triangle is red; the back triangle blue. A Z clipping plane
    # must remove the front from both the framebuffer and ray picking.
    result=page.evaluate("""async () => {
      const {IFCPreview}=await import('/js/ifc-viewer.js');
      const host=document.createElement('div');
      host.style.cssText='position:fixed;top:0;left:0;width:300px;height:300px;z-index:99999';
      document.body.append(host);let selected=null;
      const api=new IFCPreview(host,e=>selected=e?.id??null);
      const make=(id,z,color,storeyId)=>({element:{id,type:'IfcWall',name:'Synthetic triangle',storeyId,extents:[2,2,0]},matrix:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],positions:new Float32Array([-1,-1,z,1,-1,z,0,1,z]),normals:new Float32Array([0,0,1,0,0,1,0,0,1]),indices:new Uint32Array([0,1,2]),color,bounds:{min:[-1,-1,z],max:[1,1,z]}});
      const parts=[make(1,1,[1,0,0,1],10),make(2,-1,[0,0,1,1],20)];
      const pixel=async()=>{
        const {blob,width,height}=await api.capturePNG();
        const image=await createImageBitmap(blob),canvas=document.createElement('canvas');
        canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d');
        ctx.drawImage(image,0,0);image.close();return [...ctx.getImageData(Math.floor(width/2),Math.floor(height/2),1,1).data];
      };
      const pick=()=>{const b=api.renderer.domElement.getBoundingClientRect();api.pick({clientX:b.left+b.width/2,clientY:b.top+b.height/2});return selected;};
      try{
        api.load(parts);api.applyPresentation({view:'front'});
        const p1=pick(),red=await pixel();
        api.applyPresentation({axis:'z',position:50,side:'lower'});
        const p2=pick(),blue=await pixel();
        api.applyPresentation({side:'upper'});const p3=pick(),flipped=await pixel();
        api.applyPresentation({axis:'off',explode:100,view:'axon'},{fit:true});
        const offset=api.meshes[1].matrix.elements[13],source=parts[1].matrix[13];
        api.applyPresentation({explode:0,view:'top'},{fit:true});
        return {picks:[p1,p2,p3],pixels:[red,blue,flipped],offset,source,restored:api.meshes[1].matrix.elements[13],ortho:api.camera.isOrthographicCamera,locked:!api.controls.enableRotate};
      }finally{api.dispose();host.remove();}
    }""")
    assert result['picks']==[1,2,1],result
    red,blue,flipped=result['pixels']
    assert red[0]>red[2]+40 and blue[2]>blue[0]+40 and flipped[0]>flipped[2]+40,result
    assert result['offset']>0 and result['source']==result['restored']==0 and result['ortho'] and result['locked'],result
    print('PASS: actual framebuffer clipping, clipped ray picking, explosion matrix restoration and orthographic controls',result)
    # Actual framebuffer checks of original procedural lighting, PBR finish,
    # real cast shadows and source restoration on a small independent box scene.
    render_result=page.evaluate("""async () => {
      const {IFCPreview}=await import('/js/ifc-viewer.js');
      const THREE=await import('three');
      const host=document.createElement('div');
      host.style.cssText='position:fixed;top:0;left:0;width:300px;height:300px;z-index:99999';
      document.body.append(host);
      const api=new IFCPreview(host,()=>{});
      const make=(id,dimensions,position,color,storeyId)=>{
        const g=new THREE.BoxGeometry(...dimensions);g.computeBoundingBox();
        const matrix=new THREE.Matrix4().makeTranslation(...position).toArray();
        const min=g.boundingBox.min.toArray().map((n,i)=>n+position[i]),max=g.boundingBox.max.toArray().map((n,i)=>n+position[i]);
        const part={element:{id,type:'IfcSlab',name:'Original synthetic studio shape',storeyId,extents:dimensions},matrix,positions:g.attributes.position.array,normals:g.attributes.normal.array,indices:g.index.array,color,bounds:{min,max}};
        g.dispose();return part;
      };
      const parts=[make(1,[6,.2,6],[0,-.1,0],[.72,.72,.72,1],10),make(2,[1.2,1.5,1.2],[0,.75,0],[.65,.55,.43,1],20),make(3,[.6,.6,.6],[-1,.3,-1],[.35,.6,.8,.4],10)];
      const pixels=async()=>{
        const {blob,width,height}=await api.capturePNG(),image=await createImageBitmap(blob),c=document.createElement('canvas');
        c.width=width;c.height=height;const ctx=c.getContext('2d');ctx.drawImage(image,0,0);image.close();return ctx.getImageData(0,0,width,height).data;
      };
      const compare=(a,b)=>{
        let changed=0,darker=0,sum=0;
        for(let i=0;i<a.length;i+=4){const delta=(a[i]+a[i+1]+a[i+2])-(b[i]+b[i+1]+b[i+2]);const diff=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);sum+=diff;if(diff>30)changed++;if(delta>45)darker++;}
        return {changed,darker,meanRGBDelta:sum/(a.length/4*3)};
      };
      const snapshot=m=>({color:m.material.color.toArray(),roughness:m.material.roughness,metalness:m.material.metalness,envIntensity:m.material.envMapIntensity,opacity:m.material.opacity,transparent:m.material.transparent,depthWrite:m.material.depthWrite,matrix:m.matrix.toArray()});
      const timing=()=>{
        const gl=api.renderer.getContext(),samples=[];
        for(let i=0;i<5;i++){const t=performance.now();api.render();gl.finish();samples.push(performance.now()-t);}
        samples.sort((a,b)=>a-b);
        return {p50ms:samples[2],maxMs:samples[4],calls:api.renderer.info.render.calls,triangles:api.renderer.info.render.triangles};
      };
      try{
        api.load(parts);api.applyPresentation({view:'top'});
        const original=await pixels(),baselineTiming=timing(),source=api.meshes.map(snapshot);
        api.studio.setFinish(2,'steel');
        const sourceLightingUntouched=api.meshes[0].material.envMapIntensity===0&&api.meshes[1].material.envMapIntensity===.65&&api.meshes[2].material.envMapIntensity===0;
        api.studio.clearFinishes();
        const views={};for(const lighting of ['day','overcast','evening','interior']){
          api.studio.setState({lighting});views[lighting]=compare(original,await pixels());
        }
        api.studio.setState({lighting:'day',exposure:0});
        const unshadowed=await pixels();api.studio.setState({exposure:1});const bright=await pixels();
        const exposureDiff=compare(bright,unshadowed);api.studio.setState({exposure:0,shadows:true});const shadowed=await pixels();
        const shadowDiff=compare(unshadowed,shadowed),shadowActive=api.studio.shadow.enabled,shadowTiming=timing(),shadowMap=api.light.shadow.mapSize.x;
        const masks=[api.meshes[0].receiveShadow,api.meshes[1].castShadow,!api.meshes[2].castShadow,!api.meshes[2].receiveShadow];
        api.studio.setState({shadows:false});
        const finishBefore=await pixels();
        api.studio.setFinish(2,'steel');api.studio.setFinish(3,'glass');
        const finishDiff=compare(finishBefore,await pixels()),metal=api.meshes[1].material.metalness,opacity=api.meshes[2].material.opacity,transparent=api.meshes[2].material.transparent;
        const environment=!!api.scene.environment;
        api.applyPresentation({style:'clay'});const clay=api.meshes[1].material.metalness===0;
        api.applyPresentation({style:'source'});const restoredFinish=api.meshes[1].material.metalness===metal;
        api.studio.setState({shadows:true});api.applyPresentation({axis:'x',position:50});const sectionPause=!api.studio.shadow.enabled;
        api.applyPresentation({axis:'off'});const sectionResume=api.studio.shadow.enabled;
        api.applyPresentation({explode:50});const explodePause=!api.studio.shadow.enabled;
        api.applyPresentation({explode:0},{fit:true});const explodeResume=api.studio.shadow.enabled;
        api.studio.reset();const after=api.meshes.map(snapshot),resetPixel=compare(original,await pixels());
        return {views,sourceLightingUntouched,exposureDiff,shadowDiff,shadowActive,shadowMap,masks,baselineTiming,shadowTiming,finishDiff,metal,opacity,transparent,environment,clay,restoredFinish,sectionPause,sectionResume,explodePause,explodeResume,sourceRestored:JSON.stringify(source)===JSON.stringify(after),resetPixel,environmentDisabled:api.scene.environment===null,exposureReset:api.renderer.toneMappingExposure===1};
      }finally{api.dispose();host.remove();}
    }""")
    assert all(v['changed']>1000 for v in render_result['views'].values()),render_result
    assert render_result['sourceLightingUntouched'] and render_result['exposureDiff']['darker']>1000,render_result
    assert render_result['shadowActive'] and render_result['shadowMap']<=1024 and render_result['shadowDiff']['darker']>100,render_result
    assert all(render_result['masks']) and render_result['finishDiff']['changed']>100,render_result
    assert render_result['metal']==.82 and render_result['opacity']==.4 and render_result['transparent'],render_result
    assert all(render_result[k] for k in ['environment','clay','restoredFinish','sectionPause','sectionResume','explodePause','explodeResume','sourceRestored','environmentDisabled','exposureReset']),render_result
    assert render_result['resetPixel']['meanRGBDelta']<.05,render_result
    print('PASS: real framebuffer studio moods, cast shadows, material finishes and exact source restoration',json.dumps(render_result,sort_keys=True))
    assert before==save(), 'Read-only IFC preview modified the editable project'
    page.locator('#tab3d').click();expect(page.locator('#view3d canvas')).to_be_visible()
    page.locator('#presetSel').select_option('studio');page.locator('#cleanRender').check()
    with page.expect_download(timeout=30000) as image:page.locator('#btnShot').click()
    assert image.value.path().read_bytes().startswith(b'\x89PNG\r\n\x1a\n')
    assert not errors,errors
    assert not external,external
    assert not bad,bad
    print('PASS: IFC browser render, storey/class filtering, hide/isolate/reset, selection, fit, mobile viewport, close/reopen, malformed input, unchanged project, concept Studio PNG, no page errors/network requests.')
    browser.close()
