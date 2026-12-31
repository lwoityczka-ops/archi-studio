import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SECTORS} from '../js/precedent-catalog.js';
import {blankProgramme,addRoom,updateRoom,removeRoom,ROOM_TEMPLATES} from '../js/room-programme.js';
import {normalizeBrief,updateDecision} from '../js/precedent-intelligence.js';
import * as R from '../js/room-data-sheets.js';
import {promptsForRoom} from '../js/room-data-catalog.js';
import {buildRoomDataPDF} from '../js/room-data-pdf.js';
import {createRequire} from 'node:module';
const {jsPDF}=createRequire(import.meta.url)('../lib/jspdf/jspdf.umd.min.js');
const sec='healthcare',brief=normalizeBrief();
let p=addRoom(blankProgramme(),sec,{name:'Fictional treatment',zone:'Clinical'},brief);
const rid=p.workspaces[sec].rooms[0].id;
p=updateRoom(p,sec,rid,{count:3,countBasis:'Fictional target',mode:'area',area:18,areaBasis:'Fictional assumption'});
const blank=R.blankRoomData();
const data=()=>R.createSheet(blank,p,brief,sec,rid);
const ref=(s,programme=p,b=brief)=>R.sheetReport(s,programme,b,sec,rid);
const decision={status:'recorded',owner:'Fictional project lead',note:'Client decision, not a standard',quantity:2,unit:'nr',quantityScope:'per-instance',quantityBasis:'Fictional count',drawingRef:'A-001'};
test('all sectors, every healthcare template and distinct external prompts, no defaults',()=>{
 for(const s of SECTORS)for(const t of ROOM_TEMPLATES[s.id]){
  const rows=promptsForRoom(s.id,t);assert.ok(rows.length>=18);assert.equal(new Set(rows.map(x=>x.id)).size,rows.length);assert.ok(rows.every(x=>x.quantity===undefined&&x.status===undefined));
  if(s.id===sec)assert.ok(rows.some(x=>x.id==='hospital:'+t.id));
 }
 assert.ok(promptsForRoom('landscape',{scope:'external'}).some(x=>x.id==='external:drainage'));
 assert.ok(!promptsForRoom('landscape',{scope:'external'}).some(x=>x.id==='indoor:ventilation'));
});
test('explicit review, null unknown, required owner/evidence; independent count roll-up',()=>{
 let d=data(),r=ref(d),id=r.items[0].id;assert.ok(r.items.every(x=>x.status==='open'&&x.quantity===null));assert.equal(r.sourceStatus,'current');
 assert.throws(()=>R.recordItem(d,p,brief,sec,rid,id,{...decision,owner:''}),/owner/i);
 assert.throws(()=>R.recordItem(d,p,brief,sec,rid,id,{...decision,quantityBasis:''}),/basis/i);
 d=R.recordItem(d,p,brief,sec,rid,id,decision);r=ref(d);assert.equal(r.items[0].plannedQuantity,6);assert.equal(r.items[0].effectiveStatus,'recorded');
 d=R.recordItem(d,p,brief,sec,rid,id,{...decision,quantity:0});assert.equal(ref(d).items[0].plannedQuantity,0);
 d=R.recordItem(d,p,brief,sec,rid,id,{status:'excluded',owner:'Fictional lead',note:'Not applicable'});assert.equal(ref(d).items[0].quantity,null);
});
test('source drift invalidates previous decisions and quantities; explicit refresh retains earlier evidence and orphan',()=>{
 let d=data(),id=ref(d).items[0].id;d=R.recordItem(d,p,brief,sec,rid,id,decision);
 let changed=updateRoom(p,sec,rid,{count:4});
 let report=ref(d,changed);assert.equal(report.sourceStatus,'changed');assert.equal(report.items[0].effectiveStatus,'review-required');assert.equal(report.items[0].plannedQuantity,null);
 assert.throws(()=>R.recordItem(d,changed,brief,sec,rid,id,decision),/refresh/i);
 d=R.refreshSheet(d,changed,brief,sec,rid);report=ref(d,changed);assert.equal(report.revisions.length,2);assert.equal(report.revisions[0].room.count,3);assert.equal(report.items[0].effectiveStatus,'review-required');
 d=R.recordItem(d,changed,brief,sec,rid,id,decision);assert.equal(ref(d,changed).items[0].plannedQuantity,8);
 const removed=removeRoom(changed,sec,rid);assert.equal(ref(d,removed).sourceStatus,'orphan');assert.throws(()=>R.refreshSheet(d,removed,brief,sec,rid),/missing|removed/i);
});
test('linked source not confirmed cannot imply quantity rollup or recorded effective status',()=>{
 const t=ROOM_TEMPLATES[sec][0];let pr=addRoom(blankProgramme(),sec,{...t,templateId:t.id},brief);const id=pr.workspaces[sec].rooms[0].id;
 pr=updateRoom(pr,sec,id,{count:2,countBasis:'Fictional'});let d=R.createSheet(blank,pr,brief,sec,id),r=R.sheetReport(d,pr,brief,sec,id);
 d=R.recordItem(d,pr,brief,sec,id,r.items[0].id,decision);r=R.sheetReport(d,pr,brief,sec,id);
 assert.equal(r.items[0].effectiveStatus,'review-required');assert.equal(r.items[0].plannedQuantity,null);
 const changed=updateDecision(brief,sec,t.sourceId,{status:'confirmed',note:'Fictional review'});assert.equal(R.sheetReport(d,pr,changed,sec,id).sourceStatus,'changed');
});
test('project roundtrip, safe custom fields, formula-safe CSV, PDF and bounded load',()=>{
 let d=data();d=R.addCustomItem(d,p,brief,sec,rid,{title:'=2+2 <script>&',question:'Discuss explicit scope',discipline:'Equipment',ownerHint:'Client'});
 const id=ref(d).items.at(-1).id;d=R.recordItem(d,p,brief,sec,rid,id,{...decision,quantityScope:'type-total'});
 assert.deepEqual(R.normalizeRoomData(JSON.parse(JSON.stringify(d))),d);assert.deepEqual(R.normalizeRoomData(undefined),blank);
 const r=ref(d);assert.match(R.roomDataCSV(r),/"'=2\+2 <script>&"/);assert.equal(r.items.at(-1).plannedQuantity,2);
 const doc=buildRoomDataPDF(jsPDF,r,'Fictional sample');assert.ok(doc.getNumberOfPages()>=2);assert.equal(Math.round(doc.internal.pageSize.getWidth()),210);assert.match(doc.output(),/^%PDF/);
 const bad=structuredClone(d);bad.workspaces[sec].sheets[0].items[0].decision={status:'recorded',owner:'',note:''};assert.equal(ref(R.normalizeRoomData(bad)).items[0].status,'open');
});
test('BIM evidence link validates exact programme, scope counts, hash and delta arithmetic; remains user-supplied and stale after refresh',async()=>{
 const {createProgrammeRows,buildSpaceReconciliation,recordAssignment}=await import('../js/space-reconciliation.js');
 const prog=createProgrammeRows(p,sec,brief),inv={schema:'IFC4',records:120,scope:'Fictional',spaces:[1,2,3].map(id=>({id,blockers:[],warnings:[],name:'Fictional treatment',longName:'',netArea:{status:'published',value:18,quantity:{method:'Fictional method'}},areaEvidence:[]}))};
 let mapping=new Map();for(const space of inv.spaces)mapping=recordAssignment(mapping,inv,prog,space.id,{kind:'assign',roomId:rid});
 const e=buildSpaceReconciliation(inv,prog,mapping,{scopeConfirmed:true,scopeNote:'Fictional scope reviewed',areaBases:{[rid]:'Fictional comparable area'}},{fileName:'sample.ifc',sha256:'a'.repeat(64)});
 let d=R.linkReconciliationEvidence(data(),p,brief,sec,rid,e);assert.equal(ref(d).bimEvidence.knownNetArea,54);assert.equal(ref(d).bimEvidence.status,'reference-current');assert.match(ref(d).bimEvidence.verification,/not independently verified/);
 assert.deepEqual(R.normalizeRoomData(JSON.parse(JSON.stringify(d))),d);
 const bad=structuredClone(e);bad.rows[0].areaDelta=999;assert.throws(()=>R.linkReconciliationEvidence(data(),p,brief,sec,rid,bad),/invalid reconciliation/i);
 const wrong=structuredClone(e);wrong.rows[0].count=99;assert.throws(()=>R.linkReconciliationEvidence(data(),p,brief,sec,rid,wrong),/differs/i);
 const tamper=structuredClone(d);tamper.workspaces[sec].sheets[0].bimEvidence.countDelta=3;assert.equal(ref(R.normalizeRoomData(tamper)).bimEvidence,null);
 const changed=updateRoom(p,sec,rid,{count:4});assert.throws(()=>R.clearReconciliationEvidence(d,changed,brief,sec,rid),/refresh|changed/i);assert.equal(ref(R.clearReconciliationEvidence(d,p,brief,sec,rid)).bimEvidence,null);d=R.refreshSheet(d,changed,brief,sec,rid);assert.equal(ref(d,changed).bimEvidence.status,'reference-stale');
});
test('scope change retains retired prompts; revision and custom limits fail closed; tampered prompt cannot be preapproved',()=>{
 let pr=addRoom(blankProgramme(),'landscape',{name:'Fictional',zone:'Project',scope:'indoor'},brief),id=pr.workspaces.landscape.rooms[0].id;
 let d=R.createSheet(blank,pr,brief,'landscape',id),r=R.sheetReport(d,pr,brief,'landscape',id);const row=r.items.find(x=>x.id==='indoor:ventilation');d=R.recordItem(d,pr,brief,'landscape',id,row.id,decision);
 pr=updateRoom(pr,'landscape',id,{scope:'external'});d=R.refreshSheet(d,pr,brief,'landscape',id);r=R.sheetReport(d,pr,brief,'landscape',id);
 assert.equal(r.items.find(x=>x.id===row.id).effectiveStatus,'retired');assert.ok(r.items.some(x=>x.id==='external:drainage'));
 for(let i=0;i<R.RDS_LIMITS.custom;i++)d=R.addCustomItem(d,pr,brief,'landscape',id,{title:'Synthetic '+i,question:'Discuss',discipline:'Equipment',ownerHint:'Owner'});
 assert.throws(()=>R.addCustomItem(d,pr,brief,'landscape',id,{title:'Exceeded',question:'Discuss',discipline:'Equipment',ownerHint:'Owner'}),/limit/i);
 let other=data();for(let i=1;i<R.RDS_LIMITS.revisions;i++){const change=updateRoom(p,sec,rid,{count:3+i});other=R.refreshSheet(other,change,brief,sec,rid);}
 assert.throws(()=>R.refreshSheet(other,updateRoom(p,sec,rid,{count:30}),brief,sec,rid),/limit/i);
 let altered=data();altered.workspaces[sec].sheets[0].items[0].title='Injected title';const normalized=R.normalizeRoomData(altered);assert.ok(!ref(normalized).items.some(x=>x.title==='Injected title'));assert.equal(ref(normalized).items.length,ref(data()).items.length);
});
test('UI has persisted local state, project isolation, no model mutation and selected PDF/CSV exports',async()=>{
 const {readFileSync}=await import('node:fs'),read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8'),html=read('index.html'),app=read('js/app.js'),ui=read('js/room-data-ui.js');
 for(const id of ['roomDataDlg','btnRoomDataOpen','roomDataRoom','btnRoomDataCreate','btnRoomDataRefresh','btnRoomDataBIM','btnRoomDataPDF','btnRoomDataCSV'])assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(app,/roomDataSheets: blankRoomData\(\)/);assert.match(app,/state\.roomDataSheets=normalizeRoomData\(d\.roomDataSheets\)/);assert.match(app,/roomDataUI.reset\(\)/);assert.match(app,/getElementById\('roomDataDlg'\)\.open/);
 assert.doesNotMatch(ui,/innerHTML|fetch\(|XMLHttpRequest|localStorage|state\.(walls|rooms|doors|windows)/);
});
