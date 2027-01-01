import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blankProgramme,addRoom,updateRoom} from '../js/room-programme.js';
import {createSheet} from '../js/room-data-sheets.js';
import {blankSpaces,saveSpace} from '../js/bim-space-authoring.js';
import {blankIssues,issueSources,createArchitectureIssue,transitionIssue,hashIssueEvidence,buildIssueReport,validateIssueRegister,issueRegisterCSV} from '../js/architectural-issues.js';
const sector='workplace';
const now=new Date('2027-01-01T08:00:00Z');
const p0=()=>{
 let p={projectName:'Fictional multi-disciplinary studio',ifcLineage:'123456789abcdef012345678',wallHeight:3,wallThickness:.2,matWalls:'white',matFloor:'oak',walls:[[0,0,10,0],[10,0,10,8],[10,8,0,8],[0,8,0,0]].map(([x1,y1,x2,y2],i)=>({id:i+1,x1,y1,x2,y2})),doors:[],windows:[],rooms:[],bimSpaces:blankSpaces(),roomProgramme:blankProgramme(),architecturalIssues:blankIssues()};
 p.roomProgramme=addRoom(p.roomProgramme,sector,{name:'Consultation',zone:'Studio'});p.roomProgramme=updateRoom(p.roomProgramme,sector,'room-1',{count:1,countBasis:'Synthetic',mode:'area',area:36,areaBasis:'Concept'});
 p.roomDataSheets=createSheet(undefined,p.roomProgramme,p.clientBrief,sector,'room-1');
 p.bimSpaces=saveSpace(p,p.bimSpaces,{code:'R01',name:'Consultation',x:.1,y:.1,width:4.8,length:7.8,height:3,reviewed:true,netArea:true});return p;
};
const fields={title:'Review electrical requirements',discipline:'Electrical',priority:'high',owner:'Specialist A',actor:'Coordinator A',due:'2027-01-04'};
const add=async(p,key,extra={})=>p.architecturalIssues=await createArchitectureIssue(p,p.architecturalIssues,key,{...fields,...extra},now);
const change=async(p,id,action,details={})=>p.architecturalIssues=await transitionIssue(p,p.architecturalIssues,id,action,details,now);
const report=p=>buildIssueReport(p,p.architecturalIssues,'2027-01-05');
test('real source inventory and explicit assignment; no automatic mass issues or duplicate target/discipline',async()=>{
 const p=p0(),sources=issueSources(p),req=sources.candidates.find(s=>s.kind==='requirement');
 assert.ok(req&&sources.candidates.some(s=>s.kind==='brief')&&sources.candidates.some(s=>s.kind==='occurrence'));
 assert.equal((await report(p)).issues.length,0);await add(p,req.key);
 await assert.rejects(add(p,req.key),/duplicate/i);assert.equal((await report(p)).issues[0].effectiveStatus,'open');assert.equal((await report(p)).issues[0].overdue,true);
 assert.deepEqual(validateIssueRegister(p.architecturalIssues),p.architecturalIssues);
});
test('submission and separately named closure require same actual file bytes',async()=>{
 const p=p0();await add(p,'project');const file=new Blob(['synthetic test evidence']),ev=await hashIssueEvidence(file,'review.txt');
 await change(p,1,'start',{actor:'Specialist A',note:'Work started'});
 await change(p,1,'submit',{actor:'Specialist A',note:'Reviewed fictional evidence',evidence:ev});
 await assert.rejects(change(p,1,'close',{actor:'Specialist A',note:'self review',evidence:ev}),/reviewer/i);
 await assert.rejects(change(p,1,'close',{actor:'Reviewer B',note:'wrong file',evidence:await hashIssueEvidence(new Blob(['different']),'review.txt')}),/bytes/i);
 await change(p,1,'close',{actor:'Reviewer B',note:'Reviewed exact fictional file',evidence:ev});const r=await report(p);
 assert.equal(r.issues[0].effectiveStatus,'closed');assert.equal(r.issues[0].overdue,false);assert.equal(r.issues[0].history.length,4);
 assert.match(issueRegisterCSV(r),/Reviewer B/);
});
test('source edits invalidate closure; rebind retains history and reopens, source model immutable',async()=>{
 const p=p0(),k=issueSources(p).candidates.find(s=>s.kind==='occurrence').key;await add(p,k);
 const ev=await hashIssueEvidence(new Blob(['synthetic']),'check.txt');await change(p,1,'submit',{actor:'Specialist A',note:'Evidence provided',evidence:ev});await change(p,1,'close',{actor:'Reviewer B',note:'Reviewed',evidence:ev});
 p.bimSpaces=saveSpace(p,p.bimSpaces,{...p.bimSpaces.spaces[0],width:4.7},1);const r=await report(p);assert.equal(r.issues[0].effectiveStatus,'review-required');
 await assert.rejects(change(p,1,'close',{actor:'Reviewer C',note:'Old evidence',evidence:ev}),/source/i);
 await change(p,1,'rebind',{actor:'Coordinator A',note:'Changed footprint requires review',key:k});assert.equal((await report(p)).issues[0].effectiveStatus,'open');assert.ok(p.architecturalIssues.issues[0].history.some(h=>h.action==='close'));
});

import {createRequire} from 'node:module';
import {buildIssueDocument} from '../js/architectural-issues-pdf.js';
import {qaBinding,createQARegistry,buildProjectQA} from '../js/project-qa.js';
import {removeRoom} from '../js/room-programme.js';
test('scope, evidence and persisted-state boundaries; no underlying requirement approval',async()=>{
 const p=p0(),req=issueSources(p).candidates.find(s=>s.kind==='requirement'),original=JSON.stringify(p.roomDataSheets);
 await add(p,req.key,{title:'=unsafe formula'});const ev=await hashIssueEvidence(new Blob(['test']),'r.txt');
 await change(p,1,'submit',{actor:'specialist a',note:'Synthetic',evidence:ev});
 await assert.rejects(change(p,1,'close',{actor:'SPECIALIST A',note:'same owner',evidence:ev}),/reviewer/i);
 await change(p,1,'close',{actor:'Reviewer B',note:'Synthetic',evidence:ev});
 const r=await report(p);assert.equal(JSON.stringify(p.roomDataSheets),original);assert.ok(r.pendingSources>r.untracked.length);assert.match(issueRegisterCSV(r),/"'=unsafe formula"/);
 const invalid=structuredClone(p.architecturalIssues);invalid.issues[0].history[1].action='start';assert.throws(()=>validateIssueRegister(invalid));
 await assert.rejects(hashIssueEvidence(new Blob([]),'empty.txt'));await assert.rejects(hashIssueEvidence(new Blob(['x']),'../test'));
 p.roomProgramme=addRoom(p.roomProgramme,'healthcare',{name:'Test',zone:'Test'});assert.equal((await report(p)).issues[0].sourceState,'inactive-sector');
 await assert.rejects(change(p,1,'reopen',{actor:'Coordinator A',note:'Test'}),/another project/);
 p.ifcLineage='aaaaaaaaaaaaaaaaaaaaaaaa';assert.equal((await report(p)).issues[0].sourceState,'foreign');await assert.rejects(add(p,'project'),/foreign/i);
});
test('retired source and invalidated room inputs require re-review; PDF exact receipt stales',async()=>{
 const p=p0(),req=issueSources(p).candidates.find(s=>s.kind==='requirement');await add(p,req.key);
 p.roomProgramme=updateRoom(p.roomProgramme,sector,'room-1',{count:2,countBasis:'Changed synthetic count'});assert.equal((await report(p)).issues[0].sourceState,'changed');
 await change(p,1,'rebind',{actor:'Coordinator A',note:'Revised count',key:req.key});
 p.roomProgramme=removeRoom(p.roomProgramme,sector,'room-1');assert.equal((await report(p)).issues[0].sourceState,'missing');
 const {jsPDF}=createRequire(import.meta.url)('../lib/jspdf/jspdf.umd.min.js'),reg=createQARegistry(),r=await buildIssueReport(p),out=buildIssueDocument(jsPDF,r,p.projectName);
 assert.equal(out.pages,2);const blob=new Blob([out.doc.output('arraybuffer')]);await reg.begin('issuesPDF',()=>qaBinding(p,'issuesPDF'))(blob,'issues.pdf');await reg.verifyFile(blob);
 let qa=await buildProjectQA(p,null,reg);assert.equal(qa.receipts.find(x=>x.kind==='issuesPDF').state,'current');assert.equal(qa.receipts.find(x=>x.kind==='issuesPDF').verified,true);
 await change(p,1,'rebind',{actor:'Coordinator A',note:'Move to project scope',key:'project'});
 qa=await buildProjectQA(p,null,reg);assert.equal(qa.receipts.find(x=>x.kind==='issuesPDF').state,'stale');
});
