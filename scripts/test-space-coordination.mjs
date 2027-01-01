import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blankSpaces,saveSpace} from '../js/bim-space-authoring.js';
import {blankProgramme,addRoom,updateRoom,removeRoom} from '../js/room-programme.js';
import {blankCoordination,initCoordination,recordMapping,confirmScope,confirmAreaBasis,buildCoordinationReport,captureBaseline,coordinationCSV,validateCoordination} from '../js/space-coordination.js';
import {stableIFCGuid} from '../js/ifc-identity.js';
const sector='workplace';
export function fixture(){
 const p={projectName:'Fictional coordination studio',ifcLineage:'123456789abcdef012345678',wallHeight:3,wallThickness:.2,matWalls:'white',matFloor:'oak',walls:[[0,0,10,0],[10,0,10,8],[10,8,0,8],[0,8,0,0],[5,0,5,8]].map(([x1,y1,x2,y2],i)=>({id:i+1,x1,y1,x2,y2})),doors:[],windows:[],rooms:[],bimSpaces:blankSpaces(),roomProgramme:blankProgramme()};
 for(const [name,count,area] of [['Consultation',1,36],['Workshop',2,38],['Storage',1,6]]){p.roomProgramme=addRoom(p.roomProgramme,sector,{name,zone:'Studio'});let id=p.roomProgramme.workspaces[sector].rooms.at(-1).id;p.roomProgramme=updateRoom(p.roomProgramme,sector,id,{count,countBasis:'Synthetic brief',mode:'area',area,areaBasis:'Clear concept area'});}
 for(const [code,name,x,netArea] of [['R01','Consultation',.1,true],['R02','Workshop',5.1,false]])p.bimSpaces=saveSpace(p,p.bimSpaces,{code,name,x,y:.1,width:4.8,length:7.8,height:3,reviewed:true,netArea});
 p.spaceCoordination=initCoordination(p,blankCoordination(),sector);return p;
}
const map=(p,id,roomId)=>p.spaceCoordination=recordMapping(p,p.spaceCoordination,id,{kind:'assign',roomId});
const report=p=>buildCoordinationReport(p,p.spaceCoordination);
test('no automatic match, explicit coverage and area basis, no unknown as zero',()=>{
 const p=fixture();let r=report(p);assert.equal(r.spaces[0].decision,'unreviewed');assert.equal(r.spaces[0].guid,stableIFCGuid(p.ifcLineage,10,1));assert.equal(r.rows[0].countDelta,null);
 map(p,1,'room-1');map(p,2,'room-2');assert.equal(report(p).rows[2].countDelta,null);
 p.spaceCoordination=confirmAreaBasis(p,p.spaceCoordination,'room-1','Reviewed clear footprint basis matches target');
 p.spaceCoordination=confirmScope(p,p.spaceCoordination,'Synthetic scope explicitly reviewed');
 r=report(p);assert.equal(r.rows[0].countDelta,0);assert.equal(r.rows[0].areaDelta,1.44);assert.equal(r.rows[1].countDelta,-1);assert.equal(r.rows[1].areaDelta,null);assert.equal(r.rows[2].countDelta,-1);assert.equal(r.rows[2].knownNetArea,null);
 assert.equal(r.rows[0].dataSheet.state,'missing');assert.match(coordinationCSV(r),/Consultation/);
});
test('stale source, edited occurrence, changed programme and orphan mapping cannot prove a deficit',()=>{
 const p=fixture();map(p,1,'room-1');map(p,2,'room-2');p.spaceCoordination=confirmScope(p,p.spaceCoordination,'Scope review');
 p.roomProgramme=updateRoom(p.roomProgramme,sector,'room-1',{count:2});let r=report(p);assert.equal(r.spaces[0].decision,'stale');assert.equal(r.scopeReady,false);assert.equal(r.rows[0].countDelta,null);
 p.roomProgramme=removeRoom(p.roomProgramme,sector,'room-2');assert.equal(report(p).spaces[1].decision,'stale');
 p.wallHeight=3.1;assert.throws(()=>report(p),/source/i);
});
test('explicit exclusion, baseline diff and strict persisted state',()=>{
 const p=fixture();map(p,1,'room-1');assert.throws(()=>recordMapping(p,p.spaceCoordination,2,{kind:'exclude',reason:''}),/reason/i);
 p.spaceCoordination=recordMapping(p,p.spaceCoordination,2,{kind:'exclude',reason:'Outside intended comparison'});p.spaceCoordination=confirmScope(p,p.spaceCoordination,'Scope review');
 p.spaceCoordination=captureBaseline(p,p.spaceCoordination,'P01');assert.deepEqual(validateCoordination(p.spaceCoordination),p.spaceCoordination);
 const prev=p.bimSpaces.spaces[0];p.bimSpaces=saveSpace(p,p.bimSpaces,{...prev,name:'Consultation revised'},1);const r=report(p);assert.equal(r.revision.spaces.find(x=>x.guid===stableIFCGuid(p.ifcLineage,10,1)).kind,'changed');assert.equal(r.scopeReady,false);
 assert.throws(()=>validateCoordination({...p.spaceCoordination,mappings:[...p.spaceCoordination.mappings,...p.spaceCoordination.mappings]}),/duplicate/i);
});
test('source reset after geometry change and separate sector retains no unrelated baseline',async()=>{
 const {rebindSpaces,removeSpace}=await import('../js/bim-space-authoring.js');
 const p=fixture();map(p,1,'room-1');map(p,2,'room-2');p.spaceCoordination=captureBaseline(p,p.spaceCoordination,'A');
 p.wallHeight=3.2;p.bimSpaces=rebindSpaces(p,p.bimSpaces);p.spaceCoordination=initCoordination(p,p.spaceCoordination,sector);
 assert.equal(p.spaceCoordination.baseline.label,'A');assert.equal(report(p).spaces[0].decision,'unreviewed');
 assert.throws(()=>map(p,1,'room-1'),/Review/);
 p.roomProgramme={...p.roomProgramme,sector:'healthcare'};assert.throws(()=>report(p),/sector/);p.spaceCoordination=initCoordination(p,p.spaceCoordination,'healthcare');assert.equal(p.spaceCoordination.baseline,null);
 const p2=fixture();map(p2,1,'room-1');p2.bimSpaces=removeSpace(p2.bimSpaces,1);assert.deepEqual(report(p2).orphanMappings,[1]);assert.throws(()=>confirmScope(p2,p2.spaceCoordination,'Incomplete'),/every current/);
 p2.spaceCoordination=recordMapping(p2,p2.spaceCoordination,1,{kind:'unreviewed'});assert.deepEqual(report(p2).orphanMappings,[]);
});
test('actual local A3 PDF vector placement, tag omissions and QA receipt staleness',async()=>{
 const {createRequire}=await import('node:module'),{buildCoordinationDocument,prepareCoordinationDrawing}=await import('../js/space-coordination-pdf.js');
 const {setCoordinationDrawing}=await import('../js/space-coordination.js'),{createQARegistry,qaBinding,buildProjectQA}=await import('../js/project-qa.js');
 const {jsPDF}=createRequire(import.meta.url)('../lib/jspdf/jspdf.umd.min.js');
 const p=fixture();map(p,1,'room-1');map(p,2,'room-2');p.spaceCoordination=confirmScope(p,p.spaceCoordination,'Current scope');
 p.spaceCoordination=setCoordinationDrawing(p.spaceCoordination,'50','P02');
 const out=buildCoordinationDocument(jsPDF,p);assert.equal(out.placement.factor,20);assert.equal(out.pages,3);assert.ok(out.tags.every(t=>t.drawn));
 const blob=new Blob([out.doc.output('arraybuffer')],{type:'application/pdf'});assert.ok(blob.size>1000);
 const reg=createQARegistry();await reg.begin('coordinationPDF',()=>qaBinding(p,'coordinationPDF'))(blob,'coord.pdf');await reg.verifyFile(blob);
 let q=await buildProjectQA(p,null,reg);assert.equal(q.receipts.find(x=>x.kind==='coordinationPDF').state,'current');assert.equal(q.receipts.find(x=>x.kind==='coordinationPDF').verified,true);
 p.spaceCoordination=setCoordinationDrawing(p.spaceCoordination,'100','P03');q=await buildProjectQA(p,null,reg);assert.equal(q.receipts.find(x=>x.kind==='coordinationPDF').state,'stale');
 const s=p.bimSpaces.spaces[0];p.bimSpaces=saveSpace(p,p.bimSpaces,{...s,width:.01,length:.01},1);assert.equal(prepareCoordinationDrawing(p).tags[0].drawn,false);
});
test('reviewed scope, programme adjustment and room data evidence distinct; no mutation',async()=>{
 const {createSheet,recordItem}=await import('../js/room-data-sheets.js');
 const p=fixture();map(p,1,'room-1');map(p,2,'room-2');p.spaceCoordination=confirmScope(p,p.spaceCoordination,'Reviewed scope');
 p.roomDataSheets=createSheet(undefined,p.roomProgramme,p.clientBrief,sector,'room-1');
 const before=JSON.stringify(p),r=report(p);assert.equal(r.rows[0].dataSheet.state,'review');assert.ok(r.rows[0].dataSheet.open>0);assert.equal(r.rows[0].countDelta,0);assert.equal(JSON.stringify(p),before);
 p.spaceCoordination=confirmAreaBasis(p,p.spaceCoordination,'room-1','Comparable clear concept area');assert.equal(report(p).rows[0].areaDelta,1.44);
 p.bimSpaces=saveSpace(p,p.bimSpaces,{...p.bimSpaces.spaces[0],netArea:false},1);assert.equal(report(p).rows[0].areaDelta,null);assert.throws(()=>confirmAreaBasis(p,p.spaceCoordination,'room-1','Invalid'),/coverage/);
});
test('exception register identifies exact discovery prompts, never assumes missing items or exposes notes',async()=>{
 const {createSheet}=await import('../js/room-data-sheets.js'),{coordinationRequirementsCSV}=await import('../js/space-coordination.js');
 const p=fixture();p.roomDataSheets=createSheet(undefined,p.roomProgramme,p.clientBrief,sector,'room-1');
 const r=report(p),rows=r.rows;
 assert.equal(r.briefOpenItems.length,r.briefOpen);assert.ok(r.briefOpenItems.every(x=>x.id&&x.title&&['open','required'].includes(x.status)));
 assert.equal(rows[0].pendingRequirements.length,rows[0].dataSheet.open);
 assert.ok(rows[0].pendingRequirements.every(x=>x.id&&x.title&&x.discipline&&!Object.hasOwn(x,'note')));
 assert.equal(rows[1].pendingRequirements,null);assert.match(coordinationRequirementsCSV(r),/individual requirement coverage unknown/);
 const malicious={...r,briefOpenItems:[{id:'custom:fixture',title:'=FORMULA',status:'open'}]};
 assert.match(coordinationRequirementsCSV(malicious),/"'=FORMULA"/);
});
