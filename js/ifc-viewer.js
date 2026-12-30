import * as THREE from 'three';
import { OrbitControls } from '../lib/OrbitControls.js';
import { IFC_LIMITS } from './ifc-geometry.js';

// Deliberately separate from viewer3d: IFC meshes never become editable plan walls.
class IFCPreview {
  constructor(host, onSelection) {
    this.host=host; this.onSelection=onSelection; this.meshes=[]; this.elements=new Map(); this.selected=null;
    try {
      this.renderer=new THREE.WebGLRenderer({antialias:true}); this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
      host.append(this.renderer.domElement); this.renderer.domElement.setAttribute('aria-label','Interactive IFC model preview');
      this.scene=new THREE.Scene(); this.scene.background=new THREE.Color(0x202b39);
      this.camera=new THREE.PerspectiveCamera(45,1,.01,10000);
      this.scene.add(new THREE.HemisphereLight(0xffffff,0x65768a,2));
      const light=new THREE.DirectionalLight(0xffffff,2.8); light.position.set(5,9,7); this.scene.add(light);
      const rim=new THREE.DirectionalLight(0xdce6ff,1); rim.position.set(-5,3,-6); this.scene.add(rim);
      this.group=new THREE.Group(); this.scene.add(this.group);
      this.controls=new OrbitControls(this.camera,this.renderer.domElement); this.controls.enableDamping=false;
      this.change=()=>this.render(); this.controls.addEventListener('change',this.change);
      this.resizeObserver=new ResizeObserver(()=>this.resize()); this.resizeObserver.observe(host);
      this.down=e=>{this.pointer=[e.clientX,e.clientY];};
      this.up=e=>{if(this.pointer&&Math.hypot(e.clientX-this.pointer[0],e.clientY-this.pointer[1])<5) this.pick(e);this.pointer=null;};
      this.renderer.domElement.addEventListener('pointerdown',this.down);this.renderer.domElement.addEventListener('pointerup',this.up);
    } catch(e) { this.dispose(); throw e; }
  }
  load(parts) {
    for(const p of parts) {
      const geometry=new THREE.BufferGeometry(); geometry.setAttribute('position',new THREE.BufferAttribute(p.positions,3)); geometry.setAttribute('normal',new THREE.BufferAttribute(p.normals,3)); geometry.setIndex(new THREE.BufferAttribute(p.indices,1));
      const c=p.color||[.67,.72,.76,1];
      const material=new THREE.MeshStandardMaterial({color:new THREE.Color(c[0],c[1],c[2]),roughness:.85,metalness:0,opacity:c[3],transparent:c[3]<.99,depthWrite:c[3]>=.99,side:THREE.DoubleSide});
      const mesh=new THREE.Mesh(geometry,material); mesh.matrix.fromArray(p.matrix); mesh.matrixAutoUpdate=false; mesh.userData.element=p.element;
      this.group.add(mesh);this.meshes.push(mesh);
      if(!this.elements.has(p.element.id)) this.elements.set(p.element.id,{...p.element,meshes:[]});
      this.elements.get(p.element.id).meshes.push(mesh);
    }
    this.group.updateMatrixWorld(true);
    const box=new THREE.Box3().setFromObject(this.group), center=box.getCenter(new THREE.Vector3());
    this.group.position.copy(center).multiplyScalar(-1);this.group.updateMatrixWorld(true);
    this.radius=Math.max(box.getSize(new THREE.Vector3()).length()/2,.01);this.resize();this.fit();
  }
  fit() {
    if(!this.radius)return;
    const halfFov=Math.min(THREE.MathUtils.degToRad(this.camera.fov/2),Math.atan(Math.tan(THREE.MathUtils.degToRad(this.camera.fov/2))*this.camera.aspect));
    const dist=this.radius/Math.sin(halfFov)*1.18;
    this.camera.near=Math.max(.001,dist-this.radius*1.5); if(this.camera.near>this.radius*.1)this.camera.near=Math.max(.001,this.radius*.001);
    this.camera.far=Math.max(100,dist+this.radius*10); this.camera.updateProjectionMatrix();
    this.controls.target.set(0,0,0);this.camera.position.copy(new THREE.Vector3(1,.75,1).normalize().multiplyScalar(dist));
    this.controls.minDistance=Math.max(.001,this.radius*.005);this.controls.maxDistance=Math.max(dist*4,this.radius*10);this.controls.update();this.render();
  }
  resize() {
    const w=this.host?.clientWidth,h=this.host?.clientHeight;if(!w||!h||!this.renderer)return;
    this.renderer.setSize(w,h);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.render();
  }
  render(){if(this.renderer&&this.scene&&this.camera)this.renderer.render(this.scene,this.camera);}
  pick(e){
    const b=this.renderer.domElement.getBoundingClientRect(); if(!b.width||!b.height)return;
    const mouse=new THREE.Vector2((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1),ray=new THREE.Raycaster();ray.setFromCamera(mouse,this.camera);
    const hits=ray.intersectObjects(this.meshes,false);this.select(hits[0]?.object.userData.element.id??null);
  }
  select(id){
    if(this.selected!=null)for(const m of this.elements.get(this.selected)?.meshes||[])m.material.emissive.setHex(0);
    const found=this.elements.get(id);this.selected=found?id:null;
    if(found)for(const m of found.meshes)m.material.emissive.setHex(0x596b12);
    this.onSelection(found||null);this.render();
  }
  dispose(){
    this.resizeObserver?.disconnect();this.controls?.removeEventListener('change',this.change);this.controls?.dispose();
    for(const mesh of this.meshes||[]){mesh.geometry.dispose();mesh.material.dispose();}
    if(this.renderer){const canvas=this.renderer.domElement;canvas.removeEventListener('pointerdown',this.down);canvas.removeEventListener('pointerup',this.up);this.renderer.dispose();this.renderer.forceContextLoss();canvas.remove();}
    this.meshes=[];this.elements?.clear();this.group?.clear();this.renderer=null;
  }
}

export function initIFCReader(){
  const $=id=>document.getElementById(id),dialog=$('ifcGeometryDialog'),host=$('ifcGeometryHost'),status=$('ifcGeometryStatus'),select=$('ifcElementSelect'),details=$('ifcElementDetails');
  let worker=null,timer=null,preview=null,generation=0;
  const clearWork=()=>{worker?.terminate();worker=null;clearTimeout(timer);timer=null;};
  const cleanup=()=>{generation++;clearWork();preview?.dispose();preview=null;host.replaceChildren();select.replaceChildren(new Option('Select element',''));select.disabled=true;$('btnIFCFit').disabled=true;details.textContent='';};
  const error=message=>{clearWork();$('btnIFCCancel').disabled=true;status.textContent=message;};
  const begin=async file=>{
    cleanup();const token=generation;status.textContent='Opening local IFC geometry…';$('btnIFCCancel').disabled=false;
    if(!dialog.open)dialog.showModal();
    try{
      if(!file.size||file.size>IFC_LIMITS.bytes)throw new Error('Select a non-empty IFC file up to 16 MiB.');
      const buffer=await file.arrayBuffer();if(token!==generation)return;
      worker=new Worker(new URL('./ifc-worker.js',import.meta.url),{type:'module'});
      timer=setTimeout(()=>{if(token===generation){generation++;error('IFC processing timed out. Export a smaller selection and try again.');}},IFC_LIMITS.timeoutMs);
      worker.onerror=()=>{if(token===generation)error('The local geometry worker failed. Check npm ci --ignore-scripts and retry with a smaller IFC file.');};
      worker.onmessage=({data})=>{
        if(token!==generation)return;clearWork();$('btnIFCCancel').disabled=true;
        if(!data.ok){status.textContent=data.error;return;}
        try{
          preview=new IFCPreview(host,element=>{select.value=element?String(element.id):'';details.textContent=element?`${element.type} #${element.id}\n${element.name||'Unnamed'}\nGlobalId: ${element.guid||'not supplied'}`:'Select an element in the model or list.';});
          preview.load(data.parts);
          for(const e of [...preview.elements.values()].sort((a,b)=>a.type.localeCompare(b.type)||a.id-b.id))select.add(new Option(`${e.type} #${e.id} — ${e.name||'Unnamed'}`,String(e.id)));
          select.disabled=false;$('btnIFCFit').disabled=false;details.textContent='Select an element in the model or list.';
          const r=data.report,size=r.bounds.max.map((v,i)=>(v-r.bounds.min[i]).toFixed(2));
          status.textContent=`${r.schema} · ${r.renderedElements} rendered elements · ${r.triangles.toLocaleString()} triangles · ${size.join(' × ')} m (X × height × Z). ${r.missingRepresentedElements?`${r.missingRepresentedElements} representation-bearing elements not rendered. Example IDs: ${r.missingSample.map(e=>`#${e.id}`).join(', ')}.`:'No missing representation-bearing IfcElements detected.'} Local origin; preview only.`;
        }catch(err){preview?.dispose();preview=null;status.textContent=`3D display unavailable: ${String(err.message).slice(0,200)}`;}
      };
      worker.postMessage({buffer},[buffer]);
    }catch(err){if(token===generation)error(String(err.message).slice(0,200));}
  };
  $('btnImportIFCGeometry').onclick=()=>$('fileIFCGeometry').click();
  $('fileIFCGeometry').onchange=e=>{const file=e.target.files[0];e.target.value='';if(file)begin(file);};
  $('btnIFCCancel').onclick=()=>{generation++;error('Import cancelled. No project data was changed.');};
  const close=()=>{cleanup();dialog.close();};
  $('btnIFCCloseGeometry').onclick=close;
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  // A queued close event from a previous session must not terminate a newly opened worker.
  dialog.addEventListener('close',()=>{if(!dialog.open)cleanup();});
  $('btnIFCFit').onclick=()=>preview?.fit();select.onchange=()=>preview?.select(select.value?Number(select.value):null);
}
