import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {captureTechnical,technicalStatus,technicalDXF,technicalBinding,technicalPlacement} from '../js/technical-drawings.js';
import {prepareSheets,buildSheetDocument} from '../js/sheet-pdf.js';
const {jsPDF}=createRequire(import.meta.url)('../lib/jspdf/jspdf.umd.min.js');
export const fixture=()=>({projectName:'Technical test pavilion',wallHeight:3,wallThickness:.2,matWalls:'white',matFloor:'oak',walls:[
 {id:1,x1:0,y1:0,x2:8,y2:0},{id:2,x1:8,y1:0,x2:8,y2:5},{id:3,x1:8,y1:5,x2:0,y2:5},{id:4,x1:0,y1:5,x2:0,y2:0}
],doors:[{id:5,wallId:1,t:.25,width:1,height:2.1}],windows:[{id:6,wallId:1,t:.65,width:2,sill:.8,height:1.4}],rooms:[],elevations:[]});
const face=(v,u,z)=>v.faces.find(f=>u>f.u0+1e-8&&u<f.u1-1e-8&&z>f.z0+1e-8&&z<f.z1-1e-8);
const cfg={format:'A3',orientation:'landscape',template:'client',planScale:'100',project:'Test',drawing:'T',revision:'P01',status:'Concept',revisionLog:''};
test('elevation uses real shell extent, opaque wall occlusion and visible schematic glazing',()=>{
 const p=fixture(),before=JSON.stringify(p),d=captureTechnical(p,{kind:'elevation',direction:'minY'});
 assert.equal(JSON.stringify(p),before);assert.deepEqual(d.bounds,{min:[-2,-.1],max:[10,3.05]});
 assert.equal(face(d,4,.4).role,'wall');assert.equal(face(d,5.2,1.5).role,'glazing');
 assert.equal(face(d,2,1).role,'wall'); // open front door looks at rear wall
 assert.equal(face(d,2,1).wallId,3);assert.equal(face(d,4,.4).wallId,1);
 const back=captureTechnical(p,{kind:'elevation',direction:'maxY'});assert.deepEqual(back.bounds,{min:[-10,-.1],max:[2,3.05]});assert.equal(face(back,-5.2,1.5).wallId,3);
});
test('cut through opening host excludes the void, retains roof/floor, true cut not behind',()=>{
 const p=fixture(),v=captureTechnical(p,{kind:'section',direction:'maxX',cut:2});
 assert.equal(face(v,0,1),undefined);assert.equal(face(v,0,2.5).role,'wall');assert.equal(face(v,5,1).role,'wall');
 assert.equal(face(v,2.5,1),undefined);assert.equal(face(v,2.5,3.025).role,'ceiling');
 assert.throws(()=>captureTechnical(p,{kind:'section',direction:'maxX',cut:100}),/cut/i);
});
test('diagonal wall intersection is analytic, no tangent plane or source mutation',()=>{
 const p={...fixture(),walls:[{id:1,x1:0,y1:0,x2:4,y2:4}],doors:[],windows:[]};
 const v=captureTechnical(p,{kind:'section',direction:'maxX',cut:2});
 const f=face(v,2,1);assert.ok(f);assert.ok(Math.abs(f.u1-f.u0-Math.SQRT2*.2)<1e-7);
});
test('source change stale; scale is physical, assumed units refuse fixed scale and metre DXF',()=>{
 const p=fixture(),d=captureTechnical(p,{kind:'elevation',direction:'minY'});
 assert.equal(technicalStatus(p,d),'current');assert.equal(technicalBinding(p),d.binding);
 assert.equal(technicalStatus({...p,wallHeight:3.1},d),'changed');
 assert.equal(technicalPlacement(d,{x:0,y:0,w:200,h:100},'100').factor,10);
 assert.throws(()=>technicalPlacement(d,{x:0,y:0,w:30,h:30},'50'),/fit/i);
 const assumed=captureTechnical({...p,importMeta:{unitAssumed:true}},{kind:'elevation',direction:'minY'});
 assert.throws(()=>technicalPlacement(assumed,{x:0,y:0,w:200,h:100},'100'),/assumed/i);assert.throws(()=>technicalDXF(assumed),/assumed/i);
 const dxf=technicalDXF(d);assert.match(dxf,/\$INSUNITS\n70\n6/);assert.match(dxf,/\nLINE\n/);
});
test('true vector technical pages integrate with sheet composer; ordinary sheets retained',async()=>{
 const p=fixture(),d=captureTechnical(p,{kind:'section',direction:'maxX',cut:2});
 const data={plan:null,views:[],schedule:null,technical:[d]};
 assert.equal(prepareSheets(cfg,data).pages[0].kind,'technical');
 const {doc,pages}=await buildSheetDocument(jsPDF,cfg,data);assert.equal(pages,1);assert.ok(doc.output('arraybuffer').byteLength>4000);
});
test('crossing projected depth functions swap visible wall and tangencies are not cuts',()=>{
 const p={...fixture(),walls:[{id:1,x1:0,y1:0,x2:6,y2:6},{id:2,x1:0,y1:6,x2:6,y2:0}],doors:[],windows:[]};
 const v=captureTechnical(p,{kind:'elevation',direction:'minY'});
 assert.equal(face(v,1,1).wallId,1);assert.equal(face(v,5,1).wallId,2);
 assert.ok(v.edges.some(e=>Math.abs(e.a[0]-3)<1e-7&&Math.abs(e.b[0]-3)<1e-7));
 const straight={...p,walls:[{id:1,x1:0,y1:0,x2:6,y2:0}]};
 const tangent=captureTechnical(straight,{kind:'section',direction:'minY',cut:.1});
 assert.ok(tangent.faces.every(f=>f.role!=='wall'));
});
test('matched plan locator references and fixed-scale rejection across pages',async()=>{
 const {snapshotPlan}=await import('../js/sheet-model.js');
 const p=fixture(),d=captureTechnical(p,{kind:'section',direction:'maxX',cut:2}),plan=snapshotPlan(p);
 const assets={plan,planBinding:technicalBinding(p),views:[],schedule:null,technical:[d]};
 const {pages}=prepareSheets(cfg,assets);assert.equal(pages[0].sections[0].ref,'S01');assert.match(pages[1].title,/S01/);
 assert.throws(()=>prepareSheets(cfg,{...assets,planBinding:'changed'}),/matching source/);
 const {doc}=await buildSheetDocument(jsPDF,{...cfg,format:'A4',orientation:'portrait',planScale:'200'},assets);
 assert.equal(doc.internal.getNumberOfPages(),2);
 assert.throws(()=>prepareSheets({...cfg,format:'A4',orientation:'portrait',planScale:'50'},assets),/fit/i);
});
