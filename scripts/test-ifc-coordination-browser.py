#!/usr/bin/env python3
"""Real WebGL/IFC comparison and BCF UI acceptance; local synthetic files only."""
import argparse,csv,hashlib,io,json
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright,expect
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--port',type=int,default=7100);parser.add_argument('--executable',required=True)
parser.add_argument('--fixtures',type=Path,required=True);parser.add_argument('--output',type=Path,required=True)
args=parser.parse_args();args.output.mkdir(parents=True,exist_ok=True)
origin=f'http://127.0.0.1:{args.port}/'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=args.executable,headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    context=browser.new_context(viewport={'width':1440,'height':950},accept_downloads=True)
    page=context.new_page();errors=[];external=[];bad=[]
    page.on('pageerror',lambda e:errors.append(str(e)));context.on('response',lambda r:bad.append((r.status,r.url)) if r.status>=400 else None)
    def route(r):
        if r.request.url.startswith(origin):r.continue_()
        else:external.append(r.request.url);r.abort()
    context.route('**/*',route)
    page.goto(origin,wait_until='networkidle')
    def save():
        with page.expect_download() as d:page.locator('#btnSave').click()
        return json.loads(d.value.path().read_text())
    before=save()
    page.locator('[data-ribbon="review"]').click();page.locator('#btnIFCRevisionReview').click()
    page.locator('#ifcRevPrior').set_input_files(str(args.fixtures/'prior.ifc'));page.locator('#ifcRevCurrent').set_input_files(str(args.fixtures/'current.ifc'));page.locator('#ifcRevShared').check()
    page.locator('#btnIFCRevCompare').click();expect(page.locator('#ifcRevStatus')).to_contain_text('Comparison complete',timeout=90000)
    expect(page.locator('#ifcRevVisualStatus')).to_contain_text('linked camera');expect(page.locator('#ifcRevPriorView canvas')).to_be_visible();expect(page.locator('#ifcRevCurrentView canvas')).to_be_visible()
    page.locator('#ifcRevVisualPanel').scroll_into_view_if_needed();page.locator('#ifcRevVisualPanel').screenshot(path=str(args.output/'comparison.png'))
    with page.expect_download() as d:page.locator('#btnIFCRevJSON').click()
    report=json.loads(d.value.path().read_text());(args.output/'revision-report.json').write_text(json.dumps(report,indent=2))
    assert report['matched']==4 and report['counts']['changed indicators']==4
    # Direct geometry-based verification on the same exact files and real WASM worker, using exported viewport class.
    direct=page.evaluate("""async()=>{
      const [{RevisionViewport},THREE]=await Promise.all([import('/js/ifc-review-viewport.js'),import('three')]);
      const inputs=await Promise.all(['#ifcRevPrior','#ifcRevCurrent'].map(async s=>{const f=document.querySelector(s).files[0];return {name:f.name,buffer:await f.arrayBuffer()};}));
      const data=await new Promise((resolve,reject)=>{const w=new Worker('/js/ifc-revision-worker.js',{type:'module'});w.onerror=e=>{w.terminate();reject(Error(e.message));};w.onmessage=({data})=>{if(data.stage)return;w.terminate();data.ok?resolve(data):reject(Error(data.error));};w.postMessage({inputs,settings:{sharedFrame:true,toleranceMm:10}},inputs.map(i=>i.buffer));});
      const host=document.createElement('div');host.style.cssText='display:flex;gap:4px;position:absolute;left:10px;top:10px;background:#182332;z-index:999';
      const slots={};for(const side of ['prior','current']){const el=document.createElement('div');el.style.cssText='width:420px;height:300px;position:relative';host.append(el);slots[side]=el;}
      document.getElementById('ifcRevisionDialog').append(host);
      let pick=null,v;
      try{
        v=new RevisionViewport(slots,data.visual,data.report,(row,side)=>{pick={row,side};v.select(row);});
        const a=v.panes.prior,b=v.panes.current;
        const sameFrame=JSON.stringify(a.frame.origin)===JSON.stringify(b.frame.origin)&&a.frame.radius===b.frame.radius;
        const histogram=p=>{p.render();const gl=p.renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,buf=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buf);let red=0,green=0,amber=0,other=0;for(let i=0;i<buf.length;i+=4){const [r,g,b]=[buf[i],buf[i+1],buf[i+2]];if(r>g*1.3&&r>b*1.15&&r>75)red++;if(g>r*1.3&&g>b*1.1&&g>75)green++;if(r>g*1.03&&g>b*1.3&&r>90)amber++;if(r>70||g>75||b>80)other++;}return {red,green,amber,other};};
        const colors={prior:histogram(a),current:histogram(b)};
        const initial=b.camera.position.clone();
        a.camera.position.add(new THREE.Vector3(2,1,-.7));a.controls.target.add(new THREE.Vector3(.2,.1,.1));a.controls.update();
        const synchronized=initial.distanceTo(b.camera.position)>.1&&a.camera.position.distanceTo(b.camera.position)<1e-8&&a.controls.target.distanceTo(b.controls.target)<1e-8;
        v.fit();
        // Ray-cast against actual current geometry and pass the hit coordinate through the real pointer picker.
        const target=data.report.rows.find(r=>r.status==='changed indicators'&&r.current&&r.prior);
        v.select(target);v.focus(target);const rect=b.canvas.getBoundingClientRect(),ray=new THREE.Raycaster();let hitXY=null;
        for(let y=10;y<rect.height-10&&!hitXY;y+=4)for(let x=10;x<rect.width-10;x+=4){ray.setFromCamera(new THREE.Vector2(x/rect.width*2-1,-y/rect.height*2+1),b.camera);const hit=ray.intersectObjects(b.meshes.filter(m=>m.visible),false)[0];if(hit?.object.userData.row===target){hitXY=[rect.left+x,rect.top+y];break;}}
        if(!hitXY)throw Error('Could not ray-pick selected actual mesh');
        b.down({clientX:hitXY[0],clientY:hitXY[1],button:0});b.up({clientX:hitXY[0],clientY:hitXY[1]});
        const selectedBoth=pick?.row===target&&pick.side==='current'&&a.meshes.some(m=>m.userData.row===target&&m.material.emissive.getHex()!==0)&&b.meshes.some(m=>m.userData.row===target&&m.material.emissive.getHex()!==0);
        const sourceBefore=JSON.stringify(data.visual.prior.parts.map(p=>p.matrix));
        const capture=v.capture(target,'current');
        const matricesUnchanged=sourceBefore===JSON.stringify(data.visual.prior.parts.map(p=>p.matrix));
        const camera=capture.camera;
        v.dispose();const disposed=host.querySelectorAll('canvas').length===0;
        return {sameFrame,synchronized,selectedBoth,matricesUnchanged,disposed,colors,camera,captureBytes:capture.png.length};
      }finally{v?.dispose();host.remove();}
    }""")
    assert direct['sameFrame'] and direct['synchronized'] and direct['selectedBoth'] and direct['matricesUnchanged'] and direct['disposed'],direct
    assert direct['colors']['prior']['red']>30 and direct['colors']['current']['green']>30 and direct['colors']['prior']['amber']>30,direct
    # Select actual register element, create captured issue and verify edits do not replace viewpoint.
    def choose(row):
        page.locator('#ifcRevFilter').select_option('all')
        page.locator('#ifcRevRows tr').filter(has_text=row['guid']).first.locator('button').click()
        expect(page.locator('#btnIFCRevNewIssue')).to_be_enabled()
    def create(row,title,side,capture,notes):
        choose(row);page.locator('#btnIFCRevNewIssue').click()
        page.locator('#ifcIssueTitle').fill(title);page.locator('#ifcIssueAuthor').fill('QA & <team>');page.locator('#ifcIssueAssignee').fill('=not a formula');page.locator('#ifcIssueNotes').fill(notes)
        page.locator('#ifcIssueSide').select_option(side)
        if capture:expect(page.locator('#ifcIssueCapture')).to_be_checked()
        else:page.locator('#ifcIssueCapture').uncheck()
        page.locator('#btnIFCIssueSave').click();expect(page.locator('#ifcIssueMessage')).to_contain_text('Issue saved',timeout=30000)
    changed=next(r for r in report['rows'] if r['status']=='changed indicators' and r['current']['type']=='IfcWall')
    prior_only=next(r for r in report['rows'] if r['status']=='prior only')
    current_only=next(r for r in report['rows'] if r['status']=='current only')
    create(changed,'Check <wall> & opening','current',True,'Inspect the changed geometry.')
    expect(page.locator('#btnIFCRevCompare')).to_be_disabled();expect(page.locator('#ifcRevPrior')).to_be_disabled()
    create(prior_only,'Prior-only review','prior',True,'Confirm scope change, not a deletion claim.')
    create(current_only,'Text-only review','current',False,'No captured viewpoint.')
    expect(page.locator('#ifcIssueCount')).to_have_text('3 issues · 2 BCF-ready')
    with page.expect_download() as d:page.locator('#btnIFCIssueBCF').click()
    first=args.output/'before-edit.bcf';d.value.save_as(str(first))
    page.locator('#ifcIssueList .ifc-issue-card').filter(has_text='Check <wall>').get_by_role('button',name='Edit').click()
    page.locator('#ifcIssueStatus').select_option('Resolved');page.locator('#ifcIssueNotes').fill('Reviewed locally & requires confirmation.');page.locator('#btnIFCIssueSave').click()
    with page.expect_download() as d:page.locator('#btnIFCIssueBCF').click()
    file=args.output/'coordination.bcf';d.value.save_as(str(file))
    expect(page.locator('#ifcIssueMessage')).to_contain_text('2 with viewpoints; 1 text-only omitted')
    with ZipFile(first) as old,ZipFile(file) as new:
        assert old.testzip() is None and new.testzip() is None
        for n in old.namelist():
            if n.endswith(('snapshot.png','viewpoint.bcfv')):assert old.read(n)==new.read(n),n
    with page.expect_download() as d:page.locator('#btnIFCIssueJSON').click()
    ijson=json.loads(d.value.path().read_text());(args.output/'issues.json').write_text(json.dumps(ijson,indent=2))
    assert len(ijson['issues'])==3 and ijson['issues'][0]['status']=='Resolved' and ijson['issues'][2]['view'] is None
    with page.expect_download() as d:page.locator('#btnIFCIssueCSV').click()
    csv_text=d.value.path().read_text();rows=list(csv.DictReader(io.StringIO(csv_text)));assert len(rows)==3 and rows[0]['Assignee']=="'=not a formula"
    (args.output/'issues.csv').write_text(csv_text)
    page.locator('#ifcIssuePanel').scroll_into_view_if_needed();page.locator('#ifcIssuePanel').screenshot(path=str(args.output/'issues.png'))
    page.set_viewport_size({'width':390,'height':844})
    assert page.locator('#ifcRevisionDialog').evaluate('(e)=>e.scrollWidth<=e.clientWidth+2')
    page.locator('#ifcRevVisualPanel').scroll_into_view_if_needed();page.locator('#ifcRevVisualPanel').screenshot(path=str(args.output/'comparison-mobile.png'))
    page.set_viewport_size({'width':1440,'height':950})
    # Work is protected by explicit discard confirmation.
    page.once('dialog',lambda d:d.dismiss());page.locator('#btnIFCRevisionClose').click();expect(page.locator('#ifcRevisionDialog')).to_be_visible()
    page.once('dialog',lambda d:d.accept());page.locator('#btnIFCRevisionClose').click();expect(page.locator('#ifcRevisionDialog')).not_to_be_visible();expect(page.locator('#ifcRevPriorView canvas')).to_have_count(0)
    assert save()==before
    # Unconfirmed model frame and stale report clearing.
    page.locator('#btnIFCRevisionReview').click();page.locator('#ifcRevPrior').set_input_files(str(args.fixtures/'prior.ifc'));page.locator('#ifcRevCurrent').set_input_files(str(args.fixtures/'moved.ifc'))
    page.locator('#btnIFCRevCompare').click();expect(page.locator('#ifcRevStatus')).to_contain_text('Comparison complete',timeout=90000);expect(page.locator('#ifcRevVisualStatus')).to_contain_text('independently framed')
    page.locator('#ifcRevTolerance').fill('20');expect(page.locator('#ifcRevPriorView canvas')).to_have_count(0);expect(page.locator('#btnIFCRevJSON')).to_be_disabled()
    page.locator('#btnIFCRevisionClose').click()
    assert not errors,errors;assert not external,external;assert not bad,bad
    evidence={'chromium':browser.version,'actual_wasm_and_webgl':direct,'issues':3,'bcf_topics':2,'text_only_omitted':1,'immutable_viewpoints_after_edit':True,'formula_safe_csv':True,'session_guard':True,'unchanged_project':True,'mobile_checked':True,'unconfirmed_frame_independent':True,'stale_and_close_disposed':True,'no_external_requests':True,'no_page_errors':True,'no_failed_http_responses':True}
    (args.output/'browser.json').write_text(json.dumps(evidence,indent=2)+'\n');print('PASS:',json.dumps(evidence));browser.close()
