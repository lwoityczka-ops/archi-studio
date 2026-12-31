import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fixture,withExporterCanvas,parseGLB} from './textured-glb-fixture.mjs';
import {createVisualScene,validateVisualScene,sceneSourceStatus,sourceSnapshot,normalizeVisualScene,scenePlanTransform,addVisualObject,addSceneShot,ASSETS} from '../js/visual-scene.js';
test('scene remains source-bound, empty and separate; stale and unknown input refuse export',()=>{
 const p=fixture(),before=JSON.stringify(p),s=createVisualScene(p);
 assert.equal(sceneSourceStatus(p,s),'current');assert.deepEqual(s.objects,[]);assert.deepEqual(s.wallFinishes,[]);assert.equal(JSON.stringify(p),before);
 assert.equal(sceneSourceStatus({...p,wallHeight:3},s),'changed');assert.equal(sceneSourceStatus(p,null),'empty');
 const saved=normalizeVisualScene({...p,wallHeight:3},JSON.parse(JSON.stringify(s)));assert.equal(sceneSourceStatus({...p,wallHeight:3},saved),'changed');assert.deepEqual(saved,s);
 assert.equal(normalizeVisualScene(p,{...s,source:'malformed'}),null);
 assert.throws(()=>validateVisualScene({...p,wallHeight:3},s),/changed/i);
 assert.throws(()=>validateVisualScene(p,{...s,wallFinishes:[{wallId:900,finish:'white'}]}),/wall/i);
 assert.throws(()=>validateVisualScene(p,{...s,floor:'unknown'}),/finish/i);
 assert.equal(sourceSnapshot({...p,projectName:'other'}),sourceSnapshot(p));
});
test('explicit assets and shot recipes are bounded and require valid coordinates',()=>{
 const p=fixture(),s=createVisualScene(p);
 const object={asset:'sofa',x:3,y:2,z:0,rotation:30,scale:1};
 const a=addVisualObject(p,s,object);assert.equal(a.objects.length,1);assert.equal(s.objects.length,0);
 assert.throws(()=>addVisualObject(p,a,{...object,x:Infinity}),/invalid/i);
 assert.throws(()=>addVisualObject(p,a,{...object,asset:'unknown'}),/asset/i);
 const shot={name:'Lounge',eye:[1,4,1.6],target:[6,2,1.2],lens:28,mood:'day'};
 const b=addSceneShot(p,{...a,shots:[]},shot);assert.equal(b.shots.length,1);
 assert.throws(()=>addSceneShot(p,b,{...shot,target:shot.eye}),/camera/i);
 assert.ok(Object.keys(ASSETS).length>=8);
 assert.throws(()=>validateVisualScene(p,{...a,objects:Array(41).fill(a.objects[0])}),/limit/i);
});
test('portable scene GLB has source walls unchanged, distinct staging, selected finishes and shot metadata',async()=>{
 const p=fixture(),original=JSON.stringify(p);let s=createVisualScene(p);
 s={...s,wallFinishes:[{wallId:2,finish:'white'}],floor:'oak'};
 s=addVisualObject(p,s,{asset:'sofa',x:3,y:2,z:0,rotation:0,scale:1});
 await withExporterCanvas(async()=>{
  const {exportVisualSceneGLB}=await import('../js/visual-scene-export.js');
  const {exportTexturedShellGLB}=await import('../js/textured-glb.js');
  const classic=parseGLB(await exportTexturedShellGLB(p)).json,scene=parseGLB(await exportVisualSceneGLB(p,s)).json;
  assert.equal(JSON.stringify(p),original);
  const source=scene.nodes.filter(n=>n.mesh!==undefined&&n.extras?.sourceRole==='wall');
  assert.equal(source.length,12);
  const base=classic.nodes.filter(n=>n.name?.startsWith('Wall ')&&n.mesh!==undefined);
  // Actual mesh bounds and transforms, not just names.
  const signature=(g,n)=>{const pp=g.meshes[n.mesh].primitives[0],v=g.accessors[pp.attributes.POSITION];return JSON.stringify([n.name,n.translation,n.rotation,v.min,v.max,v.count]);};
  assert.deepEqual(source.map(n=>signature(scene,n)).sort(),base.map(n=>signature(classic,n)).sort());
  assert.ok(scene.nodes.some(n=>n.extras?.visualOnly===true&&n.mesh!==undefined));
  const root=scene.nodes.find(n=>n.extras?.archistudioVisualScene);assert.equal(root.extras.archistudioVisualScene.version,1);assert.match(root.extras.archistudioVisualScene.sourceSHA256,/^[0-9a-f]{64}$/);
  assert.equal(root.extras.archistudioVisualScene.shots.length,2);assert.equal(scene.images.length,6);
  assert.ok(scene.images.every(i=>i.bufferView!=null&&i.uri===undefined));
  assert.ok(source.filter(n=>n.extras.wallId===2).every(n=>scene.materials[scene.meshes[n.mesh].primitives[0].material].name.includes('white')));
 });
});

test('all original staging assets bounded, export refuses stale scenes and zero shots',async()=>{
 const p=fixture(),s=createVisualScene(p);
 const objects=Object.keys(ASSETS).map((asset,i)=>({asset,x:i*.4,y:2,z:0,rotation:0,scale:1}));
 await withExporterCanvas(async()=>{
  const {exportVisualSceneGLB}=await import('../js/visual-scene-export.js');
  await assert.rejects(exportVisualSceneGLB({...p,wallHeight:3},s),/changed/i);
  await assert.rejects(exportVisualSceneGLB(p,{...s,shots:[]}),/camera/i);
  const pending=exportVisualSceneGLB(p,{...s,objects});
  await assert.rejects(exportVisualSceneGLB(p,s),/already running/);
  const {json}=parseGLB(await pending);
  assert.equal(json.nodes.filter(n=>n.extras?.visualIndex).length,12);
  assert.ok(json.nodes.length<3500);
 });
});

test('plan placement diagram reversible metric transform, stage fit and unchanged state',()=>{
 const p=fixture(),s=addVisualObject(p,createVisualScene(p),{asset:'tree',x:13,y:-2,z:0,rotation:30,scale:1.5});
 const before=JSON.stringify(s),t=scenePlanTransform(p,s),pixel=t.toPixel(13,-2),back=t.toPlan(...pixel);
 assert.ok(Math.abs(back[0]-13)<1e-8&&Math.abs(back[1]+2)<1e-8);
 assert.ok(pixel[0]>0&&pixel[0]<900&&pixel[1]>0&&pixel[1]<410);assert.equal(JSON.stringify(s),before);
});
