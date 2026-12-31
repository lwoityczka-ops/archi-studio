// Use the same vendored r160 module as the import map (also CPU-testable).
import * as THREE from '../lib/three.module.min.js';
import { classicMaterialProfile,materialKey,materialProfile,texturePixels,TEXTURE_SIZE } from './concept-render-profiles.js';

export const DETAIL_CLASSIC=Object.freeze({frame:{color:0x45494b,roughness:.45,metalness:.12},glass:{color:0xa8d3dd,roughness:.16,metalness:0}});
export const DETAIL_STUDIO=Object.freeze({frame:{color:0x626a70,roughness:.29,metalness:.72},glass:{color:0xc1e0e7,roughness:.11,metalness:0}});

function assignBase(material,p){
  material.color.setHex(p.color);material.roughness=p.roughness;material.metalness=p.metalness;
}
function clearMaps(material){
  if(!material)return;
  const changed=!!(material.map||material.normalMap);
  material.map=null;material.normalMap=null;material.normalScale.set(1,1);
  if(changed)material.needsUpdate=true;
}
export function applyDetailFinish(material,role,studio,reflection){
  if(!material)return;
  assignBase(material,(studio?DETAIL_STUDIO:DETAIL_CLASSIC)[role]);
  material.envMapIntensity=studio?reflection:1;
}
function makeTexture(pixels,albedo,maxAniso){
  const t=new THREE.DataTexture(pixels,TEXTURE_SIZE,TEXTURE_SIZE,THREE.RGBAFormat,THREE.UnsignedByteType);
  t.colorSpace=albedo?THREE.SRGBColorSpace:THREE.NoColorSpace;
  t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;
  t.generateMipmaps=true;t.flipY=false;t.anisotropy=Math.max(1,Math.min(4,maxAniso||1));t.needsUpdate=true;
  return t;
}
/** Holds at most one pair of maps per wall/floor slot, never model data. */
export class ConceptSurfaceSet{
  constructor(){this.slots=new Map();this.fallback=null;}
  detach(){
    for(const e of this.slots.values()){clearMaps(e.material);e.material=null;}
  }
  release(slot){
    const e=this.slots.get(slot);
    if(e){clearMaps(e.material);e.albedo?.dispose();e.normal?.dispose();this.slots.delete(slot);}
  }
  dispose(){for(const slot of [...this.slots.keys()])this.release(slot);this.fallback=null;}
  apply(slot,material,finish,{studio=false,reflection=0,maxTextureSize=0,maxAnisotropy=1}={}){
    if(!['walls','floor'].includes(slot))throw Error('Invalid material slot');
    if(!material){this.release(slot);return false;}
    const classic=classicMaterialProfile(slot,finish),key=materialKey(slot,finish),old=this.slots.get(slot);
    if(old&&(old.key!==key||!studio||maxTextureSize<TEXTURE_SIZE))this.release(slot);
    if(!studio||maxTextureSize<TEXTURE_SIZE){
      clearMaps(material);assignBase(material,classic);material.envMapIntensity=1;
      if(studio)this.fallback='texture device limit';
      return false;
    }
    let e=this.slots.get(slot);
    if(!e){
      let albedo=null,normal=null;
      try{
        const data=texturePixels(key);albedo=makeTexture(data.albedo,true,maxAnisotropy);normal=makeTexture(data.normal,false,maxAnisotropy);
        e={key,albedo,normal,material:null};this.slots.set(slot,e);
      }catch(err){
        albedo?.dispose();normal?.dispose();clearMaps(material);assignBase(material,classic);
        material.envMapIntensity=1;this.fallback='texture creation failed';return false;
      }
    }
    if(e.material&&e.material!==material)clearMaps(e.material);
    const changed=material.map!==e.albedo||material.normalMap!==e.normal;
    material.map=e.albedo;material.normalMap=e.normal;material.normalScale.set(1,1);
    const p=materialProfile(slot,finish);
    assignBase(material,{...p,color:0xffffff});
    material.envMapIntensity=reflection;e.material=material;
    if(changed)material.needsUpdate=true;
    return true;
  }
  status(){return {mapCount:this.slots.size*2,fallback:this.fallback};}
}
/** Source-model GLB keeps the classic material palette regardless of view look. */
export function classicExportMaterial(material,role,finish){
  const copy=material.clone();
  clearMaps(copy);
  assignBase(copy,role==='walls'||role==='floor'?classicMaterialProfile(role,finish):DETAIL_CLASSIC[role]);
  copy.envMapIntensity=1;return copy;
}
