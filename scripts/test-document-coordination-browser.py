#!/usr/bin/env python3
"""Real local browser test; requires preinstalled Playwright and Chromium."""
import argparse,json,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
parser=argparse.ArgumentParser();parser.add_argument('--port',type=int,default=7100);parser.add_argument('--executable',required=True);parser.add_argument('--output',type=Path,required=True);parser.add_argument('--project',type=Path,required=True);a=parser.parse_args();a.output.mkdir(parents=True,exist_ok=True)
origin=f'http://127.0.0.1:{a.port}/'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=a.executable,headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=browser.new_context(viewport={'width':1440,'height':900},accept_downloads=True);page=ctx.new_page();errors=[];external=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  if r.request.url.startswith(origin) or r.request.url.startswith('blob:'+origin[:-1]):r.continue_()
  else:external.append(r.request.url);r.abort()
 ctx.route('**/*',route);page.goto(origin,wait_until='networkidle')
 page.locator('#fileLoad').set_input_files(a.project);expect(page.locator('#propName')).to_have_value(json.loads(a.project.read_text())['projectName'])
 page.locator('[data-ribbon="research"]').click();page.locator('#btnDocumentCoordOpen').click()
 expect(page.locator('#documentLinks')).to_contain_text('superseded');expect(page.locator('#documentCards')).to_contain_text('A-101')
 def download(sel,name):
  with page.expect_download() as dl:page.locator(sel).click()
  f=a.output/name;dl.value.save_as(f);return f
 pdf=download('#documentPDF','documents.pdf');assert pdf.read_bytes().startswith(b'%PDF')
 r=json.loads(download('#documentJSON','documents.json').read_text());assert r['counts']['review-required']==2
 page.locator('#documentReviewLink').select_option('1');page.locator('#documentReviewAction').select_option('review');page.locator('#documentReviewActor').fill('Browser reviewer');page.locator('#documentReviewNote').fill('Fictional P02 re-review');page.locator('#documentReviewLocator').fill('P02 A3 plan, S-1')
 page.locator('#documentReviewFile').set_input_files(a.project.parent/'A-101-P01.pdf');page.locator('#documentReviewApply').click();expect(page.locator('#documentCoordMessage')).to_contain_text('bytes do not match')
 page.locator('#documentReviewFile').set_input_files(a.project.parent/'A-101-P02.pdf');page.locator('#documentReviewApply').click();expect(page.locator('#documentReviewHint')).to_contain_text('current')
 page.screenshot(path=str(a.output/'document-coordination-desktop.png'))
 page.locator('#btnDocumentCoordClose').click();page.locator('#btnQAOpen').click()
 page.locator('#qaFile').set_input_files(pdf);expect(page.locator('#qaMessage')).to_contain_text('Exact bytes match')
 qa=json.loads(download('#btnQAJSON','qa.json').read_text());rec=next(x for x in qa['receipts'] if x['kind']=='documentsPDF');assert rec['state']=='stale' and rec['verified'] and rec['sha256']==hashlib.sha256(pdf.read_bytes()).hexdigest()
 page.locator('#btnQAClose').click();page.locator('#btnArchIssuesOpen').click();expect(page.locator('#archIssueCards')).to_contain_text('Document references (1)')
 page.get_by_role('button',name='Coordinate documents for AI-1',exact=True).click();expect(page.locator('#documentTargetQuery')).to_have_value('issue:1');expect(page.locator('#documentLinkTarget')).to_have_value('issue:1')
 page.set_viewport_size({'width':390,'height':844});assert page.locator('#documentCoordDlg').evaluate('e=>e.scrollWidth<=e.clientWidth+2');page.screenshot(path=str(a.output/'document-coordination-mobile.png'))
 assert not errors and not external,(errors,external);browser.close()
print('Document coordination browser acceptance passed')
