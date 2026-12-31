import * as THREE from 'three';
import {STUDIO_DEFAULTS,FINISHES,studioState,lightProfile,finishProfile,shadowFrame,ENV_WIDTH,ENV_HEIGHT,environmentPixels} from './ifc-render-studio.js';

// Owns presentation-only resources; IFC meshes remain owned by IFCPreview.
export class IFCStudioRenderer {
  constructor(preview){
    this.preview=preview;
    this.state={...STUDIO_DEFAULTS};
    this.finishes=new Map();
    this.environment=null;
    this.environmentFailed=false;
    this.shadow={enabled:false,reason:'off'};
  }
  load(){
    const {meshes,presentedBounds}=this.preview;
    this.bounds=presentedBounds;
    this.budget={parts:meshes.length,triangles:meshes.reduce((n,m)=>n+m.geometry.index.count/3,0)};
  }
  setState(next){
    this.state=studioState({...this.state,...next});
    this.apply();
  }
  setFinish(id,key){
    if(!this.preview.elements.has(id)||!(key==='source'||Object.hasOwn(FINISHES,key)))return false;
    if(key==='source')this.finishes.delete(id);else this.finishes.set(id,key);
    this.apply();
    return true;
  }
  clearFinishes(){this.finishes.clear();this.apply();}
  reset(){this.state={...STUDIO_DEFAULTS};this.finishes.clear();this.apply();}
  ensureEnvironment(){
    if(this.environment||this.environmentFailed)return this.environment;
    const {renderer}=this.preview;
    let texture=null,generator=null;
    try{
      texture=new THREE.DataTexture(environmentPixels(),ENV_WIDTH,ENV_HEIGHT,THREE.RGBAFormat);
      texture.mapping=THREE.EquirectangularReflectionMapping;
      texture.colorSpace=THREE.LinearSRGBColorSpace;
      texture.minFilter=texture.magFilter=THREE.LinearFilter;
      texture.flipY=true;texture.needsUpdate=true;
      generator=new THREE.PMREMGenerator(renderer);
      this.environment=generator.fromEquirectangular(texture);
    }catch{
      this.environmentFailed=true;
      this.environment?.dispose();this.environment=null;
    }finally{
      texture?.dispose();generator?.dispose();
    }
    return this.environment;
  }
  apply(){
    if(!this.bounds)return;
    const p=this.preview,{renderer,scene,ambient,light,rim}=p,style=p.presentation.style;
    const profile=lightProfile(this.state.lighting,style);
    scene.background.setHex(profile.background);
    ambient.color.setHex(profile.sky);ambient.groundColor.setHex(profile.ground);ambient.intensity=profile.ambient;
    light.color.setHex(profile.key);light.intensity=profile.intensity;light.position.fromArray(profile.direction);
    rim.color.setHex(profile.fill);rim.intensity=profile.fillIntensity;rim.position.fromArray(profile.fillDirection);
    renderer.toneMappingExposure=2**this.state.exposure;
    const useEnvironment=profile.environment>0||(style!=='clay'&&this.finishes.size>0);
    scene.environment=useEnvironment?(this.ensureEnvironment()?.texture||null):null;
    for(const mesh of p.meshes){
      const material=mesh.material,finish=finishProfile(this.finishes.get(mesh.userData.element.id),style);
      if(finish)material.color.setHex(finish.color);else material.color.copy(mesh.userData.sourceColor);
      material.roughness=finish?.roughness??.85;material.metalness=finish?.metalness??0;
      // Under Original lighting, an explicit finish gets reflection fill without
      // changing the lighting of untouched source parts.
      material.envMapIntensity=scene.environment?(profile.environment||((style!=='clay'&&this.finishes.has(mesh.userData.element.id)) ? .65 : 0)):1;
      // Opacity, transparency, depthWrite, source IFC metadata and geometry are not touched.
    }
    this.syncShadows(true);
    p.render();
  }
  syncShadows(force=false){
    if(!this.bounds)return;
    const p=this.preview,{renderer,light,meshes}=p;
    const gl=renderer.getContext(),limit=Math.min(renderer.capabilities.maxTextureSize,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
    const frame=shadowFrame(this.bounds,this.budget,this.state,!!p.section,p.presentation.explode,limit);
    const changed=this.shadow.enabled!==frame.enabled;
    this.shadow=frame;
    if(!changed&&!force)return;
    // The global clipping plane is not propagated to all depth materials in r160.
    // Never render phantom shadows from clipped or displaced geometry.
    renderer.shadowMap.enabled=frame.enabled;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate=false;
    light.castShadow=frame.enabled;
    light.target.position.set(0,0,0);
    if(frame.enabled){
      const direction=new THREE.Vector3().fromArray(lightProfile(this.state.lighting,p.presentation.style).direction).normalize();
      light.target.position.fromArray(frame.center);light.position.copy(light.target.position).addScaledVector(direction,frame.distance);
      const shadow=light.shadow,camera=shadow.camera;
      shadow.mapSize.set(frame.mapSize,frame.mapSize);
      camera.left=camera.bottom=-frame.half;camera.right=camera.top=frame.half;camera.near=frame.near;camera.far=frame.far;camera.updateProjectionMatrix();
      shadow.bias=-.0005;shadow.normalBias=frame.normalBias;shadow.radius=1;
      renderer.shadowMap.needsUpdate=true;
    }else{
      light.position.fromArray(lightProfile(this.state.lighting,p.presentation.style).direction);
    }
    for(const mesh of meshes){
      mesh.castShadow=mesh.receiveShadow=frame.enabled&&!mesh.material.transparent;
    }
  }
  visibilityChanged(){
    if(this.shadow.enabled)this.preview.renderer.shadowMap.needsUpdate=true;
  }
  status(){
    return {lighting:this.state.lighting,exposure:this.state.exposure,shadows:this.state.shadows,shadow:this.shadow,reflections:!!this.preview.scene.environment,reflectionFallback:this.environmentFailed,finishCount:this.finishes.size};
  }
  dispose(){
    if(this.preview.scene)this.preview.scene.environment=null;
    this.environment?.dispose();this.environment=null;
    this.preview.light?.shadow?.dispose();
    this.finishes.clear();
  }
}
