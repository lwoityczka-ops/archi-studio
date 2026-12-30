#!/usr/bin/env python3
"""Optional local browser smoke; requires Playwright and a Chromium installation.
Start npm run dev before executing. No client files or network services used.
"""
import argparse
import csv
import json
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
        page.locator('#btnIFCCloseGeometry').click()
        print('PASS: Revit IFC2X3, two storeys, visibility and fit.')
    page.locator('#fileIFCGeometry').set_input_files({'name':'bad.ifc','mimeType':'application/octet-stream','buffer':b'NOT A STEP'})
    expect(page.locator('#ifcGeometryStatus')).to_contain_text('Not an IFC STEP file',timeout=15000)
    page.locator('#btnIFCCloseGeometry').click()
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
