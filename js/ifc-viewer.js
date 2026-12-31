import * as THREE from 'three';
import { OrbitControls } from '../lib/OrbitControls.js';
import { IFC_LIMITS } from './ifc-geometry.js';
import { elementVisible } from './ifc-spatial.js';
import { createIntelligenceUI } from './ifc-intelligence-ui.js';
import { snapshotSchedule, tidy } from './sheet-model.js';
import { IFCStudioRenderer } from './ifc-studio-renderer.js';
import { PRESENTATION_DEFAULTS, VIEW_PRESETS, boundsUnion, translatedBounds, buildExplosionLayout, explosionOffset, sectionDefinition, pointKept, clippedBounds, frameBounds, captureDimensions } from './ifc-presentation.js';

// Deliberately separate from viewer3d: IFC meshes never become editable plan walls.
export class IFCPreview {
  constructor(host, onSelection) {
    this.host=host; this.onSelection=onSelection; this.meshes=[]; this.elements=new Map(); this.selected=null; this.presentation={...PRESENTATION_DEFAULTS};
    try {
      this.renderer=new THREE.WebGLRenderer({antialias:true}); this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
      this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1;
      host.append(this.renderer.domElement); this.renderer.domElement.setAttribute('aria-label','Interactive IFC model preview');
      this.scene=new THREE.Scene(); this.scene.background=new THREE.Color(0x202b39);
      this.ambient=new THREE.HemisphereLight(0xffffff,0x65768a,1.5);this.scene.add(this.ambient);
      this.light=new THREE.DirectionalLight(0xffffff,2.2);this.light.position.set(5,9,7);this.scene.add(this.light,this.light.target);
      this.rim=new THREE.DirectionalLight(0xdce6ff,.65);this.rim.position.set(-5,3,-6);this.scene.add(this.rim);
      this.group=new THREE.Group(); this.scene.add(this.group);
      this.studio=new IFCStudioRenderer(this);
      this.change=()=>this.render();this.makeCamera('perspective');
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
      const mesh=new THREE.Mesh(geometry,material); mesh.matrix.fromArray(p.matrix); mesh.matrixAutoUpdate=false; mesh.userData.element=p.element;mesh.userData.sourceMatrix=mesh.matrix.clone();mesh.userData.sourceColor=material.color.clone();mesh.userData.sourceBounds=p.bounds;
      this.group.add(mesh);this.meshes.push(mesh);
      if(!this.elements.has(p.element.id)) this.elements.set(p.element.id,{...p.element,meshes:[]});
      this.elements.get(p.element.id).meshes.push(mesh);
    }
    this.group.updateMatrixWorld(true);
    const box=new THREE.Box3().setFromObject(this.group), center=box.getCenter(new THREE.Vector3());
    this.group.position.copy(center).multiplyScalar(-1);this.group.updateMatrixWorld(true);
    for(const mesh of this.meshes){
      const b=mesh.userData.sourceBounds;
      mesh.userData.baseBounds={min:b.min.map((v,i)=>v-center.getComponent(i)),max:b.max.map((v,i)=>v-center.getComponent(i))};
      mesh.userData.presentedBounds=mesh.userData.baseBounds;
    }
    this.layout=buildExplosionLayout(this.meshes.map(m=>({storeyId:m.userData.element.storeyId,bounds:m.userData.baseBounds})));
    this.presentedBounds=boundsUnion(this.meshes.map(m=>m.userData.presentedBounds));
    this.studio.load();
    this.resize();this.fit();
  }
  makeCamera(view){
    const preset=VIEW_PRESETS[view]||VIEW_PRESETS.perspective;
    this.controls?.removeEventListener('change',this.change);this.controls?.dispose();
    this.camera=preset.orthographic?new THREE.OrthographicCamera(-1,1,1,-1,.01,10000):new THREE.PerspectiveCamera(45,1,.01,10000);
    this.camera.up.fromArray(preset.up);this.camera.position.fromArray(preset.direction);
    this.orthoHalfHeight=1;this.aspect=Math.max(.001,(this.host.clientWidth||1)/(this.host.clientHeight||1));this.setProjection(this.aspect);
    this.controls=new OrbitControls(this.camera,this.renderer.domElement);this.controls.enableDamping=false;this.controls.enableRotate=preset.rotate;this.controls.minZoom=.05;this.controls.maxZoom=100;
    this.controls.addEventListener('change',this.change);
  }
  setProjection(aspect){
    this.aspect=aspect;
    if(this.camera.isOrthographicCamera){
      const h=this.orthoHalfHeight;this.camera.left=-h*aspect;this.camera.right=h*aspect;this.camera.top=h;this.camera.bottom=-h;
    }else this.camera.aspect=aspect;
    this.camera.updateProjectionMatrix();
  }
  fit(fallback=false) {
    let box=boundsUnion(this.meshes.filter(m=>m.visible).map(m=>clippedBounds(m.userData.presentedBounds,this.section)));
    if(!box&&fallback)box=this.presentedBounds;
    const frame=frameBounds(box,VIEW_PRESETS[this.presentation.view],this.aspect);if(!frame)return false;
    const {center,direction,radius,distance,halfHeight,near,far}=frame;
    this.radius=radius;this.orthoHalfHeight=halfHeight;this.camera.zoom=1;this.camera.near=near;this.camera.far=far;this.setProjection(this.aspect);
    this.controls.target.fromArray(center);this.camera.position.fromArray(direction).multiplyScalar(distance).add(this.controls.target);
    this.camera.lookAt(this.controls.target);
    this.controls.minDistance=Math.max(.001,radius*.005);this.controls.maxDistance=Math.max(distance*4,radius*10);
    this.controls.update();this.render();return true;
  }
  applyPresentation(next,{fit=false}={}){
    if(!this.layout)return null;
    const state={...this.presentation,...next};
    if(!Object.hasOwn(VIEW_PRESETS,state.view))state.view='perspective';
    const viewChanged=state.view!==this.presentation.view,explodeChanged=state.explode!==this.presentation.explode,styleChanged=state.style!==this.presentation.style;
    if(explodeChanged){
      for(const mesh of this.meshes){
        const offset=explosionOffset(this.layout,mesh.userData.element.storeyId,state.explode);
        mesh.matrix.copy(mesh.userData.sourceMatrix);mesh.matrix.elements[13]+=offset;mesh.matrixWorldNeedsUpdate=true;
        mesh.userData.presentedBounds=translatedBounds(mesh.userData.baseBounds,offset);
      }
      this.group.updateMatrixWorld(true);this.presentedBounds=boundsUnion(this.meshes.map(m=>m.userData.presentedBounds));
    }
    const previousAxis=this.presentation.axis;
    this.presentation=state;
    this.section=sectionDefinition(this.presentedBounds,state.axis,state.position,state.side);
    this.renderer.clippingPlanes=this.section?[new THREE.Plane(new THREE.Vector3().fromArray(this.section.normal),this.section.constant)]:[];
    if(styleChanged)this.studio.apply();
    else if(state.axis!==previousAxis||explodeChanged)this.studio.syncShadows();
    if(viewChanged)this.makeCamera(state.view);
    if(viewChanged||fit)this.fit(true);else this.render();
    return {section:this.section,storeyCount:this.layout.order.length,step:this.layout.maxStep*Math.max(0,Math.min(100,Number(state.explode)||0))/100};
  }
  resize(){
    const w=this.host?.clientWidth,h=this.host?.clientHeight;if(!w||!h||!this.renderer)return;
    this.renderer.setSize(w,h);this.setProjection(w/h);this.render();
  }
  capturePNG(){
    const renderer=this.renderer,w=this.host.clientWidth,h=this.host.clientHeight;
    if(!renderer)return Promise.reject(Error('Preview unavailable.'));
    const gl=renderer.getContext(),viewport=gl.getParameter(gl.MAX_VIEWPORT_DIMS);
    const limit=Math.min(renderer.capabilities.maxTextureSize,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),viewport[0],viewport[1]);
    const size=captureDimensions(w,h,limit),original=renderer.getSize(new THREE.Vector2()),ratio=renderer.getPixelRatio(),aspect=this.aspect;
    const selectedMeshes=this.elements.get(this.selected)?.meshes||[];
    const emissives=selectedMeshes.map(m=>m.material.emissive.clone());
    return new Promise((resolve,reject)=>{
      try{
        for(const m of selectedMeshes)m.material.emissive.setHex(0);
        renderer.setPixelRatio(1);renderer.setSize(size.width,size.height,false);this.setProjection(size.width/size.height);this.render();
        renderer.domElement.toBlob(blob=>blob?resolve({blob,...size}):reject(Error('PNG capture failed.')),'image/png');
      }catch(err){reject(err);}
      finally{selectedMeshes.forEach((m,i)=>m.material.emissive.copy(emissives[i]));renderer.setSize(original.x,original.y,false);renderer.setPixelRatio(ratio);this.setProjection(aspect);this.render();}
    });
  }
  render(){if(this.renderer&&this.scene&&this.camera)this.renderer.render(this.scene,this.camera);}
  pick(e){
    const b=this.renderer.domElement.getBoundingClientRect(); if(!b.width||!b.height)return;
    const mouse=new THREE.Vector2((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1),ray=new THREE.Raycaster();ray.setFromCamera(mouse,this.camera);
    const hits=ray.intersectObjects(this.meshes.filter(m=>m.visible),false);const hit=hits.find(h=>pointKept(h.point.toArray(),this.section));this.select(hit?.object.userData.element.id??null);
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
    this.studio.visibilityChanged();
    if(this.selected!==null&&!this.elements.get(this.selected)?.meshes.some(m=>m.visible))this.select(null);
    this.render();return visible;
  }
  dispose(){
    this.resizeObserver?.disconnect();this.controls?.removeEventListener('change',this.change);this.controls?.dispose();
    this.studio?.dispose();
    for(const mesh of this.meshes||[]){mesh.geometry.dispose();mesh.material.dispose();}
    if(this.renderer){const canvas=this.renderer.domElement;canvas.removeEventListener('pointerdown',this.down);canvas.removeEventListener('pointerup',this.up);this.renderer.dispose();this.renderer.forceContextLoss();canvas.remove();}
    this.meshes=[];this.elements?.clear();this.group?.clear();this.renderer=null;
  }
}

export function initIFCReader(sheetDesigner){
  const $=id=>document.getElementById(id),dialog=$('ifcGeometryDialog'),host=$('ifcGeometryHost'),status=$('ifcGeometryStatus'),select=$('ifcElementSelect'),details=$('ifcElementDetails'),storey=$('ifcStoreySelect'),type=$('ifcClassSelect'),count=$('ifcVisibleCount'),hide=$('btnIFCHide'),isolate=$('btnIFCIsolate'),reset=$('btnIFCResetVisibility');
  const intelligenceUI=createIntelligenceUI({inspector:$('ifcInspectorData'),scheduleHost:$('ifcScheduleData'),status:$('ifcScheduleStatus'),download:$('btnIFCScheduleCSV'),panel:$('ifcSchedulePanel')});
  let worker=null,timer=null,preview=null,generation=0,storeys=new Map(),hidden=new Set(),isolated=null,sourceName="";
  const sheetView=$('btnIFCAddSheetView'),sheetSchedule=$('btnIFCAddSheetSchedule');
  const presentationPanel=$('ifcPresentationPanel'),fields=$('ifcPresentationFields'),axis=$('ifcSectionAxis'),position=$('ifcSectionPosition'),side=$('ifcSectionSide'),explode=$('ifcExplode'),view=$('ifcViewPreset'),style=$('ifcRenderStyle'),pstatus=$('ifcPresentationStatus'),capture=$('btnIFCViewPNG');
  const studioPanel=$('ifcStudioPanel'),studioFields=$('ifcStudioFields'),lighting=$('ifcLighting'),exposure=$('ifcExposure'),shadows=$('ifcShadows'),finish=$('ifcFinish'),clearFinishes=$('btnIFCClearFinishes'),studioStatus=$('ifcStudioStatus');
  const resetStudioFields=()=>{lighting.value='original';exposure.value='0';shadows.checked=false;finish.value='source';finish.disabled=clearFinishes.disabled=true;$('ifcExposureValue').textContent='0 EV';studioStatus.textContent='';};
  const updateStudioStatus=()=>{
    if(!preview)return;
    const studio=preview.studio,s=studio.status(),selected=preview.selected;
    finish.disabled=selected==null||style.value==='clay';
    finish.value=studio.finishes.get(selected)||'source';
    clearFinishes.disabled=!s.finishCount;
    $('ifcExposureValue').textContent=`${s.exposure>0?'+':''}${s.exposure} EV`;
    const reflection=s.reflections?'Local reflections':s.reflectionFallback?'Reflections unavailable; direct lighting retained':'Direct lighting';
    const shadow=s.shadow.enabled?`Self-shadows · ${s.shadow.mapSize}px map`:s.shadows?`Shadows paused: ${s.shadow.reason}`:'Shadows off';
    studioStatus.textContent=`${reflection} · ${shadow} · ${s.finishCount} finish override${s.finishCount===1?'':'s'}${style.value==='clay'&&s.finishCount?' (masked by clay)':''}`;
  };
  const updateLighting=()=>{if(!preview)return;preview.studio.setState({lighting:lighting.value,exposure:Number(exposure.value),shadows:shadows.checked});updateStudioStatus();};
  lighting.onchange=shadows.onchange=exposure.onchange=updateLighting;
  exposure.oninput=()=>{$('ifcExposureValue').textContent=`${Number(exposure.value)>0?'+':''}${exposure.value} EV`;};
  finish.onchange=()=>{if(preview?.selected!=null){preview.studio.setFinish(preview.selected,finish.value);updateStudioStatus();}};
  clearFinishes.onclick=()=>{if(preview){preview.studio.clearFinishes();updateStudioStatus();}};
  $('btnIFCResetStudio').onclick=()=>{if(preview){preview.studio.reset();resetStudioFields();updateStudioStatus();}};
  let captureURL=null;
  const revokeCapture=()=>{if(captureURL){URL.revokeObjectURL(captureURL);captureURL=null;}};
  const resetPresentationFields=()=>{axis.value='off';position.value='50';side.value='lower';explode.value='0';view.value='perspective';style.value='source';position.disabled=side.disabled=true;$('ifcSectionValue').textContent='Off';$('ifcExplodeValue').textContent='0 m / level';pstatus.textContent='';};
  const updatePresentation=(fit=false)=>{
    if(!preview)return;
    const info=preview.applyPresentation({axis:axis.value,position:Number(position.value),side:side.value,explode:Number(explode.value),view:view.value,style:style.value},{fit});
    if(!info)return;
    position.disabled=side.disabled=axis.value==='off';explode.disabled=info.storeyCount<2;
    $('ifcSectionValue').textContent=info.section?`${position.value}% · ${info.section.fromMinimum.toFixed(2)} m`:'Off';
    $('ifcExplodeValue').textContent=`${info.step.toFixed(2)} m / level`;
    pstatus.textContent=info.section?'Section position is relative to the displayed model minimum.':info.storeyCount<2?'At least two assigned storeys are needed for separation.':'';
    updateStudioStatus();
  };
  axis.onchange=side.onchange=()=>updatePresentation();
  position.oninput=()=>updatePresentation();
  explode.oninput=()=>updatePresentation(true);
  view.onchange=style.onchange=()=>updatePresentation();
  $('btnIFCResetPresentation').onclick=()=>{resetPresentationFields();updatePresentation(true);};
  const scope=()=>tidy(`Storey: ${storey.selectedOptions[0]?.textContent||'All'}; Class: ${type.selectedOptions[0]?.textContent||'All'}; ${count.textContent}; hidden: ${hidden.size}; isolated: ${isolated??'none'}`,180);
  capture.onclick=async()=>{
    if(!preview)return;const token=generation;capture.disabled=sheetView.disabled=true;pstatus.textContent='Rendering PNG locally…';
    try{
      const {blob,width,height}=await preview.capturePNG();if(token!==generation)return;
      revokeCapture();captureURL=URL.createObjectURL(blob);const a=document.createElement('a');a.href=captureURL;a.download='archistudio-ifc-presentation.png';a.click();
      pstatus.textContent=`PNG captured · ${width} × ${height} px`;
    }catch(err){if(token===generation)pstatus.textContent=`PNG unavailable: ${String(err.message).slice(0,160)}`;}
    finally{if(token===generation){capture.disabled=false;sheetView.disabled=!sheetDesigner;}}
  };
  sheetView.onclick=async()=>{
    if(!preview||!sheetDesigner)return;
    if(!sheetDesigner.canCapture()){pstatus.textContent='Sheet view budget reached or PDF export active.';return;}
    const token=generation;
    const p=preview.presentation,s=preview.studio.status(),camera=view.selectedOptions[0]?.textContent||p.view;
    const title=`IFC ${camera}${p.axis!=='off'?' section':''}${p.explode>0?' exploded':''}`;
    const detail=tidy(`${camera} | ${p.axis==='off'?'Uncut':`${p.axis.toUpperCase()} ${p.position}% ${p.side} open cut`} | ${p.explode?$('ifcExplodeValue').textContent:'No separation'} | ${lighting.selectedOptions[0]?.textContent||s.lighting} / ${p.style} / ${s.exposure} EV${s.shadow.enabled?' / shadows':''} | ${count.textContent} | ${storey.value==='all'?'All storeys':storey.selectedOptions[0]?.textContent} / ${type.value==='all'?'All classes':type.value}`,220);
    const finishes=p.style==='clay'?[]:[...preview.studio.finishes].filter(([id])=>preview.elements.get(id)?.meshes.some(m=>m.visible)).map(([,k])=>k);
    const source=sourceName;capture.disabled=sheetView.disabled=true;pstatus.textContent='Capturing sheet view locally…';
    try{
      const output=await preview.capturePNG();if(token!==generation)return;
      const n=sheetDesigner.addView({...output,title,source,detail,finishes});
      pstatus.textContent=`View added to presentation sheets (${n}/8). Open Export → Presentation sheets after closing IFC.`;
    }catch(err){if(token===generation)pstatus.textContent=`Sheet view unavailable: ${String(err.message).slice(0,160)}`;}
    finally{if(token===generation){capture.disabled=false;sheetView.disabled=false;}}
  };
  sheetSchedule.onclick=()=>{
    if(!sheetDesigner)return;
    try{const snap=snapshotSchedule(intelligenceUI.getSchedule(),sourceName,scope());sheetDesigner.addSchedule(snap);pstatus.textContent='Published schedule added to sheets. Open Export → Presentation sheets after closing IFC.';}
    catch(err){pstatus.textContent=String(err.message).slice(0,160);}
  };
  const selectionActions=()=>{hide.disabled=isolate.disabled=preview?.selected==null;};
  const updateVisibility=()=>{
    if(!preview)return;
    const shown=preview.applyVisibility({storey:storey.value,type:type.value,hidden,isolated});
    select.replaceChildren(new Option('Select element',''));
    for(const e of shown.sort((a,b)=>a.type.localeCompare(b.type)||a.id-b.id))select.add(new Option(`${e.type} #${e.id} — ${e.name||'Unnamed'}`,String(e.id)));
    select.disabled=!shown.length;select.value=preview.selected==null?'':String(preview.selected);
    $('btnIFCFit').disabled=!shown.length;count.textContent=`${shown.length} of ${preview.elements.size} elements visible`;
    selectionActions();intelligenceUI.update(shown,storeys);sheetSchedule.disabled=!sheetDesigner||!intelligenceUI.getSchedule()?.elements;
  };
  const resetVisibility=()=>{hidden.clear();isolated=null;storey.value=type.value='all';updateVisibility();};
  const clearWork=()=>{worker?.terminate();worker=null;clearTimeout(timer);timer=null;};
  const cleanup=()=>{generation++;clearWork();intelligenceUI.reset();revokeCapture();resetPresentationFields();resetStudioFields();studioFields.disabled=true;studioPanel.open=false;fields.disabled=true;capture.disabled=sheetView.disabled=sheetSchedule.disabled=true;sourceName="";explode.disabled=true;presentationPanel.open=false;preview?.dispose();preview=null;host.replaceChildren();select.replaceChildren(new Option('Select element',''));select.disabled=true;$('btnIFCFit').disabled=true;storey.replaceChildren(new Option('All storeys','all'));type.replaceChildren(new Option('All classes','all'));storey.disabled=type.disabled=hide.disabled=isolate.disabled=reset.disabled=true;count.textContent='';details.textContent='';hidden.clear();isolated=null;storeys.clear();};
  const error=message=>{clearWork();$('btnIFCCancel').disabled=true;status.textContent=message;};
  const begin=async file=>{
    cleanup();const token=generation;sourceName=tidy(file.name,120);status.textContent='Opening local IFC geometry…';$('btnIFCCancel').disabled=false;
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
          preview=new IFCPreview(host,element=>{select.value=element?String(element.id):'';details.textContent=element?`${element.type} #${element.id}\n${element.name||'Unnamed'}\nGlobalId: ${element.guid||'not supplied'}\nStorey: ${storeys.get(element.storeyId)?.name||'Unassigned'}`:'Select an element in the model or list.';intelligenceUI.inspect(element);selectionActions();updateStudioStatus();});
          preview.load(data.parts);fields.disabled=false;studioFields.disabled=false;capture.disabled=false;sheetView.disabled=!sheetDesigner;updatePresentation();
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
  $('btnIFCFit').onclick=()=>{if(preview&&!preview.fit())pstatus.textContent='No visible mesh bounds remain at this section position.';};select.onchange=()=>preview?.select(select.value?Number(select.value):null);
  storey.onchange=type.onchange=()=>{isolated=null;updateVisibility();};
  hide.onclick=()=>{if(preview?.selected!=null){hidden.add(preview.selected);isolated=null;updateVisibility();}};
  isolate.onclick=()=>{if(preview?.selected!=null){isolated=preview.selected;updateVisibility();}};
  reset.onclick=resetVisibility;
}
