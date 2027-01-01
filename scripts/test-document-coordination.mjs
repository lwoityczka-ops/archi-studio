import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blankProgramme,addRoom,updateRoom} from '../js/room-programme.js';
import {createSheet} from '../js/room-data-sheets.js';
import {issueSources,createArchitectureIssue,blankIssues,transitionIssue} from '../js/architectural-issues.js';
import {createVisualScene} from '../js/visual-scene.js';
import {blankDocuments,validateDocuments,documentSources,registerDocument,addDocumentRevision,linkDocument,reviewDocumentLink,retireDocumentLink,buildDocumentReport,documentRegisterCSV} from '../js/document-coordination.js';
const now=new Date('2027-01-01T08:00:00Z'),sector='workplace';
function fixture(){let p={projectName:'Fictional studio',ifcLineage:'123456789abcdef012345678',wallHeight:3,wallThickness:.2,matWalls:'white',matFloor:'oak',walls:[[0,0,10,0],[10,0,10,8],[10,8,0,8],[0,8,0,0]].map(([x1,y1,x2,y2],i)=>({id:i+1,x1,y1,x2,y2})),doors:[],windows:[],rooms:[],roomProgramme:blankProgramme(),architecturalIssues:blankIssues(),documentCoordination:blankDocuments()};p.roomProgramme=addRoom(p.roomProgramme,sector,{name:'Consultation',zone:'Studio'});p.roomProgramme=updateRoom(p.roomProgramme,sector,'room-1',{count:1,countBasis:'Synthetic',mode:'area',area:36,areaBasis:'Concept'});p.roomDataSheets=createSheet(undefined,p.roomProgramme,p.clientBrief,sector,'room-1');return p;}
const f=(s)=>new Blob([s]),a=f('Original document one'),b=f('Revised document two');
const fields={code:'A-101',title:'Concept drawing',kind:'Drawing',discipline:'Architecture',owner:'Architect A',revision:'P01',actor:'Author A',note:'Synthetic initial drawing',filename:'A-101-P01.txt'};
const link={documentId:1,targetKey:'source:room:room-1',locator:'Sheet A-101 / detail 1',actor:'Reviewer B',note:'Reviewed source reference'};
const reg=async(p,override={})=>p.documentCoordination=await registerDocument(p,p.documentCoordination,{...fields,...override},a,now);
const add=async(p,override={})=>p.documentCoordination=await linkDocument(p,p.documentCoordination,{...link,...override},a,now);
const report=p=>buildDocumentReport(p);
test('explicit current source and actual byte link; no automatic links or duplicates',async()=>{const p=fixture(),original=JSON.stringify(p.roomDataSheets);await reg(p);assert.equal((await report(p)).links.length,0);await assert.rejects(linkDocument(p,p.documentCoordination,link,b,now),/bytes/i);await add(p);assert.equal((await report(p)).links[0].effectiveStatus,'current');await assert.rejects(add(p),/duplicate/i);await assert.rejects(reg(p,{code:'a-101'}),/duplicate/i);assert.equal(JSON.stringify(p.roomDataSheets),original);assert.deepEqual(validateDocuments(p.documentCoordination),p.documentCoordination);});
test('new revision retains original record; old link superseded until matching file and locator re-review',async()=>{const p=fixture();await reg(p);await add(p);await assert.rejects(addDocumentRevision(p,p.documentCoordination,1,{...fields,revision:'P01'},b,now),/duplicate/i);p.documentCoordination=await addDocumentRevision(p,p.documentCoordination,1,{...fields,revision:'P02',filename:'A-101-P02.txt'},b,now);let r=await report(p);assert.equal(r.links[0].effectiveStatus,'review-required');assert.equal(r.links[0].revisionState,'superseded');await assert.rejects(reviewDocumentLink(p,p.documentCoordination,1,link,a,now),/bytes/i);p.documentCoordination=await reviewDocumentLink(p,p.documentCoordination,1,{...link,locator:'Detail 2'},b,now);r=await report(p);assert.equal(r.links[0].effectiveStatus,'current');assert.equal(r.documents[0].revisions.length,2);assert.equal(r.links[0].history.length,2);assert.equal(r.links[0].history[0].locator,link.locator);});
test('target change, retirement, foreign lineage and inactive sector are explicit',async()=>{const p=fixture();await reg(p);await add(p);p.roomProgramme=updateRoom(p.roomProgramme,sector,'room-1',{count:2,countBasis:'Revised'});assert.equal((await report(p)).links[0].targetState,'changed');p.documentCoordination=await reviewDocumentLink(p,p.documentCoordination,1,link,a,now);assert.equal((await report(p)).links[0].effectiveStatus,'current');p.documentCoordination=retireDocumentLink(p,p.documentCoordination,1,{actor:'Reviewer B',note:'No longer applicable'},now);assert.equal((await report(p)).links[0].effectiveStatus,'retired');p.roomProgramme=addRoom(p.roomProgramme,'healthcare',{name:'Test',zone:'Test'});assert.equal((await report(p)).documents[0].state,'inactive-sector');await assert.rejects(addDocumentRevision(p,p.documentCoordination,1,{...fields,revision:'P02'},b,now),/sector|foreign/i);p.ifcLineage='aaaaaaaaaaaaaaaaaaaaaaaa';assert.equal((await report(p)).documents[0].state,'foreign');await assert.rejects(reg(p,{code:'NEW'}),/foreign/i);});
test('issue source still current and actual material scope; issue changes and materials changes require review',async()=>{const p=fixture();p.architecturalIssues=await createArchitectureIssue(p,p.architecturalIssues,'project',{title:'Review finishes',discipline:'Interiors',priority:'high',owner:'Owner',actor:'Coordinator'},now);p.visualScene=createVisualScene(p);await reg(p);await add(p,{targetKey:'issue:1'});await add(p,{targetKey:'materials:scene'});assert.ok(documentSources(p).targets.some(t=>t.key==='materials:concept'));p.architecturalIssues=await transitionIssue(p,p.architecturalIssues,1,'start',{actor:'Owner',note:'Started'},now);p.visualScene={...p.visualScene,floor:'tile'};let r=await report(p);assert.deepEqual(r.links.map(l=>l.targetState),['changed','changed']);assert.equal(r.links[0].effectiveStatus,'review-required');p.projectName='Different source name';r=await report(p);assert.equal(r.links[0].targetState,'unavailable');});
test('malformed state, actual filename, bounded file and CSV formula escaping',async()=>{const p=fixture();await assert.rejects(registerDocument(p,p.documentCoordination,{...fields,filename:'../x'},a,now));await assert.rejects(registerDocument(p,p.documentCoordination,fields,f(''),now));await reg(p,{title:'=malicious'});await add(p);assert.match(documentRegisterCSV(await report(p)),/"'=malicious"/);const corrupt=structuredClone(p.documentCoordination);corrupt.links[0].history[0].revision=99;assert.throws(()=>validateDocuments(corrupt));});

import {createRequire} from 'node:module';
import {buildDocumentCoordinationPDF} from '../js/document-coordination-pdf.js';
import {qaBinding,createQARegistry,buildProjectQA} from '../js/project-qa.js';
test('actual generated register PDF byte receipt, source drift and restored link; no implicit issue changes',async()=>{
 const p=fixture();await reg(p);await add(p);const {jsPDF}=createRequire(import.meta.url)('../lib/jspdf/jspdf.umd.min.js'),regQA=createQARegistry(),r=await report(p);
 const pdf=buildDocumentCoordinationPDF(jsPDF,r,p.projectName);assert.equal(pdf.pages,3);
 const blob=new Blob([pdf.doc.output('arraybuffer')]);await regQA.begin('documentsPDF',()=>qaBinding(p,'documentsPDF'))(blob,'register.pdf');await regQA.verifyFile(blob);
 let qa=await buildProjectQA(p,null,regQA);assert.equal(qa.receipts.find(x=>x.kind==='documentsPDF').state,'current');assert.equal(qa.receipts.find(x=>x.kind==='documentsPDF').verified,true);
 const original=JSON.stringify(p.architecturalIssues);p.documentCoordination=retireDocumentLink(p,p.documentCoordination,1,{actor:'Reviewer B',note:'No longer applicable'},now);
 assert.equal((await report(p)).links[0].effectiveStatus,'retired');p.documentCoordination=await reviewDocumentLink(p,p.documentCoordination,1,link,a,now);
 assert.equal((await report(p)).links[0].effectiveStatus,'current');assert.equal(JSON.stringify(p.architecturalIssues),original);
 qa=await buildProjectQA(p,null,regQA);assert.equal(qa.receipts.find(x=>x.kind==='documentsPDF').state,'stale');
});

import {removeRoom} from '../js/room-programme.js';
test('removed target cannot be refreshed; camera-only edits do not change material scope',async()=>{
 const p=fixture();p.visualScene=createVisualScene(p);await reg(p);await add(p);await add(p,{targetKey:'materials:scene'});
 p.visualScene={...p.visualScene,shots:p.visualScene.shots.map(s=>({...s,name:'Updated camera '+s.name}))};
 assert.equal((await report(p)).links[1].targetState,'current');
 p.roomProgramme=removeRoom(p.roomProgramme,sector,'room-1');assert.equal((await report(p)).links[0].targetState,'missing');
 await assert.rejects(reviewDocumentLink(p,p.documentCoordination,1,link,a,now),/missing|unavailable/i);
 const invalid=structuredClone(p.documentCoordination);invalid.links[0].history[0].fileSHA256='a'.repeat(64);assert.throws(()=>validateDocuments(invalid),/fingerprint/i);
 await assert.rejects(registerDocument(p,p.documentCoordination,{...fields,code:'BIG'},new Blob([new Uint8Array(32*1024*1024+1)]),now),/32 MiB/i);
});
