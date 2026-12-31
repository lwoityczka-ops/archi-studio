import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fixture,withExporterCanvas,parseGLB} from './textured-glb-fixture.mjs';
import {createVisualScene,validateVisualScene} from '../js/visual-scene.js';
import {createSequence,validateSequence,normalizeSequence,framePlan,sequenceStatus} from '../js/cinematic-walkthrough.js';
function setup(){
 const p=fixture(),s=validateVisualScene(p,{...createVisualScene(p),shots:[
 {name:'Exterior A',eye:[-5,-4,2],target:[3,2,1.2],lens:32,mood:'day',fill:'none'},
 {name:'Exterior B',eye:[-3,-5,2.5],target:[3,2,1.2],lens:36,mood:'day',fill:'none'},
 {name:'Interior A',eye:[2,2,1.5],target:[4,3,1.2],lens:24,mood:'golden',fill:'soft'},
 {name:'Interior B',eye:[3,2,1.5],target:[4,3,1.2],lens:25,mood:'golden',fill:'soft'}
 ]});return {p,s};
}
test('source and style binding retained, never silently rebased',()=>{
 const {p,s}=setup(),q=createSequence(p,s);
 assert.equal(sequenceStatus(p,s,q),'current');
 const edited={...s,ceiling:'#ffffff'};
 assert.equal(sequenceStatus(p,edited,q),'changed');
 assert.throws(()=>validateSequence(p,edited,q),/changed/);
 assert.deepEqual(normalizeSequence(JSON.parse(JSON.stringify(q))),q);
 assert.equal(normalizeSequence({...q,scene:'bad'}),null);
});
test('24 fps exact frames and independent cuts; easing preserves endpoints',()=>{
 const {p,s}=setup(),q=validateSequence(p,s,{...createSequence(p,s),clips:[{start:0,end:1,frames:25},{start:2,end:3,frames:24}]});
 const f=framePlan(p,s,q);assert.equal(f.length,49);assert.deepEqual(f[0].eye,s.shots[0].eye);assert.deepEqual(f[24].eye,s.shots[1].eye);assert.deepEqual(f[25].eye,s.shots[2].eye);
 assert.equal(f[25].time,25/24);assert.equal(f[25].cut,true);assert.equal(f[12].lens,34);assert.ok(f[1].eye[0]<-4.9);
});
test('rejects crossing walls, mismatched lighting and malformed/budgeted sequences',()=>{
 const {p,s}=setup(),q=createSequence(p,s);
 const sameMood={...s,shots:s.shots.map(v=>({...v,mood:'day',fill:'none'}))};
 assert.throws(()=>validateSequence(p,sameMood,{...createSequence(p,sameMood),clips:[{start:0,end:2,frames:24}]}),/wall/i);
 for(const c of [{start:0,end:2,frames:24},{start:1,end:7,frames:24},{start:0,end:1,frames:1},{start:0,end:1,frames:481}])assert.throws(()=>validateSequence(p,s,{...q,clips:[c]}));
});
test('GLB recipe contains exact clip endpoints and unchanged baseline scene',async()=>{
 const {p,s}=setup(),q=validateSequence(p,s,{...createSequence(p,s),clips:[{start:0,end:1,frames:24}]});
 await withExporterCanvas(async()=>{
 const {exportVisualSceneGLB}=await import('../js/visual-scene-export.js');
 const base=parseGLB(await exportVisualSceneGLB(p,s)).json,cin=parseGLB(await exportVisualSceneGLB(p,s,{cinematic:q})).json;
 const a=base.nodes.find(n=>n.extras?.archistudioVisualScene),b=cin.nodes.find(n=>n.extras?.archistudioVisualScene);
 assert.deepEqual(a.extras.archistudioVisualScene,b.extras.archistudioVisualScene);
 assert.equal(b.extras.archistudioCinematic.fps,24);assert.equal(b.extras.archistudioCinematic.frameCount,24);assert.match(b.extras.archistudioCinematic.sceneSHA256,/^[0-9a-f]{64}$/);
 assert.deepEqual(b.extras.archistudioCinematic.clips[0].start,s.shots[0]);assert.deepEqual(base.meshes,cin.meshes);
 });
});

test('camera near the overhanging ceiling, vertical aim and excessive total are refused',()=>{
 const {p,s}=setup();
 const altered={...s,shots:[{...s.shots[0],eye:[-1,2,p.wallHeight],target:[3,2,1.2]},...s.shots.slice(1)]};
 assert.throws(()=>validateSequence(p,altered,{...createSequence(p,altered),clips:[{start:0,end:0,frames:24}]}),/ceiling/i);
 const vertical={...s,shots:[{...s.shots[0],target:[-5,-4,1]},...s.shots.slice(1)]};
 assert.throws(()=>validateSequence(p,vertical,{...createSequence(p,vertical),clips:[{start:0,end:0,frames:24}]}),/aim/i);
 assert.throws(()=>validateSequence(p,s,{...createSequence(p,s),clips:Array(3).fill({start:0,end:1,frames:240})}),/480/);
 assert.equal(framePlan(p,s,{...createSequence(p,s),clips:Array(2).fill({start:0,end:1,frames:240})}).length,480);
 assert.equal(normalizeSequence({...createSequence(p,s),clips:[null]}),null);
});
