// Shared metric concept geometry: viewport and detached offline shell use the same builder.
import * as THREE from '../lib/three.module.min.js';
import {openingDetail} from './renderprofiles.js';
import {classicMaterialProfile,materialProfile,metricBoxUV} from './concept-render-profiles.js';

export function conceptPlanBounds(project){
 let minX=0,minY=0,maxX=10,maxY=8;
 if(project?.walls?.length){minX=Infinity;minY=Infinity;maxX=-Infinity;maxY=-Infinity;
 for(const w of project.walls){minX=Math.min(minX,w.x1,w.x2);maxX=Math.max(maxX,w.x1,w.x2);minY=Math.min(minY,w.y1,w.y2);maxY=Math.max(maxY,w.y1,w.y2);}}
 return {minX,minY,maxX,maxY};
}

// Strict bounded export contract; legacy viewport behavior remains unchanged.
export function validateShellProject(p){
 if(!p||!Array.isArray(p.walls)||!Array.isArray(p.doors)||!Array.isArray(p.windows)||!p.walls.length)throw Error('A concept wall model is required.');
 const parts=p.walls.length+8*(p.doors.length+p.windows.length)+2;
 if(p.walls.length>2500||parts>2000)throw Error('Textured shell part limit exceeded.');
 if(!Number.isFinite(p.wallHeight)||p.wallHeight<.2||p.wallHeight>30||!Number.isFinite(p.wallThickness)||p.wallThickness<.01||p.wallThickness>3)throw Error('Invalid wall dimensions.');
 const hosts=new Map(),ids=new Set();
 for(const w of p.walls){
  if(!w||!Number.isSafeInteger(w.id)||ids.has(w.id))throw Error('Invalid or duplicate wall identity.');
  if(![w.x1,w.x2,w.y1,w.y2].every(x=>Number.isFinite(x)&&Math.abs(x)<=10000))throw Error('Invalid wall coordinate.');
  const length=Math.hypot(w.x2-w.x1,w.y2-w.y1);if(length<.01)throw Error('Invalid wall length.');
  ids.add(w.id);hosts.set(w.id,{length,openings:[]});
 }
 const b=conceptPlanBounds(p);if(Math.hypot(b.maxX-b.minX,b.maxY-b.minY,p.wallHeight)>200)throw Error('Textured shell dimension limit exceeded.');
 for(const [rows,kind] of [[p.doors,'door'],[p.windows,'window']])for(const o of rows){
  if(!o||!Number.isSafeInteger(o.id)||ids.has(o.id))throw Error('Invalid or duplicate opening identity.');
  const h=hosts.get(o.wallId);if(!h)throw Error('Opening host missing.');
  const d=openingDetail({...o,kind},h.length,p.wallHeight,p.wallThickness);
  if(!d||o.t*h.length<=.01||(1-o.t)*h.length<=.01)throw Error('Invalid opening dimensions or extent.');
  const a=d.center-d.width/2,z=d.center+d.width/2;
  if(h.openings.some(([x,y])=>a<y-1e-8&&z>x+1e-8))throw Error('Overlapping hosted openings.');
  h.openings.push([a,z]);ids.add(o.id);
 }
 return {parts,bounds:b};
}

export function buildConceptShell(project,{bounds=conceptPlanBounds(project),ceilingVisible=true}={}){
  const H = project.wallHeight, T = project.wallThickness;
  const b = bounds;
  const W = Math.max(4, b.maxX - b.minX + 4), D = Math.max(4, b.maxY - b.minY + 4);
  const cx = (b.minX + b.maxX) / 2, cy = (b.minY + b.maxY) / 2;

  // floor + ceiling
  const fm = classicMaterialProfile('floor',project.matFloor);
  const floorMesh = new THREE.Mesh(
    metricBoxUV(new THREE.BoxGeometry(W,0.1,D),materialProfile('floor',project.matFloor).period,{x:cx-W/2,y:-.1,depth:-cy-D/2}),
    new THREE.MeshStandardMaterial({ color: fm.color, roughness: fm.roughness, metalness: fm.metalness })
  );
  floorMesh.position.set(cx, -0.05, -cy);
  floorMesh.receiveShadow = true;
  floorMesh.name = "Floor";

  const ceilingMesh = new THREE.Mesh(
    new THREE.BoxGeometry(W, 0.05, D),
    new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.95 })
  );
  ceilingMesh.position.set(cx, H + 0.025, -cy);
  ceilingMesh.visible = ceilingVisible; // cutaway in orbit, closed ceiling when walking inside
  ceilingMesh.name = "Ceiling";

  // walls with openings
  const wallGroup = new THREE.Group();
  const detailGroup = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x45494b, roughness: 0.45, metalness: 0.12 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xa8d3dd, roughness: 0.16, metalness: 0, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
  const addDetail = (w, ux, uy, offset, y, width, height, depth, mat) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width,height,depth),mat);
    mesh.position.set(w.x1+ux*offset,y,-(w.y1+uy*offset));
    mesh.rotation.y = Math.atan2(uy,ux); mesh.castShadow = mat===frameMat; mesh.receiveShadow = mat===frameMat;
    mesh.name = mat===glassMat ? "Concept glazing" : "Concept frame";
    detailGroup.add(mesh);
  };
  const wm = classicMaterialProfile('walls',project.matWalls);
  const wallMat = new THREE.MeshStandardMaterial({ color: wm.color, roughness: wm.roughness, metalness: wm.metalness });
  const wallPeriod=materialProfile('walls',project.matWalls).period;

  const openings = new Map(); // wallId -> sorted openings
  const collect = (arr, kind) => {
    for (const o of arr) {
      if (!openings.has(o.wallId)) openings.set(o.wallId, []);
      openings.get(o.wallId).push({ ...o, kind });
    }
  };
  collect(project.doors, 'door');
  collect(project.windows, 'window');
  for (const list of openings.values()) {
    list.sort((a, b2) => a.t - b.t);
    // drop openings that fall outside the wall after edits
  }

  for (const w of project.walls) {
    const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
    if (len < 0.01) continue;
    const ux = (w.x2 - w.x1) / len, uy = (w.y2 - w.y1) / len;
    const ops = (openings.get(w.id) || []).filter(o => o.t * len > 0.01 && (1 - o.t) * len > 0.01);

    // Concept opening visualization, not manufactured frame or glazing specification.
    for (const o of ops) {
      const d = openingDetail(o,len,H,T); if (!d) continue;
      const {center,bottom,width,height,bar,depth,glass} = d;
      for (const sign of [-1,1]) addDetail(w,ux,uy,center+sign*(width-bar)/2,bottom+height/2,bar,height,depth,frameMat);
      addDetail(w,ux,uy,center,bottom+height-bar/2,width,bar,depth,frameMat);
      if (glass) {
        addDetail(w,ux,uy,center,bottom+bar/2,width,bar,depth,frameMat);
        addDetail(w,ux,uy,center,bottom+height/2,width-2*bar,height-2*bar,Math.min(depth,0.012),glassMat);
      }
    }
    // solid spans between openings
    let cursor = 0;
    const spans = [];
    for (const o of ops) {
      const oStart = o.t * len - o.width / 2;
      const oEnd = o.t * len + o.width / 2;
      if (oStart > cursor) spans.push({ a: cursor, b: oStart, y0: 0, y1: H });
      if (o.kind === 'door') {
        if (H > o.height) spans.push({ a: oStart, b: oEnd, y0: o.height, y1: H });
      } else {
        if (o.sill > 0) spans.push({ a: oStart, b: oEnd, y0: 0, y1: o.sill });
        const top = o.sill + o.height;
        if (H > top) spans.push({ a: oStart, b: oEnd, y0: top, y1: H });
      }
      cursor = Math.max(cursor, oEnd);
    }
    if (len - cursor > 0.005) spans.push({ a: cursor, b: len, y0: 0, y1: H });

    for (const s of spans) {
      const sl = s.b - s.a;
      const sh = s.y1 - s.y0;
      if (sl < 0.005 || sh < 0.005) continue;
      const m = new THREE.Mesh(metricBoxUV(new THREE.BoxGeometry(sl,sh,T),wallPeriod,{x:s.a,y:s.y0,depth:0}),wallMat);
      const mx = w.x1 + ux * (s.a + sl / 2);
      const my = w.y1 + uy * (s.a + sl / 2);
      m.position.set(mx, s.y0 + sh / 2, -my);
      m.rotation.y = Math.atan2(uy, ux);
      m.castShadow = true; m.receiveShadow = true;
      m.name = "Wall "+w.id;
      m.userData={sourceRole:"wall",wallId:w.id,uvX:s.a,uvY:s.y0};
      wallGroup.add(m);
    }
  }
  wallGroup.name = "Walls";
  detailGroup.name = "Opening details";
  const usedGlass=detailGroup.children.some(m=>m.material===glassMat);if(!usedGlass)glassMat.dispose();
  const usedFrame=detailGroup.children.some(m=>m.material===frameMat);if(!usedFrame)frameMat.dispose();
  const usedWall=wallGroup.children.length>0;if(!usedWall)wallMat.dispose();

  return {floorMesh,ceilingMesh,wallGroup,detailGroup,wallMat:usedWall?wallMat:null,frameMat:usedFrame?frameMat:null,glassMat:usedGlass?glassMat:null};
}
export function disposeConceptShell(s){
 const geometries=new Set(),materials=new Set();for(const g of [s.wallGroup,s.detailGroup,s.floorMesh,s.ceilingMesh])g.traverse(o=>{
  if(o.geometry)geometries.add(o.geometry);if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);
 });
 for(const g of geometries)g.dispose();for(const m of materials)m.dispose();
}
