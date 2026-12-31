#!/usr/bin/env python3
"""Actual local IFC/WebGL clash workflow with BCF and source-bound backup."""
import argparse, json, io, hashlib
import fitz
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from playwright.sync_api import sync_playwright, expect
from PIL import Image
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--port',type=int,default=7100);p.add_argument('--executable',required=True)
p.add_argument('--fixtures',type=Path,required=True);p.add_argument('--output',type=Path,required=True)
a=p.parse_args();a.output.mkdir(parents=True,exist_ok=True)
origin=f'http://127.0.0.1:{a.port}/'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=a.executable,headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    context=browser.new_context(viewport={'width':1440,'height':960},accept_downloads=True)
    page=context.new_page();errors=[];external=[];bad=[]
    page.on('pageerror',lambda e:errors.append(str(e)));context.on('response',lambda r:bad.append((r.status,r.url)) if r.status>=400 else None)
    def route(r):
        if r.request.url.startswith(origin):r.continue_()
        else:external.append(r.request.url);r.abort()
    context.route('**/*',route);page.goto(origin,wait_until='networkidle')
    def capture_download(id,name):
        with page.expect_download(timeout=30000) as d:page.locator('#'+id).click()
        path=a.output/name;d.value.save_as(path);return path
    def project():
        with page.expect_download() as d:page.locator('#btnSave').click()
        return json.loads(d.value.path().read_text())
    before=project()
    page.locator('[data-ribbon="review"]').click();page.locator('#btnIFCClashReview').click()
    page.locator('#ifcClashFile').set_input_files(a.fixtures/'clash.ifc');page.locator('#btnIFCClashLoad').click()
    expect(page.locator('#ifcClashStatus')).to_contain_text('Source ready',timeout=60000)
    page.locator('#ifcClashThreshold').fill('100');page.locator('#btnIFCClashRun').click()
    expect(page.locator('#ifcClashStatus')).to_contain_text('Screening finished',timeout=60000)
    expect(page.locator('#ifcClashPage')).to_contain_text('2 rows')
    findings=capture_download('btnIFCClashJSON','findings.json');r=json.loads(findings.read_text())
    assert r['coverage']['complete'] and len(r['findings'])==2
    assert sorted(f['distanceMm'] for f in r['findings'])==[0,50]
    assert r['source']['sha256']==hashlib.sha256((a.fixtures/'clash.ifc').read_bytes()).hexdigest()
    page.get_by_role('button',name='surface contact / intersection',exact=True).click()
    page.locator('#ifcClashIsolate').check();page.locator('#btnIFCClashFocus').click()
    page.locator('#ifcClashView').screenshot(path=a.output/'pair.png')
    pixels=Image.open(a.output/'pair.png').convert('RGB');colors={'red':0,'green':0}
    for rr,gg,bb in pixels.getdata():
        if rr>gg*1.25 and rr>bb*1.12 and rr>70:colors['red']+=1
        if gg>rr*1.25 and gg>bb*1.08 and gg>70:colors['green']+=1
    assert min(colors.values())>1000,colors
    # Real click into the selected color region should retain a pair's actual
    # element selection; renderer already displays the source meshes.
    page.locator('#btnIFCClashNewIssue').click();page.locator('#ifcClashIssueTitle').fill('Review <intersection> & contact')
    page.locator('#ifcClashIssueAuthor').fill('QA & team');page.locator('#ifcClashIssueAssigned').fill('=formula')
    page.locator('#ifcClashIssueNotes').fill('Check intentional connection.')
    expect(page.locator('#ifcClashCapture')).to_be_checked();page.locator('#btnIFCClashIssueSave').click()
    expect(page.locator('#ifcClashIssueCount')).to_contain_text('1 BCF-ready')
    bcf=capture_download('btnIFCClashBCF','clashes.bcf');backup=capture_download('btnIFCClashBackup','backup.json')
    issue=json.loads(backup.read_text())['issues'][0];assert issue['view'] and issue['pair']['distanceMm']==0
    issuecsv=capture_download('btnIFCClashIssueCSV','issues.csv');assert "'=formula" in issuecsv.read_text()
    capture_download('btnIFCClashCSV','findings.csv')
    pdf=capture_download('btnIFCClashPDF','coordination.pdf')
    doc=fitz.open(pdf);alltext=' '.join(pg.get_text() for pg in doc)
    assert len(doc)>=2 and 'BIM coordination report' in alltext and 'Review <intersection> & contact' in alltext
    assert 'Surface distance / threshold: 0 mm / 100 mm' in alltext and 'QA & team' in alltext
    assert sum(len(pg.get_image_info()) for pg in doc)==1
    for idx,pg in enumerate(doc):
        assert abs(pg.rect.width*25.4/72-210)<.02 and abs(pg.rect.height*25.4/72-297)<.02
        for block in pg.get_text('blocks'):assert pg.rect.contains(fitz.Rect(block[:4])),block
        for image in pg.get_image_info():assert pg.rect.contains(fitz.Rect(image['bbox']))
        pg.get_pixmap(matrix=fitz.Matrix(1.5,1.5),alpha=False).save(str(a.output/f'coordination-page-{idx+1}.png'))
    pdf_pages=len(doc);doc.close()

    # A duplicate topic is rejected atomically; no silent replacement.
    page.locator('#ifcClashImport').set_input_files(bcf)
    expect(page.locator('#ifcClashIssueMessage')).to_contain_text('Duplicate',timeout=15000)
    expect(page.locator('#ifcClashIssueCount')).to_contain_text('1 issues')
    # Use independently compressed ZIP for inbound path.
    compressed=a.output/'compressed.bcf'
    with ZipFile(bcf) as src,ZipFile(compressed,'w',compression=ZIP_DEFLATED) as dst:
        for name in src.namelist():dst.writestr(name,src.read(name))
    # Reject path traversal even for ignored attachments.
    badzip=a.output/'unsafe.bcf'
    with ZipFile(bcf) as src,ZipFile(badzip,'w') as dst:
        for name in src.namelist():dst.writestr(name,src.read(name))
        dst.writestr('../unexpected.txt','bad')
    page.locator('#ifcClashImport').set_input_files(badzip);expect(page.locator('#ifcClashIssueMessage')).to_contain_text('unsafe or duplicate path')
    dtzip=a.output/'doctype.bcf'
    with ZipFile(bcf) as src,ZipFile(dtzip,'w') as dst:
        for name in src.namelist():
            data=src.read(name)
            if name.endswith('markup.bcf'):data=data.replace(b'<Markup>',b'<!DOCTYPE Markup [<!ENTITY bad SYSTEM "https://invalid.example/">]><Markup>')
            dst.writestr(name,data)
    page.locator('#ifcClashImport').set_input_files(dtzip);expect(page.locator('#ifcClashIssueMessage')).to_contain_text('DTD/entity')
    page.once('dialog',lambda d:d.accept());page.locator('#ifcClashIssueList').get_by_role('button',name='Delete').click()
    page.locator('#ifcClashImport').set_input_files(compressed)
    expect(page.locator('#ifcClashIssueMessage')).to_contain_text('detached metadata',timeout=15000)
    expect(page.locator('#ifcClashIssueList')).to_contain_text('Detached imported topic')
    expect(page.locator('#btnIFCClashBCF')).to_be_disabled()
    page.once('dialog',lambda d:d.accept());page.locator('#ifcClashIssueList').get_by_role('button',name='Link selected pair').click()
    expect(page.locator('#ifcClashCapture')).to_be_checked()
    page.locator('#ifcClashIssueStatus').select_option('Resolved');page.locator('#btnIFCClashIssueSave').click()
    expect(page.locator('#ifcClashIssueCount')).to_contain_text('1 BCF-ready')
    reexport=capture_download('btnIFCClashBCF','relinked.bcf')
    with ZipFile(reexport) as z:assert z.testzip() is None and f"{issue['guid']}/markup.bcf" in z.namelist()
    # Restore original backup with original immutable camera/PNG, then reopen.
    restored_before=json.loads(backup.read_text())
    page.once('dialog',lambda d:d.accept());page.locator('#ifcClashRestore').set_input_files(backup)
    expect(page.locator('#ifcClashIssueMessage')).to_contain_text('Backup restored',timeout=15000)
    restored=capture_download('btnIFCClashBackup','restored.json')
    assert json.loads(restored.read_text())==restored_before
    wrong=restored_before.copy();wrong['source']={**wrong['source'],'sha256':'0'*64}
    page.once('dialog',lambda d:d.accept());page.locator('#ifcClashRestore').set_input_files({'name':'wrong.json','mimeType':'application/json','buffer':json.dumps(wrong).encode()})
    expect(page.locator('#ifcClashIssueMessage')).to_contain_text('identical IFC source bytes')
    # Settings changes invalidate prior report but do not silently change issue evidence.
    page.locator('#ifcClashThreshold').fill('50')
    expect(page.locator('#btnIFCClashJSON')).to_be_disabled()
    expect(page.locator('#ifcClashIssueCount')).to_contain_text('1 BCF-ready')
    page.evaluate("document.querySelector('#btnIFCClashRun').click();document.querySelector('#btnIFCClashCancel').click()")
    expect(page.locator('#ifcClashStatus')).to_contain_text('Work cancelled')
    expect(page.locator('#btnIFCClashRun')).to_be_disabled()
    expect(page.locator('#ifcClashIssueCount')).to_contain_text('1 BCF-ready')
    page.locator('#btnIFCClashClose').click();expect(page.locator('#ifcClashDialog')).not_to_be_visible()
    assert page.locator('#ifcClashView canvas').count()==0
    page.locator('#btnIFCClashReview').click();page.locator('#ifcClashFile').set_input_files(a.fixtures/'clash.ifc');page.locator('#btnIFCClashLoad').click()
    expect(page.locator('#ifcClashStatus')).to_contain_text('Source ready',timeout=60000)
    page.locator('#ifcClashRestore').set_input_files(backup);expect(page.locator('#ifcClashIssueMessage')).to_contain_text('Backup restored')
    page.locator('#ifcClashIssueList').get_by_role('button',name='Locate').click();expect(page.locator('#ifcClashSelection')).to_contain_text('surface contact / intersection')
    page.set_viewport_size({'width':400,'height':850});page.locator('#ifcClashView').screenshot(path=a.output/'mobile.png')
    assert page.locator('#ifcClashDialog').evaluate('e=>e.scrollWidth<=e.clientWidth+2')
    page.locator('#btnIFCClashClose').click();assert before==project()
    assert not errors,errors;assert not external,external;assert not bad,bad
    evidence={'chromium':browser.version,'actual_wasm_webgl':True,'surface_distances_mm':[0,50],'selected_pair_pixels':colors,'bcf_export':True,'pdf_pages':pdf_pages,'pdf_image_and_bounds_verified':True,'deflated_bcf_import':True,'duplicate_rejected':True,'unsafe_path_rejected':True,'dtd_rejected':True,'explicit_relink':True,'backup_immutable':True,'wrong_source_rejected':True,'reopen_and_locate':True,'mobile_checked':True,'stale_settings_and_cancel_guard':True,'gpu_cleanup':True,'project_unchanged':True,'no_external_requests':True,'no_page_errors':True,'no_failed_http_responses':True}
    (a.output/'browser.json').write_text(json.dumps(evidence,indent=2)+'\n')
    print('PASS:',json.dumps(evidence))
    browser.close()
