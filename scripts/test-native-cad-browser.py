#!/usr/bin/env python3
"""Local, synthetic native CAD acceptance. Existing Playwright, Chromium and ezdxf required."""
import argparse, hashlib, json, math
from pathlib import Path
import ezdxf
from playwright.sync_api import sync_playwright, expect

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--port',type=int,default=7100)
parser.add_argument('--executable',required=True)
parser.add_argument('--output',type=Path,required=True)
args=parser.parse_args();args.output.mkdir(parents=True,exist_ok=True)
base=f'http://127.0.0.1:{args.port}/'
source=args.output/'native-source.dxf'
doc=ezdxf.new('R2000');doc.units=4
doc.layers.new('REFERENCE');doc.layers.new('CURVES')
m=doc.modelspace()
m.add_line((1000000000,2000000000),(1000004000,2000000000),dxfattribs={'layer':'REFERENCE'})
m.add_arc((1000002000,2000000000),2000,0,180,dxfattribs={'layer':'CURVES'})
m.add_circle((1000002000,2000000000),500,dxfattribs={'layer':'CURVES'})
m.add_lwpolyline([(1000000000,2000000000,1),(1000004000,2000000000,-1)],format='xyb',close=True,dxfattribs={'layer':'CURVES'})
m.add_text('Omitted annotation')
doc.saveas(source)
fingerprint=hashlib.sha256(source.read_bytes()).hexdigest()
project={'projectName':'Native curve test','walls':[{'id':1,'x1':-1,'y1':-3,'x2':5,'y2':-3}],'doors':[],'windows':[],'rooms':[],'elevations':[]}
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=args.executable,headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    context=browser.new_context(viewport={'width':1440,'height':900},device_scale_factor=1,accept_downloads=True)
    page=context.new_page();errors=[];external=[];bad=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    context.on('response',lambda r:bad.append((r.status,r.url)) if r.status>=400 else None)
    def route(r):
        if r.request.url.startswith(base):r.continue_()
        else:external.append(r.request.url);r.abort()
    context.route('**/*',route)
    page.goto(base,wait_until='networkidle')
    page.locator('#fileLoad').set_input_files({'name':'legacy.astudio.json','mimeType':'application/json','buffer':json.dumps(project).encode()})
    expect(page.locator('#propName')).to_have_value('Native curve test')
    before=page.evaluate('structuredClone(archiStudio.state.walls)')
    def ref():return page.evaluate('structuredClone(archiStudio.state.nativeReference)')
    page.locator('#fileImport').set_input_files(str(source))
    expect(page.locator('#dxfMode')).to_have_value('native')
    expect(page.locator('#dxfSummary')).to_contain_text('4 entities')
    expect(page.locator('#dxfSummary')).to_contain_text('Omitted: 1')
    page.locator('#btnImportConfirm').click()
    expect(page.locator('#stats')).to_contain_text('4 CAD reference entities')
    r=ref();assert r['fingerprint']==fingerprint and r['unit']=='mm' and len(r['entities'])==4 and len(r['omissions'])==1
    assert page.evaluate('archiStudio.state.walls')==before
    def cyan():
        return page.locator('#planCanvas').evaluate("""c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let count=0;for(let i=0;i<d.length;i+=4)if(d[i]<120&&d[i+1]>170&&d[i+2]>185)count++;return count;}""")
    page.wait_for_timeout(250)
    assert cyan()>250,'native curve path not rendered'
    page.screenshot(path=str(args.output/'native-reference-visible.png'))
    page.locator('#btnNativeVisibility').click()
    page.wait_for_timeout(150);assert cyan()<20,'hidden curve still drawn'
    page.locator('#btnNativeVisibility').click()
    page.wait_for_timeout(150);assert cyan()>250
    page.locator('#btnNativeRemove').click()
    expect(page.locator('#btnNativeVisibility')).to_be_disabled()
    assert ref() is None
    page.locator('#btnUndo').click()
    expect(page.locator('#stats')).to_contain_text('4 CAD reference entities')
    assert ref()==r
    # Save and reload, then fail closed on a malformed persisted native record.
    with page.expect_download() as downloaded:page.locator('#btnSave').click()
    saved=json.loads(downloaded.value.path().read_text());assert saved['nativeReference']==r and saved['walls']==before
    page.locator('#fileLoad').set_input_files({'name':'saved.astudio.json','mimeType':'application/json','buffer':json.dumps(saved).encode()})
    expect(page.locator('#stats')).to_contain_text('4 CAD reference entities');assert ref()==r
    broken=json.loads(json.dumps(saved));broken['nativeReference']['entities'][0]['b']=[1e99,0]
    page.locator('#fileLoad').set_input_files({'name':'invalid.astudio.json','mimeType':'application/json','buffer':json.dumps(broken).encode()})
    expect(page.locator('#toasts')).to_contain_text('Project not loaded')
    assert ref()==r and page.evaluate('archiStudio.state.walls')==before
    page.locator('[data-ribbon="export"]').click()
    with page.expect_download() as downloaded:page.locator('#btnExportNative').click()
    target=args.output/'native-export.dxf';downloaded.value.save_as(target)
    # Independent readback using ezdxf, not our parser.
    out=ezdxf.readfile(target);assert out.units==4
    ents=list(out.modelspace());assert [e.dxftype() for e in ents]==['LINE','ARC','CIRCLE','LWPOLYLINE']
    assert ents[0].dxf.layer=='REFERENCE' and tuple(ents[0].dxf.start)==(1e9,2e9,0) and tuple(ents[0].dxf.end)==(1e9+4000,2e9,0)
    assert math.isclose(ents[1].dxf.radius,2000) and math.isclose(ents[1].dxf.start_angle,0) and math.isclose(ents[1].dxf.end_angle,180)
    assert math.isclose(ents[2].dxf.radius,500)
    assert ents[3].closed and [v[2] for v in ents[3].get_points('xyb')]==[1,-1]
    audit=out.audit();assert not audit.errors,[str(e) for e in audit.errors]
    # Old project migration removes prior reference and leaves legacy wall workflow available.
    page.locator('[data-ribbon="model"]').click()
    page.locator('#fileLoad').set_input_files({'name':'old.astudio.json','mimeType':'application/json','buffer':json.dumps(project).encode()})
    expect(page.locator('#btnNativeVisibility')).to_be_disabled();assert ref() is None
    page.locator('#fileImport').set_input_files(str(source))
    page.locator('#dxfMode').select_option('append')
    expect(page.locator('#dxfSummary')).to_contain_text('segments')
    page.locator('#btnImportConfirm').click()
    expect(page.locator('#toasts')).to_contain_text('Imported')
    assert len(page.evaluate('archiStudio.state.walls'))>len(before) and ref() is None
    assert not errors,errors
    assert not external,external
    assert not bad,bad
    print('PASS: browser analytic pixels, visibility, undo, native save/load, invalid rejection, legacy migration/import, SHA-256 and independent ezdxf audit; no page errors or external requests.')
    browser.close()
