import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parseNativeDXF,buildNativeDXF,validateNativeReference,nativeBounds,nativeSnapPoints,nativeEdges,traceNativePath,nativeViewportTransform} from '../js/native-cad.js';

const dxf=(entities,units=4)=>[0,'SECTION',2,'HEADER',9,'$INSUNITS',70,units,0,'ENDSEC',0,'SECTION',2,'ENTITIES',...entities.flat(),0,'ENDSEC',0,'EOF'].join('\n')+'\n';
const fixture=()=>dxf([
 [0,'LINE',5,'A1',8,'WALL REF',10,1000000000,20,2000000000,11,1000004000,21,2000000000],
 [0,'ARC',5,'A2',8,'CURVES',10,1000002000,20,2000000000,40,2000,50,0,51,180],
 [0,'CIRCLE',5,'A3',8,'CURVES',10,1000002000,20,2000000000,40,1000],
 [0,'LWPOLYLINE',5,'A4',8,'CURVES',90,2,70,1,10,1000000000,20,2000000000,42,1,10,1000004000,20,2000000000,42,-1],
 [0,'TEXT',5,'A5',8,'NOTES',10,0,20,0,1,'ignored'],
 [0,'LINE',5,'A6',8,'BAD',10,0,20,0,30,10,11,1,21,1,31,10],
 [0,'CIRCLE',5,'A7',8,'BAD',10,0,20,0,40,2,210,0,220,1,230,0]
]);
const options={name:'reference.dxf',fingerprint:'a'.repeat(64)};
const near=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
test('metric source frame, analytic curves, two-vertex closing edge and loss inventory',()=>{
 const r=parseNativeDXF(fixture(),options);
 assert.equal(r.unit,'mm'); assert.deepEqual(r.origin,[1e9,2e9]); assert.equal(r.entities.length,4);
 assert.deepEqual(r.entities[0].a,[0,0]); assert.deepEqual(r.entities[0].b,[4,0]);
 assert.equal(r.entities[0].handle,'A1'); assert.equal(r.entities[0].layer,'WALL REF');
 assert.equal(r.entities[1].radius,2); near(r.entities[1].sweep,Math.PI);
 const edges=nativeEdges(r.entities[3]); assert.equal(edges.length,2); near(edges[0].sweep,Math.PI); near(edges[1].sweep,-Math.PI);
 assert.equal(r.omissions.length,3); assert.ok(r.omissions.some(e=>e.handle==='A5'));
 assert.deepEqual(nativeBounds(r),{minX:0,minY:-2,maxX:4,maxY:2});
 assert.deepEqual(validateNativeReference(JSON.parse(JSON.stringify(r))),r);
});
test('reflected planar OCS preserves WCS endpoints and reverses sweep',()=>{
 const r=parseNativeDXF(dxf([[0,'ARC',8,'A',10,10,20,20,40,5,50,0,51,90,210,0,220,0,230,-1]],6),options);
 const a=r.entities[0]; near(a.sweep,-Math.PI/2);
 assert.deepEqual(r.origin,[-10,20]); near(nativeBounds(r).minX,-5); near(nativeBounds(r).maxY,5);
});
test('reference units must be confirmed, invalid structures and unsupported entities fail safely',()=>{
 assert.throws(()=>parseNativeDXF(dxf([[0,'LINE',10,0,20,0,11,4,21,0]],0),options),/unit/i);
 assert.equal(parseNativeDXF(dxf([[0,'LINE',10,0,20,0,11,4,21,0]],0),{...options,unitOverride:'m'}).unit,'m');
 assert.throws(()=>parseNativeDXF('AutoCAD Binary DXF',options),/ASCII/i);
 assert.throws(()=>parseNativeDXF(dxf([[0,'LWPOLYLINE',90,2,10,0,20,0,40,2,10,1,20,0]],6),options),/supported/i);
 assert.throws(()=>parseNativeDXF(dxf([[0,'LINE',10,'1garbage',20,0,11,4,21,0]],6),options),/supported/i);
 const r=parseNativeDXF(fixture(),options); r.entities[0].b=[Infinity,0]; assert.throws(()=>validateNativeReference(r));
});
test('native output has source-frame group values and native entity types, not tessellated walls',()=>{
 const r=parseNativeDXF(fixture(),options); const output=buildNativeDXF(r);
 const rows=output.trimEnd().split('\n'); const groups=[]; for(let i=0;i<rows.length;i+=2)groups.push([+rows[i],rows[i+1]]);
 const entityStart=groups.findIndex(([c,v])=>c===2&&v==='ENTITIES');
 const actual=groups.slice(entityStart+1).filter(([c,v])=>c===0&&v!=='ENDSEC'&&v!=='EOF').map(([,v])=>v);
 assert.deepEqual(actual,['LINE','ARC','CIRCLE','LWPOLYLINE']);
 assert.ok(groups.some(([c,v])=>c===10&&Number(v)===1e9));
 assert.ok(groups.some(([c,v])=>c===42&&Number(v)===-1));
 const back=parseNativeDXF(output,options); assert.deepEqual(nativeBounds(back),nativeBounds(r)); assert.deepEqual(back.entities[3].vertices,r.entities[3].vertices);
 assert.ok(nativeSnapPoints(r).some(p=>p[0]===3&&p[1]===0));
});

test('native Canvas path retains arcs, separate subpaths and WCS y-up to screen transform',()=>{
 const r=parseNativeDXF(fixture(),options);
 const calls=[];const path={moveTo:(...args)=>calls.push(['move',...args]),lineTo:(...args)=>calls.push(['line',...args]),arc:(...args)=>calls.push(['arc',...args])};
 assert.equal(traceNativePath(path,r),path);
 const arcs=calls.filter(c=>c[0]==='arc');
 assert.equal(arcs.length,4);assert.equal(calls.filter(c=>c[0]==='line').length,1);
 assert.ok(arcs.some(c=>c.at(-1)===true),'negative sweep must be anticlockwise in Canvas path');
 assert.deepEqual(nativeViewportTransform(2,800,600,{cx:1,cy:-2,z:50}),[100,0,0,-100,700,800]);
});
test('source units, filters and omitted source identities remain explicit',()=>{
 const r=parseNativeDXF(fixture(),{...options,layerFilter:['curves']});
 assert.equal(r.entities.length,3);assert.equal(r.omissions.length,4);
 assert.ok(r.omissions.some(o=>o.handle==='A1'&&/filter/.test(o.reason)));
 for(const [unit,code,factor] of [['mm',4,.001],['m',6,1],['ft',2,.3048],['in',1,.0254],['cm',5,.01],['km',7,1000]]){
   const x=parseNativeDXF(dxf([[0,'LINE',10,0,20,0,11,1,21,0]],code),options);
   assert.equal(x.unit,unit);near(x.entities[0].b[0],factor);
 }
});
test('malformed project references, paper-space geometry and bounded entity inventory',()=>{
 const r=parseNativeDXF(fixture(),options);
 const invalid=structuredClone(r);invalid.entities[0].layer='bad\n0\nLINE';assert.throws(()=>validateNativeReference(invalid));
 const dup=structuredClone(r);dup.omissions[0].ordinal=dup.entities[0].ordinal;assert.throws(()=>validateNativeReference(dup));
 assert.throws(()=>parseNativeDXF(dxf([[0,'LINE',67,1,10,0,20,0,11,4,21,0]],6),options),/supported/i);
 assert.throws(()=>parseNativeDXF(fixture().replace('0\nEOF\n',''),options),/EOF/);
 const many=Array.from({length:10001},()=>[0,'TEXT',1,'omitted']);
 assert.throws(()=>parseNativeDXF(dxf(many,6),options),/budget/);
});
