import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import * as THREE from '../lib/three.module.min.js';
import {ConceptSurfaceSet,applyDetailFinish,classicExportMaterial} from '../js/concept-surface-renderer.js';
import {MATERIAL_PROFILES,materialProfile,sampleSurface,texturePixels,metricBoxUV,studioSettings,conceptShadowFrame,livePixelRatio,renderCallStats} from '../js/concept-render-profiles.js';
const close=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<=t,`${a} != ${b}`);
test('original finishes distinct, bounded, periodic and deterministic',()=>{
 const hashes=new Set();
 for(const [key,p] of Object.entries(MATERIAL_PROFILES)){
   assert.ok(p.roughness>=.25&&p.roughness<=1&&p.metalness===0);
   assert.ok(p.period.every(v=>v>0&&v<=4));
   for(const [u,v] of [[0,.13],[.37,.67],[.999,.4],[-.2,1.2]]){
     const a=sampleSurface(key,u,v),b=sampleSurface(key,u+1,v-1);
     for(let i=0;i<a.rgb.length;i++)close(a.rgb[i],b.rgb[i],1e-5);
     close(a.height,b.height,1e-5);
   }
   const a=texturePixels(key),b=texturePixels(key);
   assert.equal(a.size,256);assert.equal(a.albedo.length,256*256*4);assert.equal(a.normal.length,a.albedo.length);
   assert.deepEqual(a.albedo,b.albedo);assert.deepEqual(a.normal,b.normal);
   hashes.add(createHash('sha256').update(a.albedo).digest('hex'));
   for(let i=0;i<a.normal.length;i+=4){assert.ok(a.normal[i+2]>=127);assert.equal(a.normal[i+3],255);}
   assert.ok(a.albedo.some((v,i)=>i%4!==3&&v!==a.albedo[0]));
 }
 assert.equal(hashes.size,Object.keys(MATERIAL_PROFILES).length);
});
test('metric UVs span same physical periods and retain split wall continuity; geometry untouched',()=>{
 const p=materialProfile('walls','brick');
 const g=new THREE.BoxGeometry(2,1,.15),h=new THREE.BoxGeometry(1,1,.15);
 const positions=Array.from(g.attributes.position.array),normals=Array.from(g.attributes.normal.array),indices=Array.from(g.index.array);
 metricBoxUV(g,p.period,{kind:'wall',x:0,y:0,depth:0});
 metricBoxUV(h,p.period,{kind:'wall',x:2,y:0,depth:0});
 function frontUV(geom,x,y){const {position,normal,uv}=geom.attributes;for(let i=0;i<position.count;i++)if(normal.getZ(i)>.9&&Math.abs(position.getX(i)-x)<1e-6&&Math.abs(position.getY(i)-y)<1e-6)return [uv.getX(i),uv.getY(i)];throw Error('vertex absent');}
 const a=frontUV(g,1,.5),b=frontUV(h,-.5,.5);
 close(a[0],b[0]);close(a[1],b[1]);close(a[0],2/p.period[0]);close(a[1],1/p.period[1]);
 assert.deepEqual(Array.from(g.attributes.position.array),positions);assert.deepEqual(Array.from(g.attributes.normal.array),normals);assert.deepEqual(Array.from(g.index.array),indices);
});
test('view controls clamp and shadow budget conservatively fits scene',()=>{
 assert.deepEqual(studioSettings({look:'invalid',exposure:Infinity}),{look:'classic',exposure:0});
 assert.deepEqual(studioSettings({look:'studio',exposure:99}),{look:'studio',exposure:1.5});
 const b={min:[-5,-.1,-5],max:[5,3,5]};
 const frame=conceptShadowFrame({bounds:b,parts:150,triangles:12000,quality:'high',deviceLimit:4096,sunVisible:true});
 assert.equal(frame.enabled,true);assert.equal(frame.mapSize,2048);assert.ok(frame.half>Math.hypot(10,3.1,10)/2);
 for(const overrides of [{quality:'draft'},{deviceLimit:256},{parts:2000},{triangles:400000},{sunVisible:false},{bounds:{min:[-200,-1,-200],max:[200,3,200]}}]){
   assert.equal(conceptShadowFrame({bounds:b,parts:150,triangles:12000,quality:'high',deviceLimit:4096,sunVisible:true,...overrides}).enabled,false);
 }
 assert.deepEqual(renderCallStats([10,1,2,3,4,5,6,7,8,9]),{count:10,p50:5,p95:10});
 close(livePixelRatio(1000,500,2,4096),2);
 const ratio=livePixelRatio(8000,4000,2,4096);assert.ok(8000*ratio<=4096&&8000*4000*ratio*ratio<=8e6+1e-6);
 assert.deepEqual(studioSettings(null),{look:'classic',exposure:0});
});

test('actual Three r160 texture/material bridge: bounded maps, colour spaces, reuse, reversion and disposal',()=>{
 const set=new ConceptSurfaceSet(),mat=new THREE.MeshStandardMaterial(),next=new THREE.MeshStandardMaterial();
 const opts={studio:true,reflection:.5,maxTextureSize:4096,maxAnisotropy:8};
 assert.ok(set.apply('walls',mat,'brick',opts));assert.equal(set.status().mapCount,2);
 const albedo=mat.map,normal=mat.normalMap;assert.equal(albedo.colorSpace,THREE.SRGBColorSpace);assert.equal(normal.colorSpace,THREE.NoColorSpace);
 assert.equal(albedo.image.width,256);assert.equal(albedo.anisotropy,4);assert.equal(albedo.wrapS,THREE.RepeatWrapping);assert.equal(mat.color.getHex(),0xffffff);
 let disposed=0;albedo.addEventListener('dispose',()=>disposed++);normal.addEventListener('dispose',()=>disposed++);
 set.detach();assert.equal(mat.map,null);assert.ok(set.apply('walls',next,'brick',opts));assert.equal(next.map,albedo);assert.equal(disposed,0);
 const classic=classicExportMaterial(next,'walls','brick');
 assert.equal(classic.map,null);assert.equal(classic.normalMap,null);assert.equal(classic.color.getHex(),0x9c4f38);assert.equal(next.map,albedo);
 set.apply('floor',mat,'oak',opts);assert.equal(set.status().mapCount,4);
 set.apply('walls',next,'brick',{...opts,studio:false});assert.equal(disposed,2);assert.equal(next.color.getHex(),0x9c4f38);assert.equal(next.roughness,.9);
 set.dispose();assert.equal(set.status().mapCount,0);assert.equal(mat.map,null);
 assert.equal(set.apply('walls',next,'brick',{...opts,maxTextureSize:128}),false);assert.equal(set.status().fallback,'texture device limit');
 classic.dispose();mat.dispose();next.dispose();
});
test('frame and glass preview properties do not change transparency or model data',()=>{
 const glass=new THREE.MeshStandardMaterial({color:0xa8d3dd,transparent:true,opacity:.28,depthWrite:false,side:THREE.DoubleSide});
 applyDetailFinish(glass,'glass',true,.5);
 assert.equal(glass.opacity,.28);assert.equal(glass.transparent,true);assert.equal(glass.depthWrite,false);assert.equal(glass.side,THREE.DoubleSide);
 const copy=classicExportMaterial(glass,'glass');
 assert.equal(copy.color.getHex(),0xa8d3dd);assert.equal(copy.opacity,.28);assert.equal(glass.color.getHex(),0xc1e0e7);
 applyDetailFinish(glass,'glass',false,0);assert.equal(glass.color.getHex(),0xa8d3dd);
 glass.dispose();copy.dispose();
});
test('vendored GLTFExporter produces classic, untextured material and original position bounds from Studio clone',async()=>{
 const {registerHooks}=await import('node:module');
 const threeURL=new URL('../lib/three.module.min.js',import.meta.url).href;
 const hooks=registerHooks({resolve(specifier,context,nextResolve){return specifier==='three'?{url:threeURL,shortCircuit:true}:nextResolve(specifier,context);}});
 const previous=globalThis.FileReader;
 // Minimal binary-only FileReader for vendored exporter CPU test; no WebGL or canvas.
 globalThis.FileReader=class{readAsArrayBuffer(blob){blob.arrayBuffer().then(result=>{this.result=result;this.onloadend?.();},err=>this.onerror?.(err));}};
 try{
  const {GLTFExporter}=await import('../lib/exporters/GLTFExporter.js');
  const surfaces=new ConceptSurfaceSet(),studioMat=new THREE.MeshStandardMaterial();
  surfaces.apply('walls',studioMat,'brick',{studio:true,reflection:.5,maxTextureSize:4096});
  const geometry=metricBoxUV(new THREE.BoxGeometry(4,3,.2),materialProfile('walls','brick').period);
  const mat=classicExportMaterial(studioMat,'walls','brick'),mesh=new THREE.Mesh(geometry,mat),group=new THREE.Group();
  mesh.position.set(2,1.5,-1);group.add(mesh);
  const buffer=await new Promise((resolve,reject)=>new GLTFExporter().parse(group,resolve,reject,{binary:true}));
  const view=new DataView(buffer);assert.equal(view.getUint32(0,true),0x46546c67);assert.equal(view.getUint32(4,true),2);assert.equal(view.getUint32(8,true),buffer.byteLength);
  const length=view.getUint32(12,true);const out=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,length)));
  assert.equal(out.asset.version,'2.0');assert.ok(!out.textures?.length&&!out.images?.length);
  const prim=out.meshes[0].primitives[0],material=out.materials[prim.material],bounds=out.accessors[prim.attributes.POSITION];
  for(let i=0;i<3;i++){close(bounds.min[i],[-2,-1.5,-.1][i]);close(bounds.max[i],[2,1.5,.1][i]);}
  assert.equal(material.pbrMetallicRoughness.roughnessFactor,.9);assert.equal(material.pbrMetallicRoughness.metallicFactor,0);
  const expectedColor=new THREE.Color(0x9c4f38).toArray();for(let i=0;i<3;i++)close(material.pbrMetallicRoughness.baseColorFactor[i],expectedColor[i]);
  assert.ok(!material.pbrMetallicRoughness.baseColorTexture&&!material.normalTexture);
  assert.ok(studioMat.map&&studioMat.normalMap,'export did not change live material');
  surfaces.dispose();studioMat.dispose();mat.dispose();geometry.dispose();
 }finally{hooks.deregister();if(previous===undefined)delete globalThis.FileReader;else globalThis.FileReader=previous;}
});
