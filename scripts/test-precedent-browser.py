#!/usr/bin/env python3
"""Real Chromium acceptance of the client brief view; public synthetic fixture only."""
import argparse,csv,io,json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--port',type=int,default=7100)
parser.add_argument('--executable',required=True)
parser.add_argument('--output',type=Path,required=True)
args=parser.parse_args();args.output.mkdir(parents=True,exist_ok=True)
origin=f'http://127.0.0.1:{args.port}/'
sample={'projectName':'Synthetic hospital','walls':[{'id':1,'x1':0,'y1':0,'x2':5,'y2':0}],'doors':[],'windows':[],'rooms':[],'elevations':[]}
record={'id':'synthetic-award-test','sector':'healthcare','title':'Synthetic UI fixture — not an actual award','place':'Test place','architect':'','award':'Synthetic fixture','year':2026,'observation':'Test fixture only, no factual assertion.','sources':[{'kind':'award','label':'AIA example domain (fixture)','url':'https://www.aia.org/example'}],'lessons':[{'id':'lesson-one','title':'First synthetic item','question':'What should be reviewed?','scope':'Room count','unit':'nr','owner':'Client'},{'id':'lesson-two','title':'Second synthetic item','question':'What else?','scope':'Support space','unit':'m²','owner':'Architect'}],'reviewed':'2026-12-31'}
pack={'format':'archistudio-precedent-candidates','version':1,'records':[record]}
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=args.executable,headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    context=browser.new_context(viewport={'width':1440,'height':900},accept_downloads=True)
    page=context.new_page();external=[];errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    def route(r):
        if r.request.url.startswith(origin):r.continue_()
        else:external.append(r.request.url);r.abort()
    context.route('**/*',route)
    page.goto(origin,wait_until='networkidle')
    page.locator('#fileLoad').set_input_files({'name':'synthetic.astudio.json','mimeType':'application/json','buffer':json.dumps(sample).encode()})
    expect(page.locator('#propName')).to_have_value('Synthetic hospital')
    walls=page.evaluate('JSON.stringify(archiStudio.state.walls)')
    page.locator('[data-ribbon="research"]').click()
    page.locator('#btnPrecedentOpen').click()
    expect(page.locator('#precedentDlg')).to_be_visible()
    expect(page.locator('#precedentMetrics')).to_contain_text('77')
    expect(page.locator('#precedentCaseList article')).to_have_count(4)
    page.locator('#precedentSearch').fill('Uganda')
    expect(page.locator('#precedentCaseList article')).to_have_count(1)
    page.get_by_role('button',name='Add lessons to this brief').click()
    expect(page.locator('#precedentMetrics')).to_contain_text('79')
    page.screenshot(path=str(args.output/'precedents.png'))
    page.locator('#btnPrecedentBrief').click()
    page.locator('#precedentBriefFilter').select_option('critical')
    row=page.locator('[data-item-id="sector:healthcare:beds"]')
    row.locator('summary').click()
    row.locator('select').select_option('confirmed')
    row.get_by_role('button',name='Record decision').click()
    expect(row.locator('.precedent-row-status')).to_contain_text('Record the client decision')
    row.locator('textarea').nth(0).fill('Client target pending specialist design')
    row.locator('input[type=number]').fill('100')
    row.get_by_role('button',name='Record decision').click()
    expect(row.locator('.precedent-row-status')).to_contain_text('Quantity requires')
    row.locator('textarea').nth(1).fill('Synthetic client target; not measured')
    row.get_by_role('button',name='Record decision').click()
    expect(page.locator('#precedentStatus')).to_contain_text('Decision recorded')
    page.locator('#precedentBriefFilter').select_option('recorded')
    expect(page.locator('[data-item-id="sector:healthcare:beds"]')).to_contain_text('Client decision recorded')
    with page.expect_download() as dl: page.locator('#btnPrecedentCSV').click()
    rr=list(csv.DictReader(io.StringIO(dl.value.path().read_text())))
    beds=next(r for r in rr if r['Item ID']=='sector:healthcare:beds')
    assert beds['Provisional quantity']=='100' and beds['Quantity basis']=='Synthetic client target; not measured'
    assert len(rr)==79
    with page.expect_download() as dl: page.locator('#btnPrecedentJSON').click()
    payload=json.loads(dl.value.path().read_text());assert len(payload['items'])==79 and len(payload['selectedPrecedents'])==1 and 'walls' not in payload
    page.locator('#precedentSector').select_option('education')
    expect(page.locator('#precedentMetrics')).to_contain_text('48')
    page.locator('#precedentSector').select_option('healthcare')
    page.locator('#btnPrecedentUpdates').click()
    bad={**pack,'version':2}
    page.locator('#precedentFile').set_input_files({'name':'invalid.json','mimeType':'application/json','buffer':json.dumps(bad).encode()})
    expect(page.locator('#precedentStatus')).to_contain_text('Candidate not loaded')
    page.locator('#precedentFile').set_input_files({'name':'candidate.json','mimeType':'application/json','buffer':json.dumps(pack).encode()})
    expect(page.locator('#precedentCandidateList article')).to_have_count(1)
    page.locator('#btnPrecedentApprove').click()
    expect(page.locator('#precedentStatus')).to_contain_text('acknowledge')
    page.locator('#precedentAcknowledge').check();page.locator('#btnPrecedentApprove').click()
    expect(page.locator('#precedentStatus')).to_contain_text('1 reviewed projects added')
    page.locator('#btnPrecedentCases').click()
    page.locator('#precedentSearch').fill('Synthetic UI fixture')
    expect(page.locator('#precedentCaseList article')).to_have_count(1)
    page.locator('#btnPrecedentClose').click()
    assert page.evaluate('JSON.stringify(archiStudio.state.walls)')==walls
    with page.expect_download() as dl: page.locator('#btnSave').click()
    saved=dl.value.path().read_bytes()
    page.locator('#fileLoad').set_input_files({'name':'old.astudio.json','mimeType':'application/json','buffer':json.dumps(sample).encode()})
    page.wait_for_function("Object.keys(archiStudio.state.clientBrief.workspaces).length===0")
    page.locator('#fileLoad').set_input_files({'name':'saved.astudio.json','mimeType':'application/json','buffer':saved})
    page.wait_for_function("archiStudio.state.clientBrief.workspaces.healthcare?.selected.length===1")
    page.locator('#btnPrecedentOpen').click()
    expect(page.locator('#precedentCatalogInfo')).to_contain_text('1 reviewed local additions')
    page.locator('#btnPrecedentBrief').click()
    page.locator('#precedentBriefFilter').select_option('recorded')
    expect(page.locator('[data-item-id="sector:healthcare:beds"]')).to_contain_text('Client decision recorded')
    page.set_viewport_size({'width':390,'height':844})
    page.screenshot(path=str(args.output/'brief-mobile.png'))
    assert page.locator('#precedentDlg').evaluate('el=>el.scrollWidth<=el.clientWidth+2')
    assert not external,external
    assert not errors,errors
    browser.close()
print('Precedent browser acceptance passed')
