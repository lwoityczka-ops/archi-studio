#!/usr/bin/env python3
"""Full local sheet workflow. Requires Playwright, Chromium and PyMuPDF; no network."""
import argparse, json, math
from pathlib import Path
import fitz
from playwright.sync_api import sync_playwright, expect
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--port',type=int,default=7100)
parser.add_argument('--executable',required=True)
parser.add_argument('--software-webgl',action='store_true')
parser.add_argument('--output',type=Path,required=True,help='Temporary validation PDF and page images')
args=parser.parse_args();args.output.mkdir(parents=True,exist_ok=True)
root=Path(__file__).resolve().parent.parent
origin=f'http://127.0.0.1:{args.port}/'
flags=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] if args.software_webgl else []
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=args.executable,headless=True,args=flags)
    context=browser.new_context(viewport={'width':1280,'height':900},device_scale_factor=1,accept_downloads=True)
    page=context.new_page();errors=[];external=[];bad=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    context.on('response',lambda r:bad.append((r.status,r.url)) if r.status>=400 else None)
    def route(r):
        if r.request.url.startswith(origin):r.continue_()
        else:external.append(r.request.url);r.abort()
    context.route('**/*',route)
    page.goto(origin,wait_until='networkidle')
    project={'projectName':'Sample Courtyard House','wallHeight':2.7,'wallThickness':.2,'walls':[{'id':1,'x1':0,'y1':0,'x2':12,'y2':0},{'id':2,'x1':12,'y1':0,'x2':12,'y2':8},{'id':3,'x1':12,'y1':8,'x2':0,'y2':8},{'id':4,'x1':0,'y1':8,'x2':0,'y2':0},{'id':5,'x1':6,'y1':0,'x2':6,'y2':8}],'doors':[{'id':6,'wallId':1,'t':.3,'width':1,'height':2.1},{'id':7,'wallId':5,'t':.5,'width':1,'height':2.1}],'windows':[{'id':8,'wallId':3,'t':.75,'width':2,'height':1.2,'sill':.8}],'rooms':[{'id':9,'x':3,'y':4,'name':'Living'},{'id':10,'x':9,'y':4,'name':'Studio'}],'northConfirmed':True,'northDeg':30}
    page.locator('#fileLoad').set_input_files({'name':'sample.astudio.json','mimeType':'application/json','buffer':json.dumps(project).encode()})
    expect(page.locator('#propName')).to_have_value(project['projectName'])
    def save():
        with page.expect_download() as d:page.locator('#btnSave').click()
        return json.loads(d.value.path().read_text())
    before=save()
    page.locator('[data-ribbon="export"]').click()
    page.locator('#btnSheetOpen').click()
    expect(page.locator('#btnSheetPDF')).to_be_disabled()
    page.locator('#btnSheetAddPlan').click()
    expect(page.locator('#sheetPlanCard')).to_contain_text('5 walls')
    page.locator('#sheetFormat').select_option('A4')
    page.locator('#sheetOrientation').select_option('portrait')
    page.locator('#sheetPlanScale').select_option('50')
    expect(page.locator('#sheetPageCount')).to_contain_text('does not fit')
    expect(page.locator('#btnSheetPDF')).to_be_disabled()
    page.locator('#sheetFormat').select_option('A3')
    page.locator('#sheetOrientation').select_option('landscape')
    page.locator('#sheetPlanScale').select_option('100')
    expect(page.locator('#sheetPageCount')).to_contain_text('1 sheet')
    page.locator('#btnSheetClose').click()
    page.locator('#fileIFCGeometry').set_input_files(str(root/'examples/openbim-intelligence.ifc'))
    expect(page.locator('#ifcVisibleCount')).to_have_text('5 of 5 elements visible',timeout=60000)
    page.locator('#btnIFCAddSheetView').click()
    expect(page.locator('#ifcPresentationStatus')).to_contain_text('View added to presentation sheets (1/8)',timeout=30000)
    page.locator('#ifcPresentationPanel summary').click()
    page.locator('#ifcViewPreset').select_option('front')
    page.locator('#ifcSectionAxis').select_option('y')
    page.locator('#ifcSectionPosition').fill('55')
    page.locator('#btnIFCAddSheetView').click()
    expect(page.locator('#ifcPresentationStatus')).to_contain_text('(2/8)',timeout=30000)
    page.locator('#ifcSectionAxis').select_option('off')
    page.locator('#ifcExplode').fill('80')
    page.locator('#ifcViewPreset').select_option('axon')
    page.locator('#ifcPresentationPanel summary').click()
    page.locator('#ifcStudioPanel summary').click()
    page.locator('#ifcLighting').select_option('day')
    ground=page.locator('#ifcElementSelect option').filter(has_text='Ground wall').get_attribute('value')
    page.locator('#ifcElementSelect').select_option(ground)
    page.locator('#ifcFinish').select_option('timber')
    page.locator('#btnIFCAddSheetView').click()
    expect(page.locator('#ifcPresentationStatus')).to_contain_text('(3/8)',timeout=30000)
    page.locator('#ifcSchedulePanel summary').click()
    expect(page.locator('#ifcScheduleStatus')).to_have_text('3/5 visible elements with occurrence quantities')
    page.locator('#btnIFCAddSheetSchedule').click()
    expect(page.locator('#ifcPresentationStatus')).to_contain_text('Published schedule added')
    page.locator('#btnIFCCloseGeometry').click()
    page.locator('#tab3d').click()
    expect(page.locator('#view3d canvas')).to_be_visible()
    page.locator('#presetSel').select_option('studio')
    page.locator('#cleanRender').check()
    page.locator('[data-ribbon="export"]').click()
    page.locator('#btnSheetCapture3D').click()
    page.locator('#btnSheetOpen').click()
    expect(page.locator('#sheetViews .sheet-item')).to_have_count(4,timeout=30000)
    expect(page.locator('#sheetScheduleCard')).to_contain_text('3/5')
    page.locator('#sheetViews .sheet-item').nth(2).get_by_role('button',name='Move up').click()
    page.locator('#sheetViews .sheet-item').nth(1).get_by_role('button',name='Move up').click()
    page.locator('#sheetViews .sheet-item').nth(0).locator('input').fill('Exploded view - timber study')
    page.locator('#sheetSubtitle').fill('Client review')
    page.locator('#sheetDrawing').fill('COURT')
    page.locator('#sheetRevision').fill('P02')
    page.locator('#sheetAuthor').fill('Design Team')
    page.locator('#sheetDate').fill('2026-12-31')
    page.locator('#sheetRevisionLog').fill('P01 | 2026-12-30 | Initial concept\nP02 | 2026-12-31 | Presentation views and schedule')
    expect(page.locator('#btnSheetPDF')).to_be_enabled()
    page.screenshot(path=str(args.output/'designer.png'))
    with page.expect_download(timeout=60000) as pdf:page.locator('#btnSheetPDF').click()
    first=args.output/'presentation-a3.pdf';pdf.value.save_as(str(first))
    expect(page.locator('#sheetMessage')).to_contain_text('PDF downloaded')
    page.locator('#sheetTemplate').select_option('portfolio')
    page.locator('#sheetFormat').select_option('A4')
    page.locator('#sheetOrientation').select_option('portrait')
    page.locator('#sheetPlanScale').select_option('fit')
    with page.expect_download(timeout=60000) as pdf:page.locator('#btnSheetPDF').click()
    second=args.output/'presentation-a4.pdf';pdf.value.save_as(str(second))
    page.locator('#btnSheetClose').click()
    assert before==save(),'Sheet workflow modified saved editable project'
    page.set_viewport_size({'width':390,'height':844})
    page.locator('[data-ribbon="export"]').click()
    page.locator('#btnSheetOpen').click()
    assert page.locator('#sheetDialog').evaluate('(e)=>e.scrollWidth<=e.clientWidth+2'),'Mobile horizontal overflow'
    page.locator('#btnSheetClear').click()
    expect(page.locator('#btnSheetPDF')).to_be_disabled()
    assert not errors,errors
    assert not external,external
    assert not bad,bad
    browser.close()

evidence={}
for path,expected in [(first,(420,297)),(second,(210,297))]:
    doc=fitz.open(path)
    page_size=[round(doc[0].rect.width*25.4/72,3),round(doc[0].rect.height*25.4/72,3)]
    assert all(abs(a-b)<.02 for a,b in zip(page_size,expected)),page_size
    texts=[pg.get_text() for pg in doc]
    alltext='\n'.join(texts)
    for expected_text in ['Sample Courtyard House','COURT-01 / P02','Concept floor plan','Living','Studio','Exploded view - timber study','openbim-intelligence.ifc','3/5 visible elements','Revision register','P02','Design Team']:
        assert expected_text.lower() in alltext.lower(),(expected_text,path.name,alltext[:2000])
    assert 'NTS' in alltext
    image_infos=[info for pg in doc for info in pg.get_image_info()]
    assert len(image_infos)==4,(path,len(image_infos))
    assert len(doc)>=4
    for pg in doc:
        assert abs(pg.rect.width*25.4/72-expected[0])<.02
        assert abs(pg.rect.height*25.4/72-expected[1])<.02
        # Text and image bounding boxes must stay inside physical page boundaries.
        for block in pg.get_text('blocks'):
            b=fitz.Rect(block[:4]);assert b.x0>=-1 and b.y0>=-1 and b.x1<=pg.rect.x1+1 and b.y1<=pg.rect.y1+1,(path,pg.number,b)
        for info in pg.get_image_info():
            b=fitz.Rect(info['bbox']);assert pg.rect.contains(b),(path,pg.number,b)
    if path==first:
        assert '1:100 at 100% print' in texts[0]
        # Door gap marker exactly 1 m => 10 mm; window markers 2 m => 20 mm.
        lengths=[]
        for drawing in doc[0].get_drawings():
            if drawing['type']!='s':continue
            for item in drawing['items']:
                if item[0]=='l':
                    lengths.append(abs(item[1]-item[2])*25.4/72)
        assert any(abs(v-10)<.02 for v in lengths),lengths
        assert sum(abs(v-20)<.02 for v in lengths)>=2,lengths
        filled=[dr['rect'].width*25.4/72 for dr in doc[0].get_drawings() if dr['type']=='f']
        assert any(abs(v-31)<.02 for v in filled),filled
        evidence['measured_door_gap_mm']=round(min(lengths,key=lambda v:abs(v-10)),5)
        evidence['measured_window_gap_mm']=round(min(lengths,key=lambda v:abs(v-20)),5)
        evidence['measured_wall_segment_mm']=round(min(filled,key=lambda v:abs(v-31)),5)
    else:assert 'Fit - NTS' in texts[0]
    for i,pg in enumerate(doc):
        pix=pg.get_pixmap(matrix=fitz.Matrix(1080/pg.rect.width,1080/pg.rect.width),alpha=False)
        pix.save(str(args.output/f'{path.stem}-page-{i+1}.png'))
    evidence[path.stem]={'paper_mm':page_size,'pages':len(doc),'embedded_image_placements':len(image_infos),'pdf_bytes':path.stat().st_size}
    doc.close()
evidence.update({'source_project_unchanged':True,'mobile_checked':True,'no_page_errors':True,'no_external_requests':True,'fit_rejection_passed':True,'source_schedule_coverage':'3/5'})
(args.output/'evidence.json').write_text(json.dumps(evidence,indent=2)+'\n')
print('PASS: local sheet composer, real IFC/3D snapshots, vector metric plan and independent PDF inspection',json.dumps(evidence))
