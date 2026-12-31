import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {SHEET_SIZES,SHEET_LIMITS,pageSize,sheetMetrics,imageFit,viewLayouts,parseRevisions,snapshotPlan,planPlacement,snapshotSchedule,validateView,pdfText} from '../js/sheet-model.js';
import {prepareSheets,buildSheetDocument} from '../js/sheet-pdf.js';
const require=createRequire(import.meta.url),{jsPDF}=require('../lib/jspdf/jspdf.umd.min.js');
const planSource={projectName:'Original test home',wallThickness:.2,walls:[{id:1,x1:0,y1:0,x2:8,y2:0},{id:2,x1:8,y1:0,x2:8,y2:5},{id:3,x1:8,y1:5,x2:0,y2:5},{id:4,x1:0,y1:5,x2:0,y2:0}],doors:[{wallId:1,t:.5,width:1}],windows:[{wallId:3,t:.5,width:2}],rooms:[{x:4,y:2,name:'Living'},{x:30,y:2,name:'Outside'}]};
const before=JSON.stringify(planSource),plan=snapshotPlan(planSource);
assert.equal(JSON.stringify(planSource),before);
assert.equal(plan.segments.length,6);assert.equal(plan.openings.length,2);assert.equal(plan.openings[0].kind,'door');assert.equal(plan.openings[1].lines.length,2);
assert.equal(plan.omittedLabels,1);assert.equal(plan.northDeg,null);assert.deepEqual(plan.bounds,{min:[-.1,-.1],max:[8.1,5.1]});
assert.deepEqual(plan.openings[0].lines[0],[[3.5,0],[4.5,0]]);
assert.equal(planPlacement(plan,{x:0,y:0,w:100,h:100},'100').factor,10);
assert.throws(()=>planPlacement(plan,{x:0,y:0,w:50,h:50},'50'),/does not fit/);
assert.throws(()=>planPlacement(snapshotPlan({...planSource,planImage:{},imgMetersPerPixel:null}),{x:0,y:0,w:300,h:300},'100'),/assumed/);
assert.throws(()=>snapshotPlan({...planSource,doors:[...planSource.doors,{wallId:1,t:.5,width:1}]}),/Overlapping/);
assert.throws(()=>snapshotPlan({...planSource,windows:[{wallId:9,t:.5,width:1}]}),/Invalid opening/);
assert.deepEqual(pageSize('A1','portrait'),[594,841]);assert.deepEqual(pageSize('A4','landscape'),[297,210]);assert.throws(()=>pageSize('letter','portrait'));
assert.equal(parseRevisions('P01 | 2026-12-31 | Initial concept').length,1);assert.throws(()=>parseRevisions('P01 only'),/Revision line/);
assert.equal(pdfText('hello\u0000🌳'), 'hello ?');
const views=Array.from({length:8},(_,i)=>({title:'View '+i,width:1200,height:800}));
for(const format of Object.keys(SHEET_SIZES))for(const orientation of ['portrait','landscape'])for(const template of ['client','portfolio','review']){
  const box=sheetMetrics(format,orientation).content,pages=viewLayouts(box,views,template);
  assert.equal(pages.flat().length,8);
  for(const {slot} of pages.flat()){
    assert.ok(slot.x>=box.x&&slot.y>=box.y&&slot.x+slot.w<=box.x+box.w+.001&&slot.y+slot.h<=box.y+box.h+.001);
    const fit=imageFit(1200,800,{...slot,h:slot.h-24});assert.ok(Math.abs(fit.w/fit.h-1.5)<1e-6);
  }
}
const fakeSchedule={elements:5,covered:3,unresolved:1,unsupported:0,typeExcluded:3,counts:[{storey:'Ground',storeyId:1,type:'IfcWall',count:5}],totals:[{storey:'Ground',storeyId:1,type:'IfcWall',set:'Qto_WallBaseQuantities',name:'NetSideArea',method:'Model',total:10,unit:'m²',covered:2,count:5,status:'Partial coverage'},{storey:'Ground',storeyId:1,type:'IfcWall',set:'Qto_WallBaseQuantities',name:'GrossVolume',total:null,unit:'m³',covered:1,count:5,status:'Unresolved'}]};
const snapshot=snapshotSchedule(fakeSchedule,'test.ifc','All elements');
assert.equal(snapshot.rows.length,3);assert.equal(snapshot.rows[1].value,'10 m²');assert.equal(snapshot.rows[2].value,'Not summed');assert.equal(snapshot.covered,3);
assert.equal(snapshotSchedule({...fakeSchedule,counts:Array(130).fill(fakeSchedule.counts[0])},'test.ifc','All').omitted,12);
const blob=new Blob([new Uint8Array([1])],{type:'image/png'});validateView({blob,width:1,height:1},[]);assert.throws(()=>validateView({blob,width:5000,height:5000},[]),/budget/);assert.throws(()=>validateView({blob,width:1,height:1},Array(SHEET_LIMITS.views).fill({blob})),/budget/);
const config={format:'A3',orientation:'landscape',template:'client',planScale:'100',project:'Original test home',subtitle:'Concept review',drawing:'AS',revision:'P01',author:'Tester',date:'2026-12-31',status:'Concept',revisionLog:'P01 | 2026-12-31 | Initial concept'};
assert.equal(prepareSheets(config,{plan,views:[],schedule:snapshot}).pages.length,3);
for(const format of Object.keys(SHEET_SIZES))for(const orientation of ['portrait','landscape']){
  const c={...config,format,orientation,planScale:'fit'},{doc,pages}=await buildSheetDocument(jsPDF,c,{plan,views:[],schedule:snapshot});
  const [w,h]=pageSize(format,orientation);assert.ok(Math.abs(doc.internal.pageSize.getWidth()-w)<.001);assert.ok(Math.abs(doc.internal.pageSize.getHeight()-h)<.001);assert.equal(pages,3);
  const pdf=doc.output('arraybuffer');assert.ok(new Uint8Array(pdf).slice(0,4).every((n,i)=>n===[37,80,68,70][i]));
}
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
for(const id of ['btnSheetOpen','btnSheetCapture3D','btnIFCAddSheetView','btnIFCAddSheetSchedule','sheetDialog','sheetFormat','sheetOrientation','sheetTemplate','sheetPlanScale','btnSheetAddPlan','btnSheetPDF'])assert.ok(html.includes(`id="${id}"`));
console.log('Sheet tests passed: ISO page sizes, immutable geometry/opening gaps, exact scale and fit rejection, view layouts, bounded summaries, revisions and real PDF generation.');
