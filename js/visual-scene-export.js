// Self-contained detached scene job for local Blender stills. No live viewport
// changes or external asset paths. The embedded camera/light recipe is metadata.
import * as THREE from '../lib/three.module.min.js';
import {GLTFExporter} from '../lib/exporters/GLTFExporter.js';
import {buildConceptShell,disposeConceptShell,validateShellProject} from './concept-shell.js';
import {ConceptSurfaceSet,applyDetailFinish} from './concept-surface-renderer.js';
import {materialProfile,metricBoxUV,TEXTURE_SIZE} from './concept-render-profiles.js';
import {validateVisualScene,sceneRecipe} from './visual-scene.js';
import {cinematicRecipe} from './cinematic-walkthrough.js';
import {buildStaging,disposeStaging} from './visual-assets.js';
let busy=false;
const hash=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');
export async function exportVisualSceneGLB(project,scene,{cinematic=null}={}){
 if(busy)throw Error('Scene export already running.');
 const v=validateVisualScene(project,scene);if(!v.shots.length)throw Error('Record at least one camera shot.');
 const source=JSON.parse(v.source),{bounds}=validateShellProject(source);
 busy=true;let shell,staging;const sets=[],extraMaterials=[];
 const apply=(slot,mat,finish)=>{
  const set=new ConceptSurfaceSet();sets.push(set);
  if(!set.apply(slot,mat,finish,{studio:true,reflection:0,maxTextureSize:TEXTURE_SIZE,maxAnisotropy:1}))throw Error('Unable to generate original material maps.');
  mat.name='Studio '+slot+' '+finish;
 };
 try{
  const recipe=cinematic===null?null:cinematicRecipe(project,v,cinematic,await hash(JSON.stringify(v)));
  // Apply only detached display materials. Geometry uses the exact same shell.
  shell=buildConceptShell({...source,matFloor:v.floor},{bounds,ceilingVisible:true});
  if(!shell.wallMat)throw Error('Valid wall geometry required.');
  const byFinish=new Map([[source.matWalls,shell.wallMat]]),overrides=new Map(v.wallFinishes.map(r=>[r.wallId,r.finish]));
  apply('walls',shell.wallMat,source.matWalls);apply('floor',shell.floorMesh.material,v.floor);
  for(const mesh of shell.wallGroup.children){
   const f=overrides.get(mesh.userData.wallId)??source.matWalls;
   if(!byFinish.has(f)){const m=new THREE.MeshStandardMaterial();extraMaterials.push(m);apply('walls',m,f);byFinish.set(f,m);}
   mesh.material=byFinish.get(f);
   if(f!==source.matWalls)metricBoxUV(mesh.geometry,materialProfile('walls',f).period,{x:mesh.userData.uvX,y:mesh.userData.uvY,depth:0});
   mesh.userData={sourceRole:'wall',wallId:mesh.userData.wallId,finish:f};
  }
  shell.floorMesh.userData={sourceRole:'floor'};shell.ceilingMesh.userData={sourceRole:'ceiling'};
  shell.ceilingMesh.material.color.set(v.ceiling);shell.ceilingMesh.material.name='Visualization ceiling tint';
  applyDetailFinish(shell.frameMat,'frame',true,0);applyDetailFinish(shell.glassMat,'glass',true,0);
  if(shell.frameMat){shell.frameMat.color.set(v.frames);shell.frameMat.name='Visualization frame tint';}
  if(shell.glassMat){if(v.glazing==='quiet-clear'){shell.glassMat.color.set('#c6d8dc');shell.glassMat.opacity=.12;}shell.glassMat.name='Illustrative alpha glazing';}
  shell.detailGroup.traverse(o=>{if(o.isMesh)o.userData={sourceRole:o.material===shell.glassMat?'glazing':'opening-frame'};});
  staging=buildStaging(v.objects);
  const root=new THREE.Group();root.name='ArchiStudio visualization scene';root.userData={archistudioVisualScene:sceneRecipe(v,await hash(v.source))};
  if(recipe)root.userData.archistudioCinematic=recipe;
  root.add(shell.floorMesh,shell.ceilingMesh,shell.wallGroup,shell.detailGroup,staging);
  let faces=0,meshes=0;root.traverse(o=>{if(o.isMesh){meshes++;faces+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;}});
  if(meshes>3500||faces>500000)throw Error('Scene geometry budget exceeded; reduce staged objects.');
  const buffer=await new Promise((resolve,reject)=>new GLTFExporter().parse(root,resolve,reject,{binary:true,maxTextureSize:TEXTURE_SIZE,onlyVisible:true}));
  if(!(buffer instanceof ArrayBuffer)||buffer.byteLength>48*1024*1024)throw Error('Visualization scene exceeds binary budget.');
  return buffer;
 }finally{for(const set of sets)set.dispose();if(shell){disposeConceptShell(shell);shell.wallMat?.dispose();}for(const m of extraMaterials)m.dispose();disposeStaging(staging);busy=false;}
}
