import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildConceptShell,disposeConceptShell,validateShellProject} from '../js/concept-shell.js';
import {fixture,withExporterCanvas,parseGLB} from './textured-glb-fixture.mjs';
test('shared shell preserves dimensions, wall opening spans and all role meshes',()=>{
 const p=fixture(),before=JSON.stringify(p),s=buildConceptShell(p);
 try{
  assert.equal(s.wallGroup.children.length,12);
  assert.equal(s.detailGroup.children.filter(m=>m.material===s.glassMat).length,2);
  assert.deepEqual(s.floorMesh.position.toArray(),[4,-.05,-3]);
  assert.deepEqual(s.floorMesh.geometry.parameters,{width:12,height:.1,depth:10,widthSegments:1,heightSegments:1,depthSegments:1});
  assert.ok(Math.abs(s.ceilingMesh.position.y-2.725)<1e-8);
  assert.equal(JSON.stringify(p),before);
 }finally{disposeConceptShell(s);}
});
test('textured export refuses invalid hosts and exceeding budget',()=>{
 const p=fixture();validateShellProject(p);
 assert.throws(()=>validateShellProject({...p,walls:[...p.walls,{...p.walls[0]}]}),/duplicate/i);
 assert.throws(()=>validateShellProject({...p,doors:[{...p.doors[0],wallId:999}]}),/host/i);
 assert.throws(()=>validateShellProject({...p,windows:[{...p.windows[0],width:99}]}),/opening/i);
 assert.throws(()=>validateShellProject({...p,walls:Array(2501).fill(p.walls[0])}),/limit/i);
});
test('actual vendored GLTFExporter outputs self-contained PBR texture maps, UVs, source bounds and alpha; no project mutation',async()=>{
 const p=fixture(),before=JSON.stringify(p);
 await withExporterCanvas(async()=>{
   const {exportTexturedShellGLB}=await import('../js/textured-glb.js');const pending=exportTexturedShellGLB(p);await assert.rejects(exportTexturedShellGLB(p),/already running/);const out=await pending,{json,bin}=parseGLB(out);
   assert.equal(JSON.stringify(p),before);
   assert.equal(json.images.length,4);assert.equal(json.textures.length,4);
   const textured=json.materials.filter(m=>m.pbrMetallicRoughness?.baseColorTexture);
   assert.equal(textured.length,2);assert.ok(textured.every(m=>m.normalTexture&&m.pbrMetallicRoughness.metallicFactor===0));
   for(const m of json.images){assert.equal(m.mimeType,'image/png');assert.equal(m.uri,undefined);const b=json.bufferViews[m.bufferView];assert.deepEqual([...bin.slice(b.byteOffset,b.byteOffset+8)],[137,80,78,71,13,10,26,10]);}
   assert.ok(json.samplers.every(s=>s.wrapS===10497&&s.wrapT===10497));
   const glass=json.materials.find(m=>m.alphaMode==='BLEND');assert.ok(glass.doubleSided);assert.equal(glass.pbrMetallicRoughness.baseColorFactor[3],.28);
   assert.equal(json.nodes.filter(n=>n.mesh!==undefined).length,27);
   assert.ok(json.meshes.every(m=>m.primitives.every(x=>x.attributes.POSITION!==undefined&&x.attributes.TEXCOORD_0!==undefined)));
   assert.ok(json.nodes.some(n=>n.name==='Ceiling'));
   assert.equal(json.asset.version,'2.0');
   const again=await exportTexturedShellGLB(p);assert.equal(parseGLB(again).json.images.length,4);
 });
});
