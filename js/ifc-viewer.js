import * as THREE from 'three';
import { OrbitControls } from '../lib/OrbitControls.js';
import { IFC_LIMITS } from './ifc-geometry.js';
import { elementVisible } from './ifc-spatial.js';
import { createIntelligenceUI } from './ifc-intelligence-ui.js';

// Deliberately separate from viewer3d: IFC meshes never become editable plan walls.
class IFCPreview {
  constructor(host, onSelection) {
    this.host=host; this.onSelection=onSelection; this.meshes=[]; this.elements=new Map(); this.selected=null;
    try {
      this.renderer=new THREE.WebGLRenderer({antialias:true}); this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
      this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1;
      host.append(this.renderer.domElement); this.renderer.domElement.setAttribute('aria-label','Interactive IFC model preview');
      this.scene=new THREE.Scene(); this.scene.background=new THREE.Color(0x202b39);
      this.camera=new THREE.PerspectiveCamera(45,1,.01,10000);
      this.scene.add(new THREE.HemisphereLight(0xffffff,0x65768a,1.5));
      const light=new THREE.DirectionalLight(0xffffff,2.2); light.position.set(5,9,7); this.scene.add(light);
      const rim=new THREE.DirectionalLight(0xdce6ff,.65); rim.position.set(-5,3,-6); this.scene.add(rim);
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
    this.resize();this.fit();
  }
  fit() {
    const box=new THREE.Box3();
    for(const mesh of this.meshes)if(mesh.visible){
      if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
      box.union(mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld));
    }
    if(box.isEmpty())return;
    const center=box.getCenter(new THREE.Vector3());
    this.radius=Math.max(box.getSize(new THREE.Vector3()).length()/2,.01);
    // Fit projected corners rather than the coarse bounding sphere; long buildings
    // fill the viewport but keep a framing margin.
    const direction=new THREE.Vector3(1,.75,1).normalize();
    const right=new THREE.Vector3(0,1,0).cross(direction).normalize();
    const up=direction.clone().cross(right).normalize();
    const tanV=Math.tan(THREE.MathUtils.degToRad(this.camera.fov/2))*.85,tanH=tanV*this.camera.aspect;
    let dist=this.radius*.1;
    for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
      const offset=new THREE.Vector3(x,y,z).sub(center);
      dist=Math.max(dist,offset.dot(direction)+Math.max(Math.abs(offset.dot(right))/tanH,Math.abs(offset.dot(up))/tanV));
    }
    this.camera.near=Math.max(.001,this.radius*.001);
    this.camera.far=Math.max(100,dist*5+this.radius*10);this.camera.updateProjectionMatrix();
    this.controls.target.copy(center);this.camera.position.copy(direction.multiplyScalar(dist).add(center));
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
    const hits=ray.intersectObjects(this.meshes.filter(m=>m.visible),false);this.select(hits[0]?.object.userData.element.id??null);
  }
  select(id){
    if(this.selected!=null)for(const m of this.elements.get(this.selected)?.meshes||[])m.material.emissive.setHex(0);
    const entry=this.elements.get(id),found=entry?.meshes.some(m=>m.visible)?entry:null;this.selected=found?id:null;
    if(found)for(const m of found.meshes)m.material.emissive.setHex(0x596b12);
    this.onSelection(found||null);this.render();
  }
  applyVisibility(state){
    const visible=[];
    for(const element of this.elements.values()){
      const show=elementVisible(element,state);
      for(const mesh of element.meshes)mesh.visible=show;
      if(show)visible.push(element);
    }
    if(this.selected!==null&&!this.elements.get(this.selected)?.meshes.some(m=>m.visible))this.select(null);
    this.render();return visible;
  }
  dispose(){
    this.resizeObserver?.disconnect();this.controls?.removeEventListener('change',this.change);this.controls?.dispose();
    for(const mesh of this.meshes||[]){mesh.geometry.dispose();mesh.material.dispose();}
    if(this.renderer){const canvas=this.renderer.domElement;canvas.removeEventListener('pointerdown',this.down);canvas.removeEventListener('pointerup',this.up);this.renderer.dispose();this.renderer.forceContextLoss();canvas.remove();}
    this.meshes=[];this.elements?.clear();this.group?.clear();this.renderer=null;
  }
}

export function initIFCReader(){
  const $=id=>document.getElementById(id),dialog=$('ifcGeometryDialog'),host=$('ifcGeometryHost'),status=$('ifcGeometryStatus'),select=$('ifcElementSelect'),details=$('ifcElementDetails'),storey=$('ifcStoreySelect'),type=$('ifcClassSelect'),count=$('ifcVisibleCount'),hide=$('btnIFCHide'),isolate=$('btnIFCIsolate'),reset=$('btnIFCResetVisibility');
  const intelligenceUI=createIntelligenceUI({inspector:$('ifcInspectorData'),scheduleHost:$('ifcScheduleData'),status:$('ifcScheduleStatus'),download:$('btnIFCScheduleCSV'),panel:$('ifcSchedulePanel')});
  let worker=null,timer=null,preview=null,generation=0,storeys=new Map(),hidden=new Set(),isolated=null;
  const selectionActions=()=>{hide.disabled=isolate.disabled=preview?.selected==null;};
  const updateVisibility=()=>{
    if(!preview)return;
    const shown=preview.applyVisibility({storey:storey.value,type:type.value,hidden,isolated});
    select.replaceChildren(new Option('Select element',''));
    for(const e of shown.sort((a,b)=>a.type.localeCompare(b.type)||a.id-b.id))select.add(new Option(`${e.type} #${e.id} — ${e.name||'Unnamed'}`,String(e.id)));
    select.disabled=!shown.length;select.value=preview.selected==null?'':String(preview.selected);
    $('btnIFCFit').disabled=!shown.length;count.textContent=`${shown.length} of ${preview.elements.size} elements visible`;
    selectionActions();intelligenceUI.update(shown,storeys);
  };
  const resetVisibility=()=>{hidden.clear();isolated=null;storey.value=type.value='all';updateVisibility();};
  const clearWork=()=>{worker?.terminate();worker=null;clearTimeout(timer);timer=null;};
  const cleanup=()=>{generation++;clearWork();intelligenceUI.reset();preview?.dispose();preview=null;host.replaceChildren();select.replaceChildren(new Option('Select element',''));select.disabled=true;$('btnIFCFit').disabled=true;storey.replaceChildren(new Option('All storeys','all'));type.replaceChildren(new Option('All classes','all'));storey.disabled=type.disabled=hide.disabled=isolate.disabled=reset.disabled=true;count.textContent='';details.textContent='';hidden.clear();isolated=null;storeys.clear();};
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
          storeys=new Map(data.report.storeys.map(s=>[s.id,s]));intelligenceUI.load(data.intelligence);
          preview=new IFCPreview(host,element=>{select.value=element?String(element.id):'';details.textContent=element?`${element.type} #${element.id}\n${element.name||'Unnamed'}\nGlobalId: ${element.guid||'not supplied'}\nStorey: ${storeys.get(element.storeyId)?.name||'Unassigned'}`:'Select an element in the model or list.';intelligenceUI.inspect(element);selectionActions();});
          preview.load(data.parts);
          for(const s of [...storeys.values()].sort((a,b)=>a.name.localeCompare(b.name)||a.id-b.id))storey.add(new Option(`${s.name} (#${s.id}) · ${s.renderedElements}`,String(s.id)));
          storey.add(new Option(`Unassigned · ${data.report.unassignedElements}`,'unassigned'));
          for(const name of [...new Set([...preview.elements.values()].map(e=>e.type))].sort())type.add(new Option(name,name));
          storey.disabled=type.disabled=reset.disabled=false;details.textContent='Select an element in the model or list.';updateVisibility();
          const r=data.report,size=r.bounds.max.map((v,i)=>(v-r.bounds.min[i]).toFixed(2));
          status.textContent=`${r.schema} · ${r.renderedElements} rendered elements · ${r.triangles.toLocaleString()} triangles · ${size.join(' × ')} m (X × height × Z). ${r.missingRepresentedElements?`${r.missingRepresentedElements} representation-bearing elements not rendered. Example IDs: ${r.missingSample.map(e=>`#${e.id}`).join(', ')}.`:'No missing representation-bearing IfcElements detected.'} ${r.storeys.length} ${r.storeys.length===1?'storey':'storeys'} · ${r.unassignedElements} unassigned. Local origin; preview only.`;
        }catch(err){cleanup();status.textContent=`3D display unavailable: ${String(err.message).slice(0,200)}`;}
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
  storey.onchange=type.onchange=()=>{isolated=null;updateVisibility();};
  hide.onclick=()=>{if(preview?.selected!=null){hidden.add(preview.selected);isolated=null;updateVisibility();}};
  isolate.onclick=()=>{if(preview?.selected!=null){isolated=preview.selected;updateVisibility();}};
  reset.onclick=resetVisibility;
}
