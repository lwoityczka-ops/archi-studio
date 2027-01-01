#!/usr/bin/env python3
"""Local browser acceptance only, with preinstalled real Chromium and Playwright."""
import argparse,json,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('--port',type=int,default=7100);p.add_argument('--executable',required=True);p.add_argument('--project',type=Path,required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args();a.output.mkdir(parents=True,exist_ok=True)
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
 page.locator('[data-ribbon="research"]').click();page.locator('#btnArchIssuesOpen').click()
 expect(page.locator('#archIssueCards')).to_contain_text('review-required')
 expect(page.locator('#archIssueCards')).to_contain_text('Reviewer: Studio coordinator')
 def download(sel,name):
  with page.expect_download() as dl:page.locator(sel).click()
  f=a.output/name;dl.value.save_as(f);return f
 pdf=download('#archIssuePDF','issues.pdf');assert pdf.read_bytes().startswith(b'%PDF')
 r=json.loads(download('#archIssueJSON','issues.json').read_text());assert r['counts']['review-required']==2
 page.locator('#archIssueSource').select_option('project');page.locator('#archIssueTitle').fill('Browser evidence acceptance');page.locator('#archIssueOwner').fill('Browser owner');page.locator('#archIssueCreator').fill('Browser coordinator');page.locator('#archIssueCreate').click()
 expect(page.locator('#archIssueCards')).to_contain_text('Browser evidence acceptance')
 page.locator('#archIssueSelected').select_option('6');page.locator('#archIssueAction').select_option('submit');page.locator('#archIssueActor').fill('Browser owner');page.locator('#archIssueNote').fill('Synthetic browser submission')
 evidence=a.project.parent/'Synthetic-client-note.txt';page.locator('#archIssueFile').set_input_files(evidence);page.locator('#archIssueApply').click();expect(page.locator('#archIssueActionHint')).to_contain_text('submitted')
 page.locator('#archIssueAction').select_option('close');page.locator('#archIssueActor').fill('Browser reviewer');page.locator('#archIssueNote').fill('Synthetic exact bytes reviewed');page.locator('#archIssueFile').set_input_files(evidence);page.locator('#archIssueApply').click();expect(page.locator('#archIssueActionHint')).to_contain_text('closed')
 page.screenshot(path=str(a.output/'issues-desktop.png'))
 page.locator('#btnArchIssuesClose').click();page.locator('#btnQAOpen').click();page.locator('#qaFile').set_input_files(pdf);expect(page.locator('#qaMessage')).to_contain_text('Exact bytes match')
 q=json.loads(download('#btnQAJSON','qa.json').read_text());rec=next(c for c in q['receipts'] if c['kind']=='issuesPDF');assert rec['verified'] and rec['state']=='stale' and rec['sha256']==hashlib.sha256(pdf.read_bytes()).hexdigest()
 page.locator('#btnQAClose').click();page.locator('#btnArchIssuesOpen').click();page.set_viewport_size({'width':390,'height':844});page.screenshot(path=str(a.output/'issues-mobile.png'));assert page.locator('#archIssuesDlg').evaluate('e=>e.scrollWidth<=e.clientWidth+2')
 assert not errors and not external,(errors,external);browser.close()
