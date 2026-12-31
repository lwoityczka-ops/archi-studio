// Explicit standalone, detached architectural shell for offline visualization.
// Not BIM exchange, a scene-light handoff, or an exact copy of the browser's raster.
import * as THREE from '../lib/three.module.min.js';
import {GLTFExporter} from '../lib/exporters/GLTFExporter.js';
import {buildConceptShell,disposeConceptShell,validateShellProject} from './concept-shell.js';
import {ConceptSurfaceSet,applyDetailFinish} from './concept-surface-renderer.js';
import {TEXTURE_SIZE} from './concept-render-profiles.js';
let busy=false;
export async function exportTexturedShellGLB(project){
 if(busy)throw Error('A textured shell export is already running.');
 const {bounds}=validateShellProject(project);
 busy=true;const maps=new ConceptSurfaceSet();let shell;
 try{
  shell=buildConceptShell(project,{bounds,ceilingVisible:true});
  const opts={studio:true,reflection:0,maxTextureSize:TEXTURE_SIZE,maxAnisotropy:1};
  if(!shell.wallMat||!maps.apply('walls',shell.wallMat,project.matWalls,opts)||!maps.apply('floor',shell.floorMesh.material,project.matFloor,opts))throw Error('Could not create embedded surface textures.');
  shell.wallMat.name='Studio walls — original procedural finish';shell.floorMesh.material.name='Studio floor — original procedural finish';
  applyDetailFinish(shell.frameMat,'frame',true,0);applyDetailFinish(shell.glassMat,'glass',true,0);
  if(shell.frameMat)shell.frameMat.name='Concept frame';if(shell.glassMat)shell.glassMat.name='Concept glazing (alpha, not physical transmission)';
  shell.ceilingMesh.material.name='Concept ceiling';
  const root=new THREE.Group();root.name='ArchiStudio textured concept shell';
  root.userData={scope:'Concept visualisation only; metres, Y up; original procedural surfaces; includes viewport concept ceiling/floor overhang; excludes guides, site, room markers, services, parking, lighting and IFC.',sourceFrame:'metres; plan Y becomes -Z'};
  root.add(shell.floorMesh,shell.ceilingMesh,shell.wallGroup,shell.detailGroup);
  const buffer=await new Promise((resolve,reject)=>new GLTFExporter().parse(root,resolve,reject,{binary:true,maxTextureSize:TEXTURE_SIZE,onlyVisible:true}));
  if(!(buffer instanceof ArrayBuffer)||buffer.byteLength>32*1024*1024)throw Error('Textured shell exceeds binary export budget.');
  return buffer;
 }finally{maps.dispose();if(shell)disposeConceptShell(shell);busy=false;}
}
