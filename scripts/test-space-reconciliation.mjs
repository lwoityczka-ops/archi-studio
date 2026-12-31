import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as W from 'web-ifc';
import {extractIFCSpaceInventory,SPACE_LIMITS} from '../js/ifc-space-inventory.js';
import {createProgrammeRows,suggestRoomType,recordAssignment,buildSpaceReconciliation,spaceSummaryCSV,spaceEvidenceCSV} from '../js/space-reconciliation.js';
import {blankProgramme,addRoom,updateRoom} from '../js/room-programme.js';
import {normalizeBrief} from '../js/precedent-intelligence.js';
const bytes=new Uint8Array(readFileSync(new URL('../examples/openbim-space-reconciliation.ifc',import.meta.url)));
const evidence={fileName:'Synthetic office.ifc',sha256:createHash('sha256').update(bytes).digest('hex')};
const api=new W.IfcAPI();await api.Init(undefined,true);
let inventory;
try{inventory=extractIFCSpaceInventory(api,W,bytes);assert.throws(()=>extractIFCSpaceInventory(api,W,bytes,{...SPACE_LIMITS,spaces:1}),/space budget/i);}finally{api.Dispose();}
const get=id=>inventory.spaces.find(s=>s.id===id);
const sec='workplace',brief=normalizeBrief();
let p=blankProgramme();
for(const [name,count,area,scope] of [['Consultation',2,20,'indoor'],['Meeting',2,12,'indoor'],['Courtyard',1,50,'external']]){
 p=addRoom(p,sec,{name,zone:'Example',scope},brief);p=updateRoom(p,sec,p.workspaces[sec].rooms.at(-1).id,{count,countBasis:'Fictional brief',mode:'area',area,areaBasis:'Fictional comparable net area'});
}
const programme=createProgrammeRows(p,sec,brief),rooms=programme.rooms;
const c=rooms[0].id,m=rooms[1].id;
const reqs={scopeConfirmed:true,scopeNote:'Synthetic complete review of the selected IFC, excluding nonprogramme spaces',areaBases:{[c]:'Confirmed same net basis for fixture',[m]:'Confirmed same net basis for fixture'}};
function classified(){
 let decisions=new Map();
 for(const sp of inventory.spaces){const roomId=sp.id===30||sp.id===31?c:sp.id===32?m:null;
  decisions=recordAssignment(decisions,inventory,programme,sp.id,roomId?{kind:'assign',roomId}:{kind:'exclude',reason:'Synthetic unrelated or ambiguous space'});}
 return decisions;
}
test('real local IFC semantic extraction includes every nonrendered IfcSpace, explicit SI area, unit provenance and source storey',()=>{
 assert.equal(inventory.schema,'IFC4');assert.equal(inventory.spaces.length,14);
 assert.ok(inventory.spaces.every(s=>!s.represented));assert.equal(get(30).storeyName,'Ground');
 assert.equal(get(30).netArea.value,19);assert.equal(get(31).netArea.value,21);assert.equal(get(31).netArea.quantity.raw,210000);assert.equal(get(31).netArea.quantity.unitId,4);
 assert.equal(get(31).netArea.quantity.unitSource,'explicit');
 assert.equal(get(34).netArea.status,'missing');assert.equal(get(35).netArea.status,'ambiguous');assert.equal(get(36).netArea.status,'invalid');
 assert.equal(get(41).netArea.status,'shared');assert.equal(get(42).netArea.status,'shared');
 assert.equal(get(43).netArea.status,'missing');assert.ok(get(43).areaEvidence.some(q=>q.origin==='type'));
 assert.ok(get(37).blockers.includes('Nested parent space'));assert.ok(get(39).blockers.includes('Duplicate GlobalId'));assert.ok(get(40).blockers.includes('Duplicate GlobalId'));
});
test('exact unique name suggestions only, no external assignment, no ambiguous/duplicate assignment, reasoned exclusion',()=>{
 assert.equal(suggestRoomType(get(30),programme),c);assert.equal(suggestRoomType(get(32),programme),m);assert.equal(suggestRoomType(get(33),programme),null);
 assert.throws(()=>recordAssignment(new Map(),inventory,programme,39,{kind:'assign',roomId:c}),/blocked/i);
 assert.throws(()=>recordAssignment(new Map(),inventory,programme,30,{kind:'assign',roomId:rooms[2].id}),/indoor/i);
 assert.throws(()=>recordAssignment(new Map(),inventory,programme,33,{kind:'exclude',reason:''}),/reason/i);
 assert.equal(recordAssignment(new Map(),inventory,programme,30,{kind:'assign',roomId:c}).size,1);
 const dup={...programme,rooms:[...rooms,{...rooms[0],id:'room-999'}]};assert.equal(suggestRoomType(get(30),dup),null);
});
test('no assumed zero or count shortfall prior to reviewed scope; count and area independent',()=>{
 const d=classified(),review=buildSpaceReconciliation(inventory,programme,d,reqs,evidence),a=review.rows[0],b=review.rows[1];
 assert.equal(a.mappedCount,2);assert.equal(a.knownNetArea,40);assert.equal(a.countDelta,0);assert.equal(a.areaDelta,0);
 assert.equal(b.mappedCount,1);assert.equal(b.countDelta,-1);assert.equal(b.areaDelta,-13);
 assert.equal(review.unreviewed,0);assert.equal(review.excluded,11);assert.equal(review.rows[2].countDelta,null);
 let partial=new Map(d);partial.delete(33);let q=buildSpaceReconciliation(inventory,programme,partial,reqs,evidence);assert.equal(q.rows[0].countDelta,null);assert.equal(q.rows[0].areaDelta,null);
 q=buildSpaceReconciliation(inventory,programme,d,{...reqs,scopeConfirmed:false},evidence);assert.equal(q.rows[0].countDelta,null);
 q=buildSpaceReconciliation(inventory,programme,recordAssignment(d,inventory,programme,34,{kind:'assign',roomId:c}),reqs,evidence);assert.equal(q.rows[0].knownNetArea,40);assert.equal(q.rows[0].areaCovered,2);assert.equal(q.rows[0].areaDelta,null);assert.equal(q.rows[0].countDelta,1);
 q=buildSpaceReconciliation(inventory,programme,d,{...reqs,areaBases:{}},evidence);assert.equal(q.rows[0].areaDelta,null);assert.equal(q.rows[0].countDelta,0);
});
test('exports preserve all inventory evidence, nulls, SHA-256 and spreadsheet safety',()=>{
 const report=buildSpaceReconciliation(inventory,programme,classified(),reqs,evidence);assert.equal(report.source.sha256,evidence.sha256);
 assert.equal(report.spaces.length,14);assert.equal(report.spaces.find(s=>s.id===33).decision.kind,'exclude');
 assert.match(spaceEvidenceCSV(report),/"'=Extra"/);assert.match(spaceSummaryCSV(report),/count delta/i);assert.match(spaceEvidenceCSV(report),/210000/);
 assert.doesNotMatch(JSON.stringify(report),/"walls"|"geometry"/);
});
test('mixed measurement methods, missing scope and zero mapped spaces never get misleading area totals',()=>{
 let i=structuredClone(inventory);i.spaces.find(s=>s.id===31).netArea.quantity.method='Other method';
 let d=classified(),r=buildSpaceReconciliation(i,programme,d,reqs,evidence);assert.equal(r.rows[0].areaDelta,null);assert.equal(r.rows[0].countDelta,0);
 d=recordAssignment(d,inventory,programme,30,{kind:'exclude',reason:'Fictional review'});d=recordAssignment(d,inventory,programme,31,{kind:'exclude',reason:'Fictional review'});
 r=buildSpaceReconciliation(inventory,programme,d,reqs,evidence);assert.equal(r.rows[0].countDelta,-2);assert.equal(r.rows[0].knownNetArea,null);assert.equal(r.rows[0].areaDelta,null);
 r=buildSpaceReconciliation({...inventory,spaces:[]},programme,new Map(),reqs,evidence);assert.equal(r.scopeReview.ready,false);assert.equal(r.rows[0].countDelta,null);
 assert.throws(()=>buildSpaceReconciliation(inventory,programme,new Map([[10000,{kind:'assign',roomId:c}]]),reqs,evidence),/source/);
 assert.throws(()=>buildSpaceReconciliation(inventory,programme,new Map(),reqs,{...evidence,sha256:'bad'}),/SHA-256/);
});
test('linked requirement not confirmed blocks deltas; programme and source never mutated',()=>{
 const unreviewed=structuredClone(programme);unreviewed.rooms[0].sourceReviewed=false;
 const before=JSON.stringify(inventory),pBefore=JSON.stringify(programme),d=classified(),r=buildSpaceReconciliation(inventory,unreviewed,d,reqs,evidence);
 assert.equal(r.rows[0].countDelta,null);assert.equal(r.rows[0].areaDelta,null);assert.equal(r.rows[0].mappedCount,2);
 assert.equal(JSON.stringify(inventory),before);assert.equal(JSON.stringify(programme),pBefore);assert.equal(d.size,14);
});
test('static local worker, privacy and project reset integration',()=>{
 const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8'),html=read('index.html'),app=read('js/app.js'),ui=read('js/space-reconciliation-ui.js'),worker=read('js/ifc-space-worker.js');
 for(const id of ['spaceReconDlg','btnSpaceReconOpen','spaceReconFile','btnSpaceReconCancel','spaceReconList','btnSpaceReconEvidence','btnSpaceReconJSON'])assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(app,/spaceReconciliation.reset\(\)/);assert.match(app,/getElementById\('spaceReconDlg'\)\.open/);
 assert.match(ui,/new Worker\(new URL\('\.\/ifc-space-worker\.js'/);assert.match(ui,/worker\?\.terminate\(\)/);assert.match(worker,/subtle.digest\('SHA-256',bytes\)/);
 assert.doesNotMatch(ui,/innerHTML|fetch\(|XMLHttpRequest|localStorage|state\.(walls|rooms)/);assert.doesNotMatch(worker,/StreamAllMeshes|fetch\(|XMLHttpRequest/);
});
