import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blankSpaces,saveSpace,removeSpace,rebindSpaces,spaceStatus,normalizeSpaces,spaceSchedule,spaceSVG,spaceCSV,validateSpaces} from '../js/bim-space-authoring.js';
import {buildIFC} from '../js/bim.js';
import {extractIFCSpaceInventory} from '../js/ifc-space-inventory.js';
import * as W from 'web-ifc';
const base=()=>({ifcLineage:'123456789abcdef012345678',projectName:'Space test',wallHeight:3,wallThickness:.2,walls:[[0,0,10,0],[10,0,10,8],[10,8,0,8],[0,8,0,0],[5,0,5,8]].map(([x1,y1,x2,y2],i)=>({id:i+1,x1,y1,x2,y2})),doors:[],windows:[]});
const a={code:'A01',name:'Consultation',x:.1,y:.1,width:4.8,length:7.8,height:3,reviewed:true,netArea:true};
const b={...a,code:'A02',name:'Waiting',x:5.1,netArea:false};
const fixture=()=>{const p=base();p.bimSpaces=saveSpace(p,saveSpace(p,blankSpaces(),a),b);return p;};
test('authored quantities and opt-in legacy preservation',()=>{
 const p=fixture(),s=spaceSchedule(p,p.bimSpaces);assert.equal(s[0].footprintArea,37.44);assert.equal(s[0].netFloorArea,37.44);assert.equal(s[1].netFloorArea,null);
 const date=new Date('2026-12-31T00:00:00Z');assert.equal(buildIFC(p,{date}),buildIFC(base(),{date}));
 assert.match(spaceCSV(p,p.bimSpaces),/37.44/);assert.match(spaceSVG(p,p.bimSpaces),/<svg/);
});
test('reject overlap, wall crossing, exterior, duplicate codes, provisional units and excessive height',()=>{
 const p=fixture(),s=p.bimSpaces;
 for(const [x,pattern] of [[{...a,code:'A03'},/overlap/],[{...a,code:'A03',x:4.9,width:1},/wall/],[{...a,code:'A03',x:-.5},/bounds/],[{...b,code:'a01'},/code/],[{...a,code:'A03',height:4},/height/]])assert.throws(()=>saveSpace(p,s,x),pattern);
 assert.throws(()=>saveSpace({...p,importMeta:{unitAssumed:true}},blankSpaces(),a),/units/);
});
test('source changes stale, rebind clears flags, removed identities never reused',()=>{
 const p=fixture(),s=p.bimSpaces;assert.deepEqual(normalizeSpaces(s),s);
 p.wallHeight=3.2;assert.equal(spaceStatus(p,s),'stale');assert.throws(()=>buildIFC(p,{includeSpaces:true}),/source/);
 let r=rebindSpaces(p,s);assert.equal(spaceStatus(p,r),'review');assert.ok(r.spaces.every(x=>!x.reviewed&&!x.netArea));
 r=removeSpace(r,1);r=saveSpace(p,r,a);assert.equal(r.spaces.at(-1).id,3);assert.throws(()=>validateSpaces(p,r,{requireReview:true}),/review/i);
});
test('rotated wall envelope is screened, near but noncrossing space is valid',()=>{
 const p=base();p.walls.push({id:6,x1:1,y1:1,x2:4,y2:4});
 assert.throws(()=>saveSpace(p,blankSpaces(),{...a,x:2,y:2,width:1,length:1}),/wall/);
 assert.doesNotThrow(()=>saveSpace(p,blankSpaces(),{...a,x:1,y:3,width:.5,length:.5}));
});
test('actual web-ifc read-back: hierarchy, representation, occurrence quantities, missing net area',async()=>{
 const p=fixture(),api=new W.IfcAPI();await api.Init(undefined,true);
 const text=buildIFC(p,{includeSpaces:true});let i;
 try{i=extractIFCSpaceInventory(api,W,new TextEncoder().encode(text));}finally{api.Dispose();}
 assert.equal(i.spaces.length,2);const first=i.spaces.find(x=>x.name==='A01'),second=i.spaces.find(x=>x.name==='A02');
 assert.equal(first.longName,'Consultation');assert.equal(first.storeyName,'Ground floor');assert.equal(first.represented,true);assert.equal(first.netArea.value,37.44);assert.match(first.netArea.quantity.method,/concept/i);
 assert.equal(second.netArea.status,'missing');assert.notEqual(first.guid,second.guid);
});
test('persistent GUIDs across order and edits, strict saved state, escaped vector and spreadsheet text',()=>{
 const p=fixture(),date=new Date('2026-12-31T00:00:00Z');
 const ids=t=>Object.fromEntries([...t.matchAll(/=IFCSPACE\('([^']+)',\$,'([^']+)'/g)].map(m=>[m[2],m[1]]));
 const old=ids(buildIFC(p,{date,includeSpaces:true}));p.bimSpaces.spaces.reverse();
 assert.deepEqual(ids(buildIFC(p,{date,includeSpaces:true})),old);
 p.bimSpaces=saveSpace(p,p.bimSpaces,{...a,name:'=Formula <script>&'},1);
 assert.deepEqual(ids(buildIFC(p,{date,includeSpaces:true})),old);
 assert.match(spaceCSV(p,p.bimSpaces),/"'=Formula/);assert.doesNotMatch(spaceSVG(p,p.bimSpaces),/<script>/);
 assert.equal(normalizeSpaces({...p.bimSpaces,next:1}).spaces.length,0);
 const q=structuredClone(p);q.bimSpaces.spaces[0].netArea=true;q.bimSpaces.spaces[0].reviewed=false;
 assert.throws(()=>buildIFC(q,{includeSpaces:true}),/review/i);
});
test('QA separately binds opt-in authored IFC receipts, partial net-area review and stale edits',async()=>{
 const {qaBinding,createQARegistry,buildProjectQA}=await import('../js/project-qa.js');
 const p=fixture(),reg=createQARegistry(),file=new Blob([buildIFC(p,{includeSpaces:true})]);
 await reg.begin('ifcSpaces',()=>qaBinding(p,'ifcSpaces'))(file,'spaces.ifc');
 await reg.verifyFile(file);
 let q=await buildProjectQA(p,null,reg);
 const receipt=(key)=>q.receipts.find(r=>r.kind===key),check=()=>q.checks.find(r=>r.id==='authored-spaces');
 assert.equal(receipt('ifcSpaces').state,'current');assert.equal(receipt('ifcSpaces').verified,true);assert.equal(receipt('ifc').state,'missing');assert.equal(check().state,'review');assert.equal(check().metrics.netAreaConfirmed,1);
 p.bimSpaces=saveSpace(p,p.bimSpaces,{...b,netArea:true},2);q=await buildProjectQA(p,null,reg);
 assert.equal(receipt('ifcSpaces').state,'stale');assert.equal(check().state,'current');
});
test('rendered solid geometry read back from actual IFC, world transform and dimensions',async()=>{
 const p=fixture(),api=new W.IfcAPI();await api.Init(undefined,true);let model;
 try{
  model=api.OpenModel(new TextEncoder().encode(buildIFC(p,{includeSpaces:true})),{COORDINATE_TO_ORIGIN:false});
  const ids=api.GetLineIDsWithType(model,W.IFCSPACE);assert.equal(ids.size(),2);
  for(let n=0;n<ids.size();n++){
   const id=ids.get(n),line=api.GetLine(model,id),r=p.bimSpaces.spaces.find(x=>x.code===line.Name.value),mesh=api.GetFlatMesh(model,id);
   assert.ok(mesh.geometries.size()>0);
   const mins=[Infinity,Infinity,Infinity],maxs=[-Infinity,-Infinity,-Infinity];
   for(let j=0;j<mesh.geometries.size();j++){
    const pg=mesh.geometries.get(j),g=api.GetGeometry(model,pg.geometryExpressID),v=api.GetVertexArray(g.GetVertexData(),g.GetVertexDataSize()),m=pg.flatTransformation;
    for(let k=0;k<v.length;k+=6){const [x,y,z]=[v[k],v[k+1],v[k+2]];const at=[m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]];for(let d=0;d<3;d++){mins[d]=Math.min(mins[d],at[d]);maxs[d]=Math.max(maxs[d],at[d]);}}
    g.delete();
   }
   // web-ifc renderer uses Y-up (IFC Y converts to negative renderer Z).
   const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-5,JSON.stringify({x,y,mins,maxs,code:r.code}));
   near(mins[0],r.x);near(maxs[0],r.x+r.width);near(mins[1],0);near(maxs[1],r.height);near(mins[2],r.y);near(maxs[2],r.y+r.length);
  }
 }finally{if(model!==undefined)api.CloseModel(model);api.Dispose();}
});
