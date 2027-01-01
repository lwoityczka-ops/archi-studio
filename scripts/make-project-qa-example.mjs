import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import * as W from 'web-ifc';
import {withExporterCanvas} from './textured-glb-fixture.mjs';
import {createQARegistry,qaBinding,buildProjectQA,qaMarkdown} from '../js/project-qa.js';
import {buildIFC} from '../js/bim.js';
import {extractIFCSpaceInventory} from '../js/ifc-space-inventory.js';
import {buildSpaceReconciliation,createProgrammeRows} from '../js/space-reconciliation.js';
import {blankProgramme,addRoom,updateRoom} from '../js/room-programme.js';
import {normalizeBrief} from '../js/precedent-intelligence.js';
import {blankRoomData,createSheet} from '../js/room-data-sheets.js';
import {captureTechnical,technicalBinding} from '../js/technical-drawings.js';
import {snapshotPlan} from '../js/sheet-model.js';
import {buildSheetDocument} from '../js/sheet-pdf.js';
const p=JSON.parse(await readFile(process.argv[2],'utf8')),dir=resolve(process.argv[3]);await mkdir(dir,{recursive:true});
p.ifcLineage='0123456789abcdef01234567'; // original fictional example only
const sector='community';p.clientBrief=normalizeBrief({version:1,sector});p.roomProgramme=blankProgramme();
p.roomProgramme=addRoom(p.roomProgramme,sector,{name:'Pavilion lounge',zone:'Public'},p.clientBrief);
const id=p.roomProgramme.workspaces[sector].rooms[0].id;
p.roomProgramme=updateRoom(p.roomProgramme,sector,id,{count:1,countBasis:'Fictional client brief',mode:'area',area:55,areaBasis:'Fictional target; not measured'});
p.roomProgramme=addRoom(p.roomProgramme,sector,{name:'Support room',zone:'Back of house'},p.clientBrief);
p.roomDataSheets=createSheet(blankRoomData(),p.roomProgramme,p.clientBrief,sector,id);
const technical=['minY','maxY','minX','maxX'].map(direction=>captureTechnical(p,{kind:'elevation',direction}));
technical.push(captureTechnical(p,{kind:'section',direction:'maxX',cut:1.3}),captureTechnical(p,{kind:'section',direction:'minY',cut:3.55}));
const config={format:'A3',orientation:'landscape',template:'review',planScale:'50',project:'Garden Pavilion | QA demonstration',subtitle:'Original fictional model',drawing:'AS-022',revision:'P01',date:'2027-01-01',status:'Concept / not for construction',revisionLog:'P01 | 2027-01-01 | Evidence review.'};
const assembly={config,plan:snapshotPlan(p),planBinding:technicalBinding(p),technical,views:[],schedule:null};
const reg=createQARegistry(),sha=b=>createHash('sha256').update(b).digest('hex');
async function write(kind,name,make,context=null,meta={}){
 const receive=reg.begin(kind,()=>qaBinding(p,kind,context),meta),buffer=Buffer.from(await make()),blob=new Blob([buffer]);
 await writeFile(resolve(dir,name),buffer);await receive(blob,name);assert.deepEqual(await reg.verifyFile(blob),[kind]);return buffer;
}
const before=JSON.stringify(p);
const ifc=await write('ifc','pavilion.ifc',()=>Buffer.from(buildIFC(p,{date:new Date('2027-01-01T00:00:00Z')})));
await withExporterCanvas(async()=>{
 const {exportTexturedShellGLB}=await import('../js/textured-glb.js'),{exportVisualSceneGLB}=await import('../js/visual-scene-export.js');
 await write('textured','pavilion-textured.glb',()=>exportTexturedShellGLB(p));
 await write('scene','pavilion-scene.glb',()=>exportVisualSceneGLB(p,p.visualScene));
 await write('cinematic','pavilion-cinematic.glb',()=>exportVisualSceneGLB(p,p.visualScene,{cinematic:p.cinematicSequence}));
});
const {jsPDF}=createRequire(import.meta.url)('../lib/jspdf/jspdf.umd.min.js');
await write('sheets','pavilion-presentation.pdf',async()=>{const {doc}=await buildSheetDocument(jsPDF,config,assembly);return doc.output('arraybuffer');},assembly);
const api=new W.IfcAPI();await api.Init(undefined,true);let inventory;
try{inventory=extractIFCSpaceInventory(api,W,new Uint8Array(ifc));}finally{api.Dispose();}
assert.equal(inventory.spaces.length,0); // actual concept IFC lacks IfcSpace
const review=buildSpaceReconciliation(inventory,createProgrammeRows(p.roomProgramme,sector,p.clientBrief),new Map(),{}, {fileName:'pavilion.ifc',sha256:sha(ifc)});
await write('spaces','pavilion-space-review.json',()=>Buffer.from(JSON.stringify(review,null,2)),review,{sector,sourceSHA256:review.source.sha256,total:review.total,unreviewed:review.unreviewed,ready:review.scopeReview.ready,differences:0,pending:review.rows.length});
const report=await buildProjectQA(p,assembly,reg);assert.equal(JSON.stringify(p),before);assert.ok(report.receipts.filter(r=>!['ifcSpaces','coordinationPDF','issuesPDF','documentsPDF'].includes(r.kind)).every(r=>r.state==='current'&&r.verified));assert.equal(report.checks.find(c=>c.id==='space-source').state,'current');assert.equal(report.checks.find(c=>c.id==='space-review').state,'review');
await writeFile(resolve(dir,'ArchiStudio-Pavilion-QA-Report.json'),JSON.stringify(report,null,2));
await writeFile(resolve(dir,'ArchiStudio-Pavilion-QA-Report.md'),qaMarkdown(report));
p.wallHeight+=.15;const stale=await buildProjectQA(p,assembly,reg);
assert.equal(stale.receipts.filter(r=>r.state==='stale').length,5);assert.equal(stale.receipts.find(r=>r.kind==='spaces').state,'current');assert.equal(stale.checks.find(c=>c.id==='space-source').state,'review');
await writeFile(resolve(dir,'qa-revised-model.json'),JSON.stringify(stale,null,2));
console.log(JSON.stringify({checks:report.counts,receipts:report.receipts.length,staleAfterHeightEdit:5,spaces:inventory.spaces.length},null,2));
