import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SECTORS, PRECEDENTS, COMMON_ITEMS, sectorItems } from '../js/precedent-catalog.js';
import { normalizeBrief, choosePrecedent, briefRows, updateDecision, addCustomItem, briefSummary, buildBriefCSV, buildBriefExport, buildBriefText, validateCandidatePack, mergeCandidatePack, candidatePack, filterPrecedents } from '../js/precedent-intelligence.js';

test('catalogue has broad distinct sectors, authentic award metadata and substantial questions',()=>{
  assert.ok(SECTORS.length>=12);
  assert.ok(PRECEDENTS.length>=15);
  assert.ok(COMMON_ITEMS.length>=20);
  const ids=new Set();
  for(const s of SECTORS){
    assert.ok(sectorItems(s.id).length>=8);
    assert.ok(PRECEDENTS.some(p=>p.sector===s.id),s.id);
    const rows=briefRows(normalizeBrief(),s.id);assert.equal(new Set(rows.map(r=>r.id)).size,rows.length,s.id);
  }
  for(const p of PRECEDENTS){
    assert.ok(!ids.has(p.id));ids.add(p.id);
    assert.ok(p.award && p.sources.some(s=>s.kind==='award') && p.observation && p.lessons.length>=2);
  }
  assert.ok(PRECEDENTS.filter(p=>p.sector==='healthcare').length>=3);
  assert.equal(validateCandidatePack(candidatePack(PRECEDENTS),[]).length,PRECEDENTS.length);
});
test('fresh and malformed state fail safely; every item initially unreviewed and has no quantity',()=>{
  const b=normalizeBrief({sector:'bad',workspaces:{healthcare:{decisions:{x:{status:'confirmed'}}}}});
  assert.equal(b.sector,'healthcare');
  const rows=briefRows(b,'healthcare');
  assert.ok(rows.length>=30);
  assert.ok(rows.every(r=>r.decision.status==='open'&&r.decision.quantity===null));
  assert.equal(briefSummary(rows).unresolved,rows.length);
});
test('selected precedent lessons maintain source identity and unrelated sector state',()=>{
  const p=PRECEDENTS.find(p=>p.sector==='healthcare');
  const initial=normalizeBrief();
  const b=choosePrecedent(initial,'healthcare',p,true);
  assert.equal(briefRows(initial,'healthcare').length+ p.lessons.length,briefRows(b,'healthcare').length);
  assert.equal(briefRows(b,'education').length,briefRows(initial,'education').length);
  const copy=normalizeBrief(JSON.parse(JSON.stringify(b)));
  assert.deepEqual(copy,b);
  const lesson=briefRows(copy,'healthcare').find(r=>r.precedentId===p.id);
  assert.equal(lesson.sources[0].url,p.sources[0].url);
  assert.throws(()=>choosePrecedent(b,'education',p,true));
});
test('confirmation/exclusion require justification, quantities require basis and remain provisional',()=>{
  let b=normalizeBrief();const id=briefRows(b,'healthcare').find(r=>r.unit!=='—').id;
  assert.throws(()=>updateDecision(b,'healthcare',id,{status:'confirmed',note:''}));
  assert.throws(()=>updateDecision(b,'healthcare',id,{status:'not-needed',note:''}));
  assert.throws(()=>updateDecision(b,'healthcare',id,{quantity:4,basis:''}));
  assert.throws(()=>updateDecision(b,'healthcare',id,{quantity:-1,basis:'estimate'}));
  b=updateDecision(b,'healthcare',id,{status:'confirmed',note:'Client target agreed',quantity:0,basis:'client target'});
  const r=briefRows(b,'healthcare').find(r=>r.id===id);
  assert.equal(r.decision.quantity,0);assert.equal(r.decision.status,'confirmed');
  assert.equal(briefSummary(briefRows(b,'healthcare')).confirmed,1);
  assert.equal(briefSummary(briefRows(b,'healthcare')).unresolved,briefRows(b,'healthcare').length-1);
});
test('custom questions and safe exports include all open and excluded rows, no project geometry',()=>{
  let b=addCustomItem(normalizeBrief(),'healthcare',{title:'=1+1',question:'Who approves?',unit:'nr',owner:'Client'});
  let row=briefRows(b,'healthcare').find(r=>r.origin==='custom');
  b=updateDecision(b,'healthcare',row.id,{status:'not-needed',note:'  =1+1'});
  const csv=buildBriefCSV(b,'healthcare');
  assert.match(csv,/'=1\+1/);
  assert.match(csv,/not-needed/);assert.match(csv,/open/);
  const data=buildBriefExport(b,'healthcare');
  assert.equal(data.items.length,briefRows(b,'healthcare').length);
  assert.ok(!('site' in data)&&!('walls' in data)&&!('projectName' in data));
  const report=buildBriefText(b,'healthcare');assert.match(report,/86|BRIEFING|CLIENT BRIEF/i);assert.match(report,/Excluded — reason recorded/);assert.match(report,/Not entered/);
});
test('review packs are additive, strictly bounded, no unsafe URLs, no claims or collisions',()=>{
  const p=structuredClone(PRECEDENTS[0]);p.id='candidate-new';p.title='New case';
  const pack=candidatePack([p]);
  assert.deepEqual(mergeCandidatePack(PRECEDENTS,pack).at(-1),p);
  assert.throws(()=>validateCandidatePack(candidatePack([PRECEDENTS[0]]),PRECEDENTS),/duplicate/i);
  for(const url of ['javascript:alert(1)','https://www.aia.org.evil.test/x','https://user@www.aia.org/x','http://www.aia.org/x']){
    const bad=structuredClone(pack);bad.records[0].sources[0].url=url;assert.throws(()=>validateCandidatePack(bad,PRECEDENTS));
  }
  const malformed=structuredClone(pack);malformed.records[0].lessons=[];assert.throws(()=>validateCandidatePack(malformed,PRECEDENTS));
  assert.throws(()=>validateCandidatePack({...pack,records:Array(41).fill(p)},PRECEDENTS));
  assert.throws(()=>validateCandidatePack({...pack,version:2},PRECEDENTS));
  assert.equal(filterPrecedents(PRECEDENTS,'healthcare','uganda').length,1);
});

test('all selected snapshots survive round-trip, removing one drops only its own decisions',()=>{
  let b=normalizeBrief();
  for(const p of PRECEDENTS.filter(p=>p.sector==='healthcare'))b=choosePrecedent(b,'healthcare',p,true);
  assert.equal(briefRows(b,'healthcare').length,86);
  const p=b.workspaces.healthcare.selected[0],id='case:'+p.id+':'+p.lessons[0].id;
  b=updateDecision(b,'healthcare',id,{status:'confirmed',note:'Example recorded'});
  b=updateDecision(b,'healthcare','sector:healthcare:beds',{status:'required',quantity:100,basis:'Client target only'});
  const restored=normalizeBrief(JSON.parse(JSON.stringify(b)));
  assert.deepEqual(restored,b);
  const removed=choosePrecedent(restored,'healthcare',p,false);
  assert.ok(!briefRows(removed,'healthcare').find(r=>r.id===id));
  assert.equal(briefRows(removed,'healthcare').find(r=>r.id==='sector:healthcare:beds').decision.quantity,100);
  assert.equal(briefRows(restored,'healthcare').length,86);
  assert.equal(briefRows(normalizeBrief(undefined),'healthcare').length,77);
});
test('malformed saved decisions cannot silently establish an agreed or measured item',()=>{
  const b={version:1,sector:'healthcare',workspaces:{healthcare:{selected:[{id:'bogus'}],custom:[],decisions:{
    'sector:healthcare:beds':{status:'confirmed',note:'',quantity:1,basis:''},
    'sector:healthcare:infection':{status:'not-needed',note:'',quantity:42,basis:'unknown'},
    '__proto__':{polluted:true}
  }}}};
  const rows=briefRows(normalizeBrief(b),'healthcare');
  assert.ok(rows.every(r=>r.decision.status==='open'&&r.decision.quantity===null));
  assert.equal({}.polluted,undefined);
});

test('UI integration references actual local dialog and save/load boundary; no executable markup path',async()=>{
  const {readFileSync}=await import('node:fs');
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const app=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
  const ui=readFileSync(new URL('../js/precedent-ui.js',import.meta.url),'utf8');
  for(const [,id] of ui.matchAll(/\$\('([^']+)'\)/g))assert.ok(html.includes('id="'+id+'"'),id);
  assert.match(app,/state\.clientBrief=normalizeBrief\(d\.clientBrief\)/);
  assert.match(app,/initPrecedentStudio\(\{getBrief:\(\)=>state\.clientBrief/);
  assert.match(app,/if \(document\.getElementById\('precedentDlg'\)\.open\) return/);
  assert.match(html,/<dialog id="precedentDlg"/);
  assert.doesNotMatch(ui,/\.innerHTML\s*=|insertAdjacentHTML|\bfetch\(|\beval\(/);
  assert.match(ui,/localStorage\.setItem\(KEY,JSON\.stringify\(next\)\)/);
  assert.match(ui,/precedentAcknowledge'\)\.checked/);
});
