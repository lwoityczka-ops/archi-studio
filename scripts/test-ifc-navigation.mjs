import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as W from 'web-ifc';
import { extractIFCGeometry } from '../js/ifc-geometry.js';
import { storeyResolver, readIFCSpatial, elementVisible } from '../js/ifc-spatial.js';
const parents=new Map([[2,new Set([1])],[3,new Set([2])],[4,new Set([3,9])],[5,new Set([6])],[6,new Set([5])],[7,new Set([99])],[8,new Set([9])]]);
const resolve=storeyResolver([{id:1},{id:9}],parents);
assert.equal(resolve(1),1);assert.equal(resolve(3),1);assert.equal(resolve(4),null);assert.equal(resolve(5),null);assert.equal(resolve(7),null);assert.equal(resolve(8),9);
const limited=storeyResolver([{id:1}],parents,2);assert.equal(limited(3),null);assert.equal(limited(2),1);assert.equal(limited(3),null);
const api=new W.IfcAPI();await api.Init(undefined,true);
const bytes=new Uint8Array(readFileSync(new URL('../examples/openbim-navigation.ifc',import.meta.url)));
try{
  const r=extractIFCGeometry(api,W,bytes), elems=[...new Map(r.parts.map(p=>[p.element.id,p.element])).values()];
  assert.equal(r.report.renderedElements,5);assert.equal(r.report.missingRepresentedElements,0);assert.equal(r.report.unassignedElements,1);
  const g=r.report.storeys.find(s=>s.name==='Ground'), u=r.report.storeys.find(s=>s.name==='Upper');
  assert.equal(g.renderedElements,1);assert.equal(u.renderedElements,3);
  assert.equal(elems.find(e=>e.name==='Assembly member').storeyId,u.id);assert.equal(elems.find(e=>e.name==='Space column').storeyId,u.id);
  assert.equal(elems.find(e=>e.name==='Site wall').storeyId,null);
  const state={storey:'all',type:'all',hidden:new Set(),isolated:null};
  const visible=()=>elems.filter(e=>elementVisible(e,state));
  assert.equal(visible().length,5);state.storey=String(u.id);assert.equal(visible().length,3);state.type='IfcWall';assert.equal(visible().length,1);
  const selected=visible()[0];state.isolated=selected.id;assert.equal(visible().length,1);state.hidden.add(selected.id);assert.equal(visible().length,0);
  state.isolated=null;state.type='all';state.storey='unassigned';assert.equal(visible()[0].name,'Site wall');
  state.hidden.clear();state.storey='all';assert.equal(visible().length,5);
  const model=api.OpenModel(bytes);try{assert.throws(()=>readIFCSpatial(api,model,W,{edges:1,depth:256}),/relationship budget/);}finally{api.CloseModel(model);}
  assert.equal(extractIFCGeometry(api,W,bytes).report.renderedElements,5);
}finally{api.Dispose();}
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'), ui=readFileSync(new URL('../js/ifc-viewer.js',import.meta.url),'utf8');
for(const id of ['ifcStoreySelect','ifcClassSelect','btnIFCHide','btnIFCIsolate','btnIFCResetVisibility','ifcVisibleCount']){
  assert.ok(html.includes(`id="${id}"`));assert.ok(ui.includes(`$('${id}')`));
}
assert.match(ui,/intersectObjects\(this.meshes.filter\(m=>m.visible\)/);
console.log('IFC navigation tests passed: spatial containment, inherited space/assembly, unassigned, malformed graph, visibility, budget, cleanup, controls.');
