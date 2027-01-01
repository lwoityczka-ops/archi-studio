import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {blankSpaces,saveSpace} from '../js/bim-space-authoring.js';
import {blankProgramme,addRoom,updateRoom} from '../js/room-programme.js';
import {createSheet} from '../js/room-data-sheets.js';
import {blankCoordination,initCoordination,recordMapping,confirmScope,confirmAreaBasis,captureBaseline,setCoordinationDrawing,buildCoordinationReport,coordinationCSV,programmeCoordinationCSV,coordinationRequirementsCSV} from '../js/space-coordination.js';
import {blankIssues,issueSources,createArchitectureIssue,transitionIssue,hashIssueEvidence,buildIssueReport,issueRegisterCSV} from '../js/architectural-issues.js';
import {buildIssueDocument} from '../js/architectural-issues-pdf.js';
import {qaBinding,createQARegistry,buildProjectQA} from '../js/project-qa.js';
const out=process.argv[2];if(!out)throw Error('Supply output directory.');mkdirSync(out,{recursive:true});
const {jsPDF}=createRequire(import.meta.url)('../lib/jspdf/jspdf.umd.min.js');
const sector='workplace',p={projectName:'Fictional design studio | multidisciplinary review',ifcLineage:'abcdef0123456789abcdef01',wallHeight:3,wallThickness:.2,matWalls:'white',matFloor:'oak',walls:[[-2,1,8,1],[8,1,8,9],[8,9,-2,9],[-2,9,-2,1],[3,1,3,9],[3,5,8,5]].map(([x1,y1,x2,y2],i)=>({id:i+1,x1,y1,x2,y2})),doors:[],windows:[],rooms:[],elevations:[],bimSpaces:blankSpaces(),roomProgramme:blankProgramme()};
for(const [name,count,area] of [['Consultation',1,36],['Workshop',2,18],['Storage',1,6]]){
 p.roomProgramme=addRoom(p.roomProgramme,sector,{name,zone:'Studio'});
 p.roomProgramme=updateRoom(p.roomProgramme,sector,p.roomProgramme.workspaces[sector].rooms.at(-1).id,{count,countBasis:'Original fictional client target',mode:'area',area,areaBasis:'Clear concept area'});
}
for(const [code,name,x,y,width,length,netArea] of [['R-01','Consultation',-1.9,1.1,4.8,7.8,true],['R-02','Workshop A',3.1,1.1,4.8,3.8,true],['R-03','Workshop B',3.1,5.1,4.8,3.8,false]])p.bimSpaces=saveSpace(p,p.bimSpaces,{code,name,x,y,width,length,height:3,reviewed:true,netArea});
const set=(f,...args)=>p.spaceCoordination=f(p,p.spaceCoordination,...args);
p.spaceCoordination=initCoordination(p,blankCoordination(),sector);
for(const [id,roomId] of [[1,'room-1'],[2,'room-2'],[3,'room-2']])set(recordMapping,id,{kind:'assign',roomId});
set(confirmAreaBasis,'room-1','Author reviewed the clear concept footprint against fictional target');
set(confirmScope,'All three authored concept occurrences reviewed; no claim of physically complete building scope.');
set(captureBaseline,'P01');
// Explicitly revise one footprint and one programme target; review again.
p.bimSpaces=saveSpace(p,p.bimSpaces,{...p.bimSpaces.spaces[0],width:4.6},1);
p.roomProgramme=updateRoom(p.roomProgramme,sector,'room-2',{count:3,countBasis:'Revised fictional client target'});
for(const [id,roomId] of [[1,'room-1'],[2,'room-2'],[3,'room-2']])set(recordMapping,id,{kind:'assign',roomId});
set(confirmAreaBasis,'room-1','Author reviewed the revised clear concept footprint against fictional target');
set(confirmScope,'Revised author review of the three concept occurrences; all reviewed explicitly, not physical room completeness.');
p.roomDataSheets=createSheet(undefined,p.roomProgramme,p.clientBrief,sector,'room-1');
p.spaceCoordination=setCoordinationDrawing(p.spaceCoordination,'50','P02');

const now=new Date('2027-01-01T08:00:00Z'),today='2027-01-01';
p.architecturalIssues=blankIssues();
const inventory=issueSources(p),req=inventory.candidates.find(x=>x.kind==='requirement'&&/Electrical/i.test(x.discipline))??inventory.candidates.find(x=>x.kind==='requirement'),occ=inventory.candidates.find(x=>x.kind==='occurrence'),rev=inventory.candidates.find(x=>x.kind==='revision');
const add=async(key,title,discipline,owner,due,priority='high')=>{p.architecturalIssues=await createArchitectureIssue(p,p.architecturalIssues,key,{title,discipline,priority,owner,actor:'Studio coordinator',due},now);};
const act=async(id,action,details)=>{p.architecturalIssues=await transitionIssue(p,p.architecturalIssues,id,action,details,now);};
const write=(n,v)=>writeFileSync(join(out,n),v),json=(n,v)=>write(n,JSON.stringify(v,null,2)+'\n');
async function file(name,text){write(name,text);return hashIssueEvidence(new Blob([text]),name);}
await add(req.key,'Review consultation electrical requirements','Electrical','Electrical specialist','2027-01-04');
await add('sheet:room-2','Capture workshop room data requirements','Mechanical','Mechanical specialist','2027-01-03');
await act(2,'start',{actor:'Mechanical specialist',note:'Fictional information gathering commenced.'});
await add(occ.key,'Review conceptual structural interface','Structural','Structural specialist','2026-12-31','critical');
const a=await file('Synthetic-structural-note.txt','Synthetic administrative example: conceptual structural interface discussed. No actual engineering calculation or approval.\n');
await act(3,'submit',{actor:'Structural specialist',note:'Fictional review note provided.',evidence:a});
await act(3,'close',{actor:'Coordination reviewer',note:'Confirmed matching example bytes only.',evidence:a});
await add(rev.key,'Coordinate revised drawing requirements','Plumbing','Plumbing specialist','2027-01-06');
const b=await file('Synthetic-plumbing-note.txt','Synthetic draft coordination note: drawing revision must be reviewed by relevant professionals.\n');
await act(4,'submit',{actor:'Plumbing specialist',note:'Fictional draft awaiting separate review.',evidence:b});
await add('project','Confirm fictional meeting record','Client','Client representative','2027-01-02','normal');
const c=await file('Synthetic-client-note.txt','Original fictional meeting record: administrative acknowledgement only.\n');
await act(5,'submit',{actor:'Client representative',note:'Meeting record submitted.',evidence:c});
await act(5,'close',{actor:'Studio coordinator',note:'Reselected exact meeting record.',evidence:c});
// A geometry edit invalidates previously closed occurrence. The same edit may affect revision issue.
p.bimSpaces=saveSpace(p,p.bimSpaces,{...p.bimSpaces.spaces[0],width:4.5},1);
const r=await buildIssueReport(p,p.architecturalIssues,today),result=buildIssueDocument(jsPDF,r,p.projectName);
const pdf=Buffer.from(result.doc.output('arraybuffer')),pdfname='ArchiStudio-025-Issue-Register.pdf';write(pdfname,pdf);
write('Issue-register.csv',issueRegisterCSV(r));json('Issue-register.json',r);json('Studio-issues.astudio.json',p);
const registry=createQARegistry(),blob=new Blob([pdf]);await registry.begin('issuesPDF',()=>qaBinding(p,'issuesPDF',{today}))(blob,pdfname);await registry.verifyFile(blob);json('Project-QA.json',await buildProjectQA(p,null,registry));
write('README.txt','Original fictional studio example. Actual synthetic evidence files accompany submission and closure hashes. Issue 3 was closed before a source geometry edit and now requires review. Issue 4 may also require re-review after the changed drawing source. Issue 5 records a current administrative closure only. No engineering, statutory or client authentication; source requirements remain independently unresolved. Open the project in ArchiStudio, Research > Architectural Issues. PDF is an A4 overview; the JSON contains complete histories and pending source prompts. Evidence is separate, not stored in project.\n');
console.log(JSON.stringify({pages:result.pages,counts:r.counts,pendingSources:r.pendingSources,untracked:r.untracked.length,issues:r.issues.map(i=>[i.id,i.status,i.effectiveStatus,i.sourceState])}));
