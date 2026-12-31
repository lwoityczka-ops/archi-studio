import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import * as W from 'web-ifc';
import {buildIFC} from '../js/bim.js';
import {stableIFCGuid} from '../js/ifc-identity.js';
import {extractIFCGeometry,IFC_LIMITS} from '../js/ifc-geometry.js';
import {triangleDistance2,prepareClashMeshes,screenClashes,CLASH_LIMITS} from '../js/ifc-clash-geometry.js';
import {linkFinding,pairCanCapture,makeClashIssue,modifyClashIssue,backupClashIssues,restoreClashIssues,clashCSV,exportClashBCF,importedTopic,matchesImported} from '../js/ifc-clash-issues.js';
import {inspectBCFZip} from '../js/ifc-bcf-import.js';
const near=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`);
const t=[[0,0,0],[2,0,0],[0,2,0]];
near(triangleDistance2(t,[[.5,.5,-1],[.5,.5,1],[2,2,1]]),0); // transverse face-through-edge
near(triangleDistance2(t,[[.1,.1,0],[1,0,0],[0,1,0]]),0); // coplanar containment
near(triangleDistance2(t,[[0,0,.075],[2,0,.075],[0,2,.075]]),.075**2);
near(triangleDistance2(t,[[3,0,0],[4,0,0],[3,1,0]]),1);
near(triangleDistance2(t,[[2,0,0],[3,1,0],[2,1,0]]),0);
near(triangleDistance2(t,[[0,0,1],[0,0,1],[0,0,1]]),1);
const lineage='0123456789abcdef12345678',g=id=>stableIFCGuid(lineage,1,id);
const model={ifcLineage:lineage,projectName:'Synthetic clash fixture',wallHeight:2.7,wallThickness:.2,matWalls:'brick',walls:[
 {id:1,x1:0,y1:0,x2:4,y2:0},
 {id:2,x1:2,y1:-1,x2:2,y2:1},
 {id:3,x1:0,y1:.25,x2:1,y2:.25},
 {id:4,x1:0,y1:1,x2:1,y2:1},
 {id:5,x1:10,y1:0,x2:14,y2:4},
 {id:6,x1:10,y1:.5,x2:14,y2:4.5}
],doors:[],windows:[]};
const input=buildIFC(model,{date:new Date('2026-12-31T12:00:00Z')}),bytes=new TextEncoder().encode(input);
const api=new W.IfcAPI();await api.Init(undefined,true);
let data;
try{data=extractIFCGeometry(api,W,bytes,IFC_LIMITS,{revision:true});}finally{api.Dispose();}
const source={filename:'clash.ifc',sha256:createHash('sha256').update(bytes).digest('hex'),schema:data.report.schema};
const mesh=prepareClashMeshes(data.parts,data.report);
const run=screenClashes(mesh,{clearanceMm:100});run.source=source;
const find=(a,b,r=run)=>r.findings.find(f=>[f.a.guid,f.b.guid].includes(g(a))&&[f.a.guid,f.b.guid].includes(g(b)));
assert.equal(run.coverage.complete,true);
assert.equal(find(1,2).kind,'surface contact / intersection');assert.equal(find(1,2).distanceMm,0);
assert.equal(find(1,3).kind,'surface clearance candidate');near(find(1,3).distanceMm,50,.01);
assert.equal(find(1,4),undefined);assert.equal(find(5,6),undefined); // overlapping rotated bounds, disjoint surfaces >100 mm
assert.equal(run.findings.length,2);
assert.equal(find(1,3,screenClashes(mesh,{clearanceMm:30})),undefined);
assert.equal(screenClashes(mesh,{clearanceMm:100,classA:mesh.elements[0].type,classB:mesh.elements[0].type}).findings.length,2);
assert.throws(()=>screenClashes(mesh,{classA:'Nonexistent'}));assert.throws(()=>screenClashes(mesh,{clearanceMm:0}));
assert.equal(screenClashes(mesh,{clearanceMm:100},{...CLASH_LIMITS,nodeChecks:0}).coverage.complete,false);
assert.equal(screenClashes(mesh,{clearanceMm:100},{...CLASH_LIMITS,findings:1}).coverage.complete,false);
assert.throws(()=>prepareClashMeshes(data.parts,data.report,{...CLASH_LIMITS,triangles:1}));
// Nested surface meshes are not mislabeled as solid overlap; degenerate
// triangles are counted and prevent a complete-coverage assertion.
const cube=(id,min,max)=>({element:{id,type:'IfcWall',guid:g(id),name:'Cube '+id},matrix:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],positions:Float32Array.from([[min,min,min],[max,min,min],[max,max,min],[min,max,min],[min,min,max],[max,min,max],[max,max,max],[min,max,max]].flat()),indices:Uint32Array.from([0,1,2,0,2,3,4,6,5,4,7,6,0,4,5,0,5,1,1,5,6,1,6,2,2,6,7,2,7,3,3,7,4,3,4,0])});
const cubes=[cube(20,0,4),cube(21,1,2)],cubeMeta={bounds:{min:[0,0,0],max:[4,4,4]},vertices:16,triangles:24};
const contained=screenClashes(prepareClashMeshes(cubes,cubeMeta),{clearanceMm:100});
assert.equal(contained.findings.length,1);assert.equal(contained.findings[0].kind,'possible containment (bounds only)');assert.equal(contained.findings[0].distanceMm,null);
const deg={...cubes[0],indices:Uint32Array.from([...cubes[0].indices,0,0,0])};
const degenerate=screenClashes(prepareClashMeshes([deg,cubes[1]],{...cubeMeta,triangles:25}),{clearanceMm:100});
assert.equal(degenerate.coverage.degenerateTriangles,1);assert.equal(degenerate.coverage.complete,false);

// Same physical placement translated by a large origin: local double precision.
const translated={...data.report,bounds:{min:data.report.bounds.min.map(n=>n+1e6),max:data.report.bounds.max.map(n=>n+1e6)}};
const moved=data.parts.map(p=>({...p,matrix:p.matrix.map((n,i)=>i>=12&&i<=14?n+1e6:n)}));
near(find(1,3,screenClashes(prepareClashMeshes(moved,translated),{clearanceMm:100})).distanceMm,50,.01);
const elements=new Map(data.parts.map(p=>[p.element.id,{...p.element,uniqueGuid:true}]));
const pair=linkFinding(find(1,2),source,elements,100);
assert.ok(pairCanCapture(pair));
const fields={title:'Check crossing',author:'Reviewer',assignee:'=unsafe',notes:'<review>',priority:'High',status:'Open'};
const i=makeClashIssue(fields,pair);
const edited=modifyClashIssue(i,{...fields,status:'Resolved'});assert.deepEqual(edited.pair,i.pair);
const incoming=importedTopic({guid:crypto.randomUUID(),title:'External',author:'QA',created:'2026-12-31T00:00:00Z',status:'NeedsWork',requestedIds:[pair.a.guid,pair.b.guid]});
assert.ok(matchesImported(incoming,pair));assert.equal(incoming.pair,null);assert.equal(incoming.originalStatus,'NeedsWork');
const linked=makeClashIssue(fields,pair,null,incoming);assert.equal(linked.guid,incoming.guid);
const b=backupClashIssues(source,[edited,incoming,linked].slice(0,2));const restored=restoreClashIssues(b,source,elements);assert.deepEqual(restored,[edited,incoming]);
assert.throws(()=>restoreClashIssues(b,{...source,sha256:'0'.repeat(64)},elements));
const tampered=JSON.parse(b);tampered.issues[0].pair.a.stepId=999999;assert.throws(()=>restoreClashIssues(JSON.stringify(tampered),source,elements));
assert.throws(()=>exportClashBCF(source,[edited]));assert.throws(()=>inspectBCFZip(new Uint8Array(32)));
const formula=structuredClone(run);formula.findings[0].a.name='=1+1';assert.ok(clashCSV(formula).includes("'=1+1"));
const arg=process.argv.indexOf('--fixtures');if(arg>=0){const dir=process.argv[arg+1];mkdirSync(dir,{recursive:true});writeFileSync(join(dir,'clash.ifc'),input);writeFileSync(join(dir,'findings.json'),JSON.stringify(run,null,2));}
for(const id of ['btnIFCClashReview','ifcClashDialog','btnIFCClashRun','btnIFCClashBackup','ifcClashImport'])assert.ok(readFileSync(new URL('../index.html',import.meta.url),'utf8').includes('id="'+id+'"'));
console.log('PASS: analytic triangle intersections, coplanar and gap distances; actual WASM crossing/50 mm gap, rotated bounds false positive rejected, budget stops, translated source, backup identity and CSV.');
