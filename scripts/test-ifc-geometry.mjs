import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as W from 'web-ifc';
import {buildIFC} from '../js/bim.js';
import {extractIFCGeometry,checkIFCBytes,transformedPoint,IFC_LIMITS} from '../js/ifc-geometry.js';
const api=new W.IfcAPI();await api.Init(undefined,true);
const bytes=name=>new Uint8Array(readFileSync(new URL(`../examples/${name}`,import.meta.url)));
const near=(a,b,tol=1e-5)=>assert.ok(Math.abs(a-b)<tol,`${a} differs from ${b}`);
function volume(parts) {
  let sum=0;
  for(const p of parts){
    const pt=i=>transformedPoint(p.matrix,...p.positions.subarray(i*3,i*3+3));
    for(let j=0;j<p.indices.length;j+=3){const [a,b,c]=[pt(p.indices[j]),pt(p.indices[j+1]),pt(p.indices[j+2])];sum+=(a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;}
  }
  return Math.abs(sum);
}
try{
  for(const file of ['openbim-concept.ifc','openbim-millimetres.ifc']){
    const r=extractIFCGeometry(api,W,bytes(file));assert.equal(r.report.schema,'IFC4');assert.equal(r.report.renderedElements,4);assert.equal(r.report.missingRepresentedElements,0);assert.equal(r.report.units,'metres');
    const size=r.report.bounds.max.map((v,i)=>v-r.report.bounds.min[i]);[6.1,2.7,4.1].forEach((v,i)=>near(size[i],v));
    for(const [name,expected] of [['Wall 1',2.82],['Wall 2',1.896],['door 3',.0945],['window 4',.033]]){
      const parts=r.parts.filter(p=>p.element.name===name);assert.ok(parts.length);assert.ok(parts[0].element.guid);near(volume(parts),expected);
    }
    // Wall volume is reduced by each hosted void; confirms actual booleans, not solid proxy boxes.
    console.log(file,r.report.renderedElements,'elements',r.report.triangles,'triangles');
  }
  const angle=Math.PI/4,p={projectName:'Angled test',wallHeight:3,wallThickness:.2,walls:[{id:1,x1:3,y1:4,x2:3+5*Math.cos(angle),y2:4+5*Math.sin(angle)}],doors:[{id:2,wallId:1,t:.5,width:.9,height:2.1}],windows:[]};
  const r=extractIFCGeometry(api,W,new TextEncoder().encode(buildIFC(p)));assert.equal(r.report.renderedElements,2);near(volume(r.parts.filter(p=>p.element.type==='IfcWall')),3-.9*2.1*.2);near(r.report.bounds.max[1]-r.report.bounds.min[1],3);
  assert.throws(()=>checkIFCBytes(new TextEncoder().encode('RVT nonsense')),/STEP/);
  assert.throws(()=>checkIFCBytes(new Uint8Array(IFC_LIMITS.bytes+1)),/16 MiB/);
  assert.throws(()=>extractIFCGeometry(api,W,bytes('openbim-concept.ifc'),{...IFC_LIMITS,parts:1}),/mesh budget/);
  assert.throws(()=>extractIFCGeometry(api,W,bytes('openbim-concept.ifc'),{...IFC_LIMITS,records:1}),/entity budget/);
  // Still succeeds after failed import: engine/model handles were cleaned up.
  assert.equal(extractIFCGeometry(api,W,bytes('openbim-concept.ifc')).report.renderedElements,4);
}finally{api.Dispose();}
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'), ui=readFileSync(new URL('../js/ifc-viewer.js',import.meta.url),'utf8');
for(const id of ['btnImportIFCGeometry','fileIFCGeometry','ifcGeometryDialog','ifcGeometryHost','ifcGeometryStatus','btnIFCCancel','btnIFCCloseGeometry','btnIFCFit','ifcElementSelect','ifcElementDetails']){assert.ok(html.includes(`id="${id}"`));assert.ok(ui.includes(`$('${id}')`));}
assert.match(ui,/worker\?\.terminate\(\)/);assert.match(ui,/IFC_LIMITS\.timeoutMs/);
console.log('Native IFC geometry tests passed: real mesh volumes including openings, mm and m scaling, rotated placement, budgets, cleanup and UI wiring.');
