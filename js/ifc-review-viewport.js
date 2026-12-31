import * as THREE from 'three';
import { OrbitControls } from '../lib/OrbitControls.js';
import { REVIEW_COLORS, reviewFrames, indexReviewRows, unionReviewBounds, ifcCamera } from './ifc-review-visual-model.js';
const FOV=50,CAPTURE_SIZE=768;
const vector=v=>new THREE.Vector3().fromArray(v);
const center=b=>b.min.map((n,i)=>n+(b.max[i]-n)/2);
const radius=b=>Math.max(.05,Math.hypot(...b.max.map((n,i)=>n-b.min[i]))/2);
const finite=Number.isFinite;
function fitDistance(r,aspect){const vertical=FOV*Math.PI/360,horizontal=Math.atan(Math.tan(vertical)*Math.max(.05,aspect));return r*1.15/Math.sin(Math.min(vertical,horizontal));}
const defaultDirection=()=>new THREE.Vector3(1,.78,1).normalize();
class Pane {
  constructor(host,side,view,frame,rows,onPick,onChange){
    this.host=host;this.side=side;this.frame=frame;this.meshes=[];this.selected=null;this.bounds=view.bounds;this.rows=rows;
    try{
      this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});this.renderer.setPixelRatio(1);
      this.renderer.outputColorSpace=THREE.SRGBColorSpace;
      this.canvas=this.renderer.domElement;host.append(this.canvas);this.canvas.setAttribute('aria-label',side+' IFC revision geometry');this.canvas.setAttribute('role','img');
      this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0x182332);
      const ambient=new THREE.HemisphereLight(0xffffff,0x8190a5,1.9),light=new THREE.DirectionalLight(0xffffff,2.0);light.position.set(4,7,5);this.scene.add(ambient,light);
      this.camera=new THREE.PerspectiveCamera(FOV,1,.001,1000);this.controls=new OrbitControls(this.camera,this.canvas);this.controls.enableDamping=false;
      this.controls.minDistance=.005;this.controls.maxDistance=Math.max(10,frame.radius*30);
      // Keep origin translation in double precision before upload to GPU. Source matrices are untouched.
      for(const p of view.parts){
        const row=rows.get(p.element.id),status=row?.status||'identity unresolved';
        const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(p.positions,3));geometry.setAttribute('normal',new THREE.BufferAttribute(p.normals,3));geometry.setIndex(new THREE.BufferAttribute(p.indices,1));
        const material=new THREE.MeshStandardMaterial({color:REVIEW_COLORS[status]??REVIEW_COLORS['identity unresolved'],roughness:.95,metalness:0,side:THREE.DoubleSide});
        const mesh=new THREE.Mesh(geometry,material);mesh.matrix.fromArray(p.matrix);for(let i=0;i<3;i++)mesh.matrix.elements[12+i]-=frame.origin[i];mesh.matrixAutoUpdate=false;
        mesh.userData={stepId:p.element.id,row,status};this.meshes.push(mesh);this.scene.add(mesh);
      }
      this.scene.updateMatrixWorld(true);
      this.change=()=>{this.render();onChange(this);};this.controls.addEventListener('change',this.change);
      this.down=e=>{this.pointer=[e.clientX,e.clientY,e.button];};
      this.up=e=>{const start=this.pointer;this.pointer=null;if(!start||start[2]!==0||Math.hypot(start[0]-e.clientX,start[1]-e.clientY)>5)return;
        const b=this.canvas.getBoundingClientRect();if(!b.width||!b.height)return;
        const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1),this.camera);
        const hit=ray.intersectObjects(this.meshes.filter(m=>m.visible),false)[0];if(hit?.object.userData.row)onPick(hit.object.userData.row,side);
      };
      this.cancel=()=>{this.pointer=null;};this.canvas.addEventListener('pointerdown',this.down);this.canvas.addEventListener('pointerup',this.up);this.canvas.addEventListener('pointercancel',this.cancel);
      this.lost=e=>{e.preventDefault();this.contextLost=true;host.dataset.contextLost='true';};this.canvas.addEventListener('webglcontextlost',this.lost);
      this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(host);this.resize();
    }catch(error){this.dispose();throw error;}
  }
  resize(){
    if(!this.renderer||this.contextLost)return;
    const w=this.host.clientWidth,h=this.host.clientHeight;if(!w||!h)return;
    const scale=Math.min(1,1024/Math.max(w,h));this.renderer.setSize(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)),false);
    this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.render();
  }
  render(){if(this.renderer&&!this.contextLost)this.renderer.render(this.scene,this.camera);}
  place(target,r,dir=defaultDirection(),aspect=this.camera.aspect){
    const distance=fitDistance(r,aspect);this.controls.target.copy(vector(target));this.camera.position.copy(this.controls.target).addScaledVector(dir,distance);
    this.camera.near=Math.max(.0001,Math.min(r*.01,distance*.02));this.camera.far=Math.max(100,this.frame.radius*12+distance+this.controls.target.length());
    this.controls.maxDistance=Math.max(10,this.frame.radius*30,distance*3);this.camera.updateProjectionMatrix();this.controls.update();this.render();
  }
  localCenter(box){return center(box).map((n,i)=>n-this.frame.origin[i]);}
  setSelected(row){this.selected=row;for(const m of this.meshes){const yes=!!row&&m.userData.row===row;m.material.emissive.setHex(yes?0x725c16:0x000000);}this.render();}
  setVisibility(attention){for(const m of this.meshes)m.visible=!attention||m.userData.status!=='not flagged'||m.userData.row===this.selected;this.render();}
  canCapture(row){return !!row?.[this.side]?.shape&&this.meshes.some(m=>m.userData.row===row)&&!this.contextLost;}
  capture(row){
    if(!this.canCapture(row))throw Error('Selected element has no available source mesh.');
    return this.captureBounds(row[this.side].shape,m=>m.userData.row===row);
  }
  captureBounds(shape,selected){
    const local=this.localCenter(shape),r=radius(shape),camera=new THREE.PerspectiveCamera(FOV,1,Math.max(.0001,r*.002),Math.max(100,this.frame.radius*12+Math.hypot(...local)));
    // Dedicated square image: horizontal and vertical FOV agree at 50 degrees,
    // and focus on the selected actual element rather than capturing a cropped UI.
    const dir=this.camera.position.clone().sub(this.controls.target).normalize();
    if(dir.lengthSq()<.5)dir.copy(defaultDirection());
    const target=vector(local);camera.position.copy(target).addScaledVector(dir,fitDistance(r,1));
    // Orbit near poles may make world up collinear; choose the current camera up vector.
    camera.up.set(0,1,0).applyQuaternion(this.camera.quaternion).normalize();camera.lookAt(target);camera.updateMatrixWorld(true);
    const direction=camera.getWorldDirection(new THREE.Vector3()).toArray(),up=new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion).toArray();
    const exported=ifcCamera(camera.position.toArray(),direction,up,this.frame.origin);
    const size=this.renderer.getSize(new THREE.Vector2()),visibility=this.meshes.map(m=>m.visible),emissive=this.meshes.map(m=>m.material.emissive.clone());
    try{
      for(const m of this.meshes){m.visible=true;m.material.emissive.setHex(selected(m)?0x725c16:0);}
      this.renderer.setSize(CAPTURE_SIZE,CAPTURE_SIZE,false);this.renderer.render(this.scene,camera);
      if(this.contextLost)throw Error('WebGL context unavailable for viewpoint.');
      const url=this.canvas.toDataURL('image/png');if(!url.startsWith('data:image/png;base64,'))throw Error('PNG snapshot failed.');
      const png=Uint8Array.from(atob(url.slice(22)),ch=>ch.charCodeAt(0));
      if(png.length>2*1024*1024||png.length<100)throw Error('Snapshot exceeds issue image budget or is empty.');
      return {camera:exported,png,width:CAPTURE_SIZE,height:CAPTURE_SIZE};
    }finally{
      this.meshes.forEach((m,i)=>{m.visible=visibility[i];m.material.emissive.copy(emissive[i]);});this.renderer.setSize(size.x,size.y,false);this.render();
    }
  }
  dispose(){
    this.resizeObserver?.disconnect();this.controls?.removeEventListener('change',this.change);this.controls?.dispose();
    for(const m of this.meshes){m.geometry.dispose();m.material.dispose();this.scene?.remove(m);}this.meshes=[];
    if(this.canvas){this.canvas.removeEventListener('pointerdown',this.down);this.canvas.removeEventListener('pointerup',this.up);this.canvas.removeEventListener('pointercancel',this.cancel);this.canvas.removeEventListener('webglcontextlost',this.lost);}
    if(this.renderer){this.renderer.dispose();this.renderer.forceContextLoss();this.canvas?.remove();this.renderer=null;}
    if(this.host)delete this.host.dataset.contextLost;
  }
}
export class RevisionViewport {
  constructor(hosts,visual,report,onPick){
    this.panes={};this.report=report;this.shared=report.settings.sharedFrame===true;this.syncing=true;this.attention=false;this.selected=null;
    this.frames=reviewFrames(visual.prior.bounds,visual.current.bounds,this.shared);
    this.index=indexReviewRows(report);
    try{
      for(const side of ['prior','current'])this.panes[side]=new Pane(hosts[side],side,visual[side],this.frames[side],this.index[side],onPick,p=>this.sync(p));
      this.syncing=false;this.fit();
    }catch(error){this.dispose();throw error;}
  }
  sync(source){
    if(this.syncing||!this.shared)return;
    const target=this.panes[source.side==='prior'?'current':'prior'];if(!target)return;
    this.syncing=true;
    try{target.camera.position.copy(source.camera.position);target.controls.target.copy(source.controls.target);target.camera.near=source.camera.near;target.camera.far=source.camera.far;target.camera.updateProjectionMatrix();target.controls.update();target.render();}
    finally{this.syncing=false;}
  }
  fit(){
    this.syncing=true;
    try{const common=Math.min(...Object.values(this.panes).map(p=>p.camera.aspect));for(const p of Object.values(this.panes))p.place([0,0,0],p.frame.radius,defaultDirection(),this.shared?common:p.camera.aspect);}
    finally{this.syncing=false;}
  }
  select(row){this.selected=row;for(const p of Object.values(this.panes)){p.setSelected(row);p.setVisibility(this.attention);}}
  focus(row=this.selected){
    if(!row)return false;const shapes=['prior','current'].map(side=>row[side]?.shape||null);if(!shapes.some(Boolean))return false;
    this.syncing=true;
    try{
      if(this.shared){const b=unionReviewBounds(shapes),common=Math.min(...Object.values(this.panes).map(p=>p.camera.aspect));const dir=this.panes.prior.camera.position.clone().sub(this.panes.prior.controls.target).normalize();for(const p of Object.values(this.panes))p.place(p.localCenter(b),radius(b),dir,common);}
      else for(const [i,side] of ['prior','current'].entries())if(shapes[i]){const p=this.panes[side],dir=p.camera.position.clone().sub(p.controls.target).normalize();p.place(p.localCenter(shapes[i]),radius(shapes[i]),dir);}
      return true;
    }finally{this.syncing=false;}
  }
  filter(attention){this.attention=attention;for(const p of Object.values(this.panes))p.setVisibility(attention);}
  canCapture(row,side){return !!this.panes[side]?.canCapture(row);}
  capture(row,side){return this.panes[side].capture(row);}
  dispose(){for(const p of Object.values(this.panes||{}))p.dispose();this.panes={};this.report=null;this.index=null;this.selected=null;}
}

// A single-source diagnostic workspace uses the same source-coordinate Pane,
// without inventing a prior revision. Both selected elements are shown together.
export class ClashViewport {
  constructor(host,view,onPick){
    this.elements=new Map();this.pane=null;
    for(const p of view.parts){
      const id=p.element.id,e=this.elements.get(id);
      if(e)e.shape=unionReviewBounds([e.shape,p.bounds]);
      else this.elements.set(id,{...p.element,shape:p.bounds});
    }
    const rows=new Map([...this.elements].map(([id,e])=>[id,{status:'not flagged',current:e}]));
    const frame=reviewFrames(null,view.bounds,false).current;
    try{
      this.pane=new Pane(host,'current',view,frame,rows,r=>onPick(r.current.id),()=>{});
      this.pane.canvas.setAttribute('aria-label','IFC clash screening model');this.fit();
    }catch(error){this.dispose();throw error;}
  }
  fit(){this.pane?.place([0,0,0],this.pane.frame.radius);}
  select(ids=[],isolate=false,focus=false){
    if(!this.pane)return;
    const set=new Set(ids);
    for(const m of this.pane.meshes){
      const pos=ids.indexOf(m.userData.stepId);
      m.material.color.setHex(pos===0?0xe96b75:pos===1?0x37c899:0x9baab9);
      m.material.emissive.setHex(pos===0?0x4d161b:pos===1?0x0c3529:0);
      m.visible=!isolate||!ids.length||set.has(m.userData.stepId);
    }
    if(focus&&ids.length){
      const b=unionReviewBounds(ids.map(id=>this.elements.get(id)?.shape));
      if(b){const p=this.pane,dir=p.camera.position.clone().sub(p.controls.target).normalize();p.place(p.localCenter(b),radius(b),dir);}
    }
    this.pane.render();
  }
  capture(ids){
    if(!this.pane||this.pane.contextLost||ids.length!==2||ids.some(id=>!this.elements.get(id)?.uniqueGuid))throw Error('Both elements require valid unique IFC IDs and a live source viewport.');
    const b=unionReviewBounds(ids.map(id=>this.elements.get(id).shape));const set=new Set(ids);
    return this.pane.captureBounds(b,m=>set.has(m.userData.stepId));
  }
  dispose(){this.pane?.dispose();this.pane=null;this.elements.clear();}
}
