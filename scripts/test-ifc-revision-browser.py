#!/usr/bin/env python3
"""Local browser acceptance for source identity persistence, IFC comparison and evidence exports."""
import argparse
import csv
import io
import hashlib
import json
import re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--port',type=int,default=7100)
parser.add_argument('--executable',required=True)
parser.add_argument('--fixtures',type=Path,required=True)
parser.add_argument('--output',type=Path,required=True)
args=parser.parse_args();args.output.mkdir(parents=True,exist_ok=True)
origin=f'http://127.0.0.1:{args.port}/'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=args.executable,headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    context=browser.new_context(viewport={'width':1280,'height':900},accept_downloads=True)
    page=context.new_page();errors=[];external=[];bad=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    context.on('response',lambda r:bad.append((r.status,r.url)) if r.status>=400 else None)
    def route(r):
        if r.request.url.startswith(origin):r.continue_()
        else:external.append(r.request.url);r.abort()
    context.route('**/*',route)
    page.goto(origin,wait_until='networkidle')
    def load(data):
        page.locator('#fileLoad').set_input_files({'name':'revision.astudio.json','mimeType':'application/json','buffer':json.dumps(data).encode()})
        expect(page.locator('#propName')).to_have_value(data['projectName'])
    def save():
        with page.expect_download() as d:page.locator('#btnSave').click()
        return json.loads(d.value.path().read_text())
    def export():
        page.locator('[data-ribbon="export"]').click()
        with page.expect_download() as d:page.locator('#btnExportIFC').click()
        return d.value.path().read_text()
    def guids(s):return set(re.findall(r"\('([0-3][0-9A-Za-z_$]{21})',\$,",s))
    project={'projectName':'Browser exchange fixture','wallHeight':2.7,'wallThickness':.2,'walls':[{'id':10,'x1':0,'y1':0,'x2':5,'y2':0}],'doors':[],'windows':[],'nextId':2}
    load(project);saved=save();assert re.fullmatch('[a-f0-9]{24}',saved['ifcLineage']);assert saved['nextId']==11
    first=export();assert len(guids(first))>=10
    saved['projectName']='Browser exchange saved revision';load(saved);second=export();assert guids(first)==guids(second)
    before=save()
    page.locator('[data-ribbon="review"]').click();page.locator('#btnIFCRevisionReview').click()
    expect(page.locator('#ifcRevisionDialog')).to_be_visible()
    page.locator('#ifcRevPrior').set_input_files(str(args.fixtures/'prior.ifc'))
    page.locator('#ifcRevCurrent').set_input_files(str(args.fixtures/'current.ifc'))
    page.locator('#ifcRevPriorInfo').fill('Synthetic baseline / IFC4')
    page.locator('#ifcRevCurrentInfo').fill('Synthetic changed / IFC4')
    page.locator('#ifcRevShared').check()
    page.locator('#btnIFCRevCompare').click()
    expect(page.locator('#ifcRevStatus')).to_contain_text('Comparison complete',timeout=90000)
    expect(page.locator('#btnIFCRevJSON')).to_be_enabled()
    with page.expect_download() as d:page.locator('#btnIFCRevJSON').click()
    report=json.loads(d.value.path().read_text())
    assert report['matched']==4 and report['counts']['changed indicators']==4 and report['counts']['prior only']==report['counts']['current only']==1
    assert all(report[k]['sha256']==hashlib.sha256((args.fixtures/(k+'.ifc')).read_bytes()).hexdigest() for k in ['prior','current'])
    assert report['settings']['priorProvenance']=='Synthetic baseline / IFC4'
    with page.expect_download() as d:page.locator('#btnIFCRevCSV').click()
    rows=list(csv.DictReader(io.StringIO(d.value.path().read_text())));assert len(rows)==6
    page.locator('#ifcRevFilter').select_option('changed indicators');expect(page.locator('#ifcRevRows tr')).to_have_count(4);page.locator('#ifcRevRows button').first.click()
    expect(page.locator('#ifcRevDetailText')).to_contain_text('guid')
    page.locator('#ifcRevDetail').evaluate('(e)=>e.open=false')
    page.locator('#ifcRevFilter').select_option('all')
    page.screenshot(path=str(args.output/'revision-review.png'))
    page.set_viewport_size({'width':390,'height':844})
    assert page.locator('#ifcRevisionDialog').evaluate('(e)=>e.scrollWidth<=e.clientWidth+2')
    page.screenshot(path=str(args.output/'revision-mobile.png'))
    page.set_viewport_size({'width':1280,'height':900})
    page.locator('#ifcRevTolerance').fill('20');expect(page.locator('#btnIFCRevJSON')).to_be_disabled()
    page.locator('#btnIFCRevCompare').click();page.locator('#btnIFCRevCancel').click();expect(page.locator('#ifcRevStatus')).to_contain_text('cancelled');expect(page.locator('#btnIFCRevJSON')).to_be_disabled()
    page.locator('#ifcRevCurrent').set_input_files({'name':'bad.ifc','mimeType':'application/octet-stream','buffer':b'not IFC'})
    page.locator('#btnIFCRevCompare').click();expect(page.locator('#ifcRevStatus')).to_contain_text('Comparison failed',timeout=90000)
    expect(page.locator('#btnIFCRevJSON')).to_be_disabled()
    page.locator('#btnIFCRevisionClose').click();expect(page.locator('#ifcRevisionDialog')).not_to_be_visible();assert save()==before
    # An explicit independent copy creates a new lineage, never overwrites the old file.
    page.locator('[data-ribbon="export"]').click();page.once('dialog',lambda d:d.accept());page.locator('#btnNewIFCLineage').click()
    fork=save();assert fork['ifcLineage']!=saved['ifcLineage'];assert guids(export()).isdisjoint(guids(second))
    assert not errors,errors;assert not external,external;assert not bad,bad
    evidence={'chromium':browser.version,'browser_matched':report['matched'],'counts':report['counts'],'hashes_verified_bytes':True,'saved_lineage_stable':True,'fork_disjoint':True,'geometry_and_project_unchanged_by_review':True,'mobile_checked':True,'cancel_and_stale_export_checked':True,'malformed_rejected':True,'no_external_requests':True,'no_page_errors':True,'no_failed_http_responses':True}
    (args.output/'browser.json').write_text(json.dumps(evidence,indent=2)+'\n')
    print('PASS:',json.dumps(evidence));browser.close()
