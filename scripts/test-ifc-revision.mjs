import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import * as W from 'web-ifc';
import { buildIFC } from '../js/bim.js';
import { stableIFCGuid, createIFCLineage, validGlobalId, nextProjectId } from '../js/ifc-identity.js';
import { createRevisionSnapshot, compareRevisionSnapshots, revisionCSV } from '../js/ifc-revision.js';
const clone=structuredClone,lineage='0123456789abcdef12345678';
const p={ifcLineage:lineage,projectName:'Exchange fixture',wallHeight:2.7,wallThickness:.2,matWalls:'brick',walls:[{id:1,x1:0,y1:0,x2:6,y2:0},{id:2,x1:6,y1:0,x2:6,y2:4},{id:5,x1:8,y1:0,x2:8,y2:3}],doors:[{id:3,wallId:1,t:.3,width:1,height:2.1}],windows:[{id:4,wallId:2,t:.5,width:1.2,height:1.1,sill:.8}]};
const g=(r,i)=>stableIFCGuid(lineage,r,i);
assert.ok(validGlobalId(g(1,1)));assert.equal(new Set([g(1,1),g(2,1),g(1,2),stableIFCGuid(createIFCLineage(),1,1)]).size,4);
assert.throws(()=>g(1,0x1000000));assert.equal(nextProjectId(p,2),6);
const date=new Date('2026-12-31T12:00:00Z'),before=JSON.stringify(p),prior=buildIFC(p,{date});
assert.equal(JSON.stringify(p),before);assert.equal(buildIFC(clone(p),{date}),prior);
assert.notEqual(buildIFC({...p,ifcLineage:createIFCLineage()},{date}),prior);
assert.throws(()=>buildIFC({...p,ifcLineage:'bad'}));assert.throws(()=>buildIFC({...p,doors:[{...p.doors[0],id:1}]}));assert.throws(()=>buildIFC({...p,walls:[{...p.walls[0],id:'1'},p.walls[1]]}));
const changed=clone(p);changed.walls[0].x2=7;changed.walls[1].x1+=1;changed.walls[1].x2+=1;
changed.walls.pop();changed.walls.push({id:6,x1:10,y1:1,x2:10,y2:5});changed.doors[0].width=1.2;changed.matWalls='concrete';
const current=buildIFC(changed,{date});
const shifted=clone(p);for(const w of shifted.walls){w.x1+=10;w.x2+=10;w.y1-=5;w.y2-=5;}
const moved=buildIFC(shifted,{date});
const api=new W.IfcAPI();await api.Init(undefined,true);
const snap=(text,name)=>{const bytes=new TextEncoder().encode(text);return createRevisionSnapshot(api,W,bytes,name,createHash('sha256').update(bytes).digest('hex'));};
try{
  const a=snap(prior,'prior.ifc'),b=snap(current,'current.ifc');
  assert.equal(a.inventory,5);assert.equal(a.rendered,5);assert.equal(a.invalidIdentity,0);assert.equal(a.danglingReferences,0);
  assert.equal(compareRevisionSnapshots(a,snap(prior,'repeat.ifc'),{sharedFrame:true}).counts['not flagged'],5);
  const report=compareRevisionSnapshots(a,b,{sharedFrame:true,toleranceMm:10,priorProvenance:'Synthetic prior'});
  assert.equal(report.matched,4);assert.equal(report.counts['prior only'],1);assert.equal(report.counts['current only'],1);assert.equal(report.counts['changed indicators'],4);
  const wall=report.rows.find(r=>r.guid===g(1,1)),door=report.rows.find(r=>r.guid===g(2,3)),window=report.rows.find(r=>r.guid===g(3,4));
  assert.ok(wall.flags.includes('axis-aligned dimensions')&&wall.flags.includes('source materials')&&wall.flags.includes('triangulated surface area'));
  assert.ok(door.flags.includes('axis-aligned dimensions'));assert.ok(window.flags.includes('model-coordinate bounds'));assert.equal(report.settings.priorProvenance,'Synthetic prior');
  const m=snap(moved,'moved.ifc'),withFrame=compareRevisionSnapshots(a,m,{sharedFrame:true}),withoutFrame=compareRevisionSnapshots(a,m);
  assert.equal(withFrame.counts['changed indicators'],5);assert.ok(withFrame.rows.every(r=>r.flags.includes('model-coordinate bounds')&&!r.flags.includes('axis-aligned dimensions')));
  assert.equal(withoutFrame.counts['not flagged'],5);assert.ok(withoutFrame.rows.every(r=>r.unassessed.includes('absolute model position (frame not confirmed)')));
  assert.throws(()=>compareRevisionSnapshots(a,b,{toleranceMm:0}));
  // Duplicate a valid GlobalId across walls. Both conflicting elements and the counterpart remain unresolved.
  const dupe=snap(prior.replace(g(1,2),g(1,1)),'duplicate.ifc');const dupR=compareRevisionSnapshots(a,dupe,{sharedFrame:true});
  assert.equal(dupe.invalidIdentity,2);assert.ok(dupR.counts['identity unresolved']>=3);assert.ok(!dupR.rows.some(r=>r.guid===g(1,1)&&r.status==='prior only'));
  const other=snap(buildIFC({...p,ifcLineage:'ffffffffffffffffffffffff'},{date}),'unrelated.ifc');
  const none=compareRevisionSnapshots(a,other);assert.equal(none.matched,0);assert.match(none.warnings.join(' '),/No uniquely matched/);
  // Metadata and relationship changes independent of mesh availability.
  const manual=clone(a);manual.elements[0].shape=null;manual.elements[0].metadata=null;manual.elements[0].represented=true;manual.missingGeometry=1;
  const incomplete=compareRevisionSnapshots(a,manual);assert.ok(incomplete.rows.some(r=>r.flags.includes('mesh availability')&&r.unassessed.includes('source metadata unavailable')));
  const rel=clone(a);rel.elements.find(e=>e.guid===g(2,3)).links=[];assert.ok(compareRevisionSnapshots(a,rel).rows.some(r=>r.flags.includes('opening/host/fill relationships')));
  const semantic=clone(a);const e=semantic.elements[0];e.metadata.properties=['{"value":"=evil"}'];const prop=compareRevisionSnapshots(a,semantic);assert.ok(prop.rows.some(r=>r.flags.includes('source properties')&&r.metadataChanges.properties.currentOnly.length===1));
  const csvInput=clone(report);csvInput.rows[0].prior.name='\u0001=1+1';assert.ok(revisionCSV(csvInput).includes("\"'=1+1\""));
  assert.throws(()=>snap(prior.replace('END-ISO-10303-21;',''),'truncated.ifc'));
  const intelligence=readFileSync(new URL('../examples/openbim-intelligence.ifc',import.meta.url),'utf8');
  const iq=snap(intelligence,'intelligence.ifc');assert.equal(iq.inventory,6);assert.equal(iq.rendered,5);assert.equal(iq.noRepresentation,1);assert.ok(iq.elements.some(e=>e.metadata.quantities.length));
  const iqChanged=snap(intelligence.replace("IFCLABEL('60 min')","IFCLABEL('75 min')").replace("#173=IFCQUANTITYLENGTH('Length',$,$,2000.,$)","#173=IFCQUANTITYLENGTH('Length',$,$,2500.,$)"),'intelligence-changed.ifc');
  const iqReport=compareRevisionSnapshots(iq,iqChanged,{sharedFrame:true});
  assert.ok(iqReport.rows.some(r=>r.flags.includes('source properties')&&r.flags.includes('source quantities')&&r.metadataChanges.properties.currentOnly.some(x=>x.value==='75 min')&&r.metadataChanges.quantities.currentOnly.some(x=>x.value===2.5)));
  const mmArg=process.argv.indexOf('--millimetres');
  if(mmArg>=0){const mm=snap(readFileSync(process.argv[mmArg+1],'utf8'),'prior-mm.ifc');const mmReport=compareRevisionSnapshots(a,mm,{sharedFrame:true});assert.equal(mmReport.counts['not flagged'],5);console.log('PASS: independently converted millimetre IFC preserved all 5 matched geometry and source indicators.');}
  const revitArg=process.argv.indexOf('--revit-example');
  if(revitArg>=0){const revit=snap(readFileSync(process.argv[revitArg+1],'utf8'),'reviewed Revit sample');const revitReport=compareRevisionSnapshots(revit,revit,{sharedFrame:true});assert.equal(revitReport.matched,115);assert.equal(revitReport.counts['not flagged'],115);console.log('PASS: reviewed Revit IFC2X3 identical-file comparison matched 115 elements; no indicators flagged.');}
  const arg=process.argv.indexOf('--fixtures');
  if(arg>=0){const dir=process.argv[arg+1];mkdirSync(dir,{recursive:true});for(const [name,value] of Object.entries({prior,current,moved}))writeFileSync(join(dir,name+'.ifc'),value);writeFileSync(join(dir,'report.json'),JSON.stringify(report,null,2));}
  const ui=readFileSync(new URL('../index.html',import.meta.url),'utf8');for(const id of ['btnIFCRevisionReview','btnIFCRevCompare','btnIFCRevCancel','btnIFCRevJSON','btnIFCRevCSV','btnNewIFCLineage'])assert.ok(ui.includes('id="'+id+'"'));
  console.log('IFC revision tests passed: persistent IDs, true WASM geometry, changes, movement, duplicate/no-match, incomplete coverage, relationship and property evidence, formula-safe CSV.');
}finally{api.Dispose();}
