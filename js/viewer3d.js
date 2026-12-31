// viewer3d.js — Three.js scene: extrudes the 2D plan into a walkable, renderable 3D model.
import * as THREE from 'three';
import { OrbitControls } from '../lib/OrbitControls.js';
import { PointerLockControls } from '../lib/PointerLockControls.js';
import { GLTFExporter } from '../lib/exporters/GLTFExporter.js';
import { buildSiteObject } from './site.js';
import { SEASONS, solarPosition } from './solar.js';
import { regionOf } from './regions.js';
import { screenshotRatio, openingDetail } from './renderprofiles.js';

let renderer, scene, camera, orbit, walk;
let sunLight, hemiLight, ambientLight, floorMesh, ceilingMesh;
let wallGroup, roomGroup, lightGroup, detailGroup;
let cleanView = false, screenshotBusy = false;
let siteGroup = null, siteSig = '';
let compassGroup = null, sunPathGroup = null, elevGroup = null, servicesGroup = null, parkingGroup = null;

// rotate an x/z offset by the user's manual north angle (clockwise from plan-up)
function northRotate(x, z) {
  const θ = (project?.northDeg || 0) * Math.PI / 180;
  return [x * Math.cos(θ) - z * Math.sin(θ), x * Math.sin(θ) + z * Math.cos(θ)];
}
let sunHours = 12.5, season = 'dec';
// region defaults (Johannesburg for ZA) used until a site is set
let project = null;
let quality = 'draft';
let preset = 'day';
let mode = 'orbit';
const keys = {};

const MATERIALS = {
  walls: {
    white:    { color: 0xf2f0ec, roughness: .95, metalness: 0 },
    plaster:  { color: 0xd9c9a8, roughness: .95, metalness: 0 },
    brick:    { color: 0x9c4f38, roughness: .9,  metalness: 0 },
    concrete: { color: 0x8d8d8d, roughness: .85, metalness: 0 },
    wood:     { color: 0x8a5a33, roughness: .7,  metalness: 0 },
  },
  floor: {
    oak:      { color: 0xb98950, roughness: .55, metalness: 0 },
    tile:     { color: 0xd8d4cc, roughness: .35, metalness: .05 },
    concrete: { color: 0x777777, roughness: .5,  metalness: .05 },
    carpet:   { color: 0x5e6b7a, roughness: 1,   metalness: 0 },
  },
};

const PRESETS = {
  day:      { bg: 0x8fc1e3, sun: 0xfff1d6, sunI: 3.0, hemiI: 0.65, ambI: 0.25, exp: 1.0,  fog: [30, 140] },
  sunset:   { bg: 0xcf7a4e, sun: 0xff8033, sunI: 2.4, hemiI: 0.35, ambI: 0.15, exp: 0.95, fog: [25, 120] },
  overcast: { bg: 0x9aa7b0, sun: 0xdfe7ec, sunI: 1.0, hemiI: 0.95, ambI: 0.3,  exp: 0.9,  fog: [20, 100] },
  studio:   { bg: 0xd6d9d9, sun: 0xfff4e6, sunI: 2.1, hemiI: 1.0, ambI: 0.22, exp: 1.05, fog: [50, 200] },
  night:    { bg: 0x0b1020, sun: 0xa9c2ff, sunI: 0.35, hemiI: 0.12, ambI: 0.06, exp: 0.9, fog: [25, 110] },
};

export function init3D(container) {
  renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  container.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(60, container.clientWidth / container.clientHeight, 0.05, 3000);

  hemiLight = new THREE.HemisphereLight(0xffffff, 0x445566, 0.6);
  scene.add(hemiLight);
  ambientLight = new THREE.AmbientLight(0xffffff, 0.25);
  scene.add(ambientLight);
  sunLight = new THREE.DirectionalLight(0xffffff, 3);
  sunLight.castShadow = false;
  scene.add(sunLight);
  scene.add(sunLight.target);

  orbit = new OrbitControls(camera, renderer.domElement);
  orbit.enableDamping = true;
  orbit.dampingFactor = 0.08;

  walk = new PointerLockControls(camera, renderer.domElement);
  walk.addEventListener('unlock', () => { if (mode === 'walk') setMode('orbit'); });

  addEventListener('keydown', e => { keys[e.code] = true; });
  addEventListener('keyup',   e => { keys[e.code] = false; });

  addEventListener('resize', resize3D);
}

export function resize3D() {
  if (!renderer) return;
  const container = renderer.domElement.parentElement;
  const w = container.clientWidth, h = container.clientHeight;
  if (!w || !h) return;
  camera.aspect = w / h; camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}

export function setProject(p) { project = p; }

export function setMode(m) {
  mode = m;
  if (ceilingMesh) ceilingMesh.visible = (m === 'walk');
  if (m === 'walk') {
    orbit.enabled = false;
    const c = boundsCenter();
    camera.position.set(c.x, 1.6, c.z);
    walk.lock();
  } else {
    orbit.enabled = true;
    if (walk.isLocked) walk.unlock();
  }
}

export function setQuality(q) { quality = q; applyEnvironment(); }
export function setPreset(name) { preset = name; applyEnvironment(); }
export function setCleanView(on) {
  cleanView = Boolean(on);
  for (const g of [roomGroup, compassGroup, sunPathGroup]) if (g) g.visible = !cleanView;
}
/* ---------- viewcube: preset camera views ---------- */
export function setCameraView(key) {
  const b = planBounds();
  const cx = (b.minX + b.maxX) / 2, cz = -(b.minY + b.maxY) / 2;
  const size = Math.max(b.maxX - b.minX, b.maxY - b.minY, 8);
  const d = size * 1.2, h = Math.max(3, (project?.wallHeight || 2.7) * 1.4);
  orbit.target.set(cx, 1, cz);
  switch (key) {
    case 'top':   camera.position.set(cx, d * 2, cz + 0.01); break;
    case 'north': camera.position.set(cx, h, cz - d); break;
    case 'south': camera.position.set(cx, h, cz + d); break;
    case 'east':  camera.position.set(cx + d, h, cz); break;
    case 'west':  camera.position.set(cx - d, h, cz); break;
    default:      camera.position.set(cx + d, (project?.wallHeight || 2.7) * 3.2, cz + d * 1.2);
  }
  camera.lookAt(orbit.target);
  orbit.update();
}

export function setSunTime(hours) { sunHours = hours; applyEnvironment(); }
export function setSeason(key) { season = key; applyEnvironment(); }

function siteLatLon() {
  if (project?.site) return { lat: project.site.lat, lon: project.site.lon };
  const r = regionOf(project || {});
  return { lat: r.lat, lon: r.lon };
}

export function getSunDebug() {
  const { lat, lon } = siteLatLon();
  const p = solarPosition(lat, SEASONS[season].day, sunHours);
  return { lat, lon, season, hours: sunHours, azimuth: p.azimuth, elevation: p.elevation,
    compass: compassGroup ? compassGroup.children.filter(o => o.userData.label).map(o => o.userData.label) : [] };
}

function boundsCenter() {
  const b = planBounds();
  return new THREE.Vector3((b.minX + b.maxX) / 2, 1.6, -(b.minY + b.maxY) / 2);
}

function planBounds() {
  let minX = 0, minY = 0, maxX = 10, maxY = 8;
  if (project && project.walls.length) {
    minX = Infinity; minY = Infinity; maxX = -Infinity; maxY = -Infinity;
    for (const w of project.walls) {
      minX = Math.min(minX, w.x1, w.x2); maxX = Math.max(maxX, w.x1, w.x2);
      minY = Math.min(minY, w.y1, w.y2); maxY = Math.max(maxY, w.y1, w.y2);
    }
  }
  return { minX, minY, maxX, maxY };
}

/* ---------- build / rebuild geometry ---------- */
export function rebuild3D() {
  if (!project) return;
  if (wallGroup) { scene.remove(wallGroup); disposeGroup(wallGroup); }
  if (detailGroup) { scene.remove(detailGroup); disposeGroup(detailGroup); }
  if (roomGroup) { scene.remove(roomGroup); disposeGroup(roomGroup); }
  if (lightGroup) { scene.remove(lightGroup); disposeGroup(lightGroup); }
  if (floorMesh) { scene.remove(floorMesh); floorMesh.geometry.dispose(); floorMesh.material.dispose(); }
  if (ceilingMesh) { scene.remove(ceilingMesh); ceilingMesh.geometry.dispose(); ceilingMesh.material.dispose(); }

  const H = project.wallHeight, T = project.wallThickness;
  const b = planBounds();
  const W = Math.max(4, b.maxX - b.minX + 4), D = Math.max(4, b.maxY - b.minY + 4);
  const cx = (b.minX + b.maxX) / 2, cy = (b.minY + b.maxY) / 2;

  // floor + ceiling
  const fm = MATERIALS.floor[project.matFloor] || MATERIALS.floor.oak;
  floorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(W, 0.1, D),
    new THREE.MeshStandardMaterial({ color: fm.color, roughness: fm.roughness, metalness: fm.metalness })
  );
  floorMesh.position.set(cx, -0.05, -cy);
  floorMesh.receiveShadow = true;
  scene.add(floorMesh);

  ceilingMesh = new THREE.Mesh(
    new THREE.BoxGeometry(W, 0.05, D),
    new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.95 })
  );
  ceilingMesh.position.set(cx, H + 0.025, -cy);
  ceilingMesh.visible = (mode === 'walk'); // cutaway in orbit, closed ceiling when walking inside
  scene.add(ceilingMesh);

  // walls with openings
  wallGroup = new THREE.Group();
  detailGroup = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x45494b, roughness: 0.45, metalness: 0.12 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xa8d3dd, roughness: 0.16, metalness: 0, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
  const addDetail = (w, ux, uy, offset, y, width, height, depth, mat) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width,height,depth),mat);
    mesh.position.set(w.x1+ux*offset,y,-(w.y1+uy*offset));
    mesh.rotation.y = Math.atan2(uy,ux); mesh.castShadow = mat===frameMat; mesh.receiveShadow = mat===frameMat;
    detailGroup.add(mesh);
  };
  const wm = MATERIALS.walls[project.matWalls] || MATERIALS.walls.white;
  const wallMat = new THREE.MeshStandardMaterial({ color: wm.color, roughness: wm.roughness, metalness: wm.metalness });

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
      const m = new THREE.Mesh(new THREE.BoxGeometry(sl, sh, T), wallMat);
      const mx = w.x1 + ux * (s.a + sl / 2);
      const my = w.y1 + uy * (s.a + sl / 2);
      m.position.set(mx, s.y0 + sh / 2, -my);
      m.rotation.y = Math.atan2(uy, ux);
      m.castShadow = true; m.receiveShadow = true;
      wallGroup.add(m);
    }
  }
  scene.add(wallGroup);
  scene.add(detailGroup);
  if (!detailGroup.children.some(m=>m.material===glassMat)) glassMat.dispose();
  if (!detailGroup.children.some(m=>m.material===frameMat)) frameMat.dispose();

  // room markers (coloured discs) + night interior lights
  roomGroup = new THREE.Group();
  lightGroup = new THREE.Group();
  const palette = [0x7fb3fa, 0xfac97f, 0x9be29b, 0xe79bf0, 0xf09b9b, 0x9be2dd];
  project.rooms.forEach((r, i) => {
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(0.45, 40),
      new THREE.MeshBasicMaterial({ color: r.color || palette[i % palette.length], transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(r.x, 0.02, -r.y);
    roomGroup.add(disc);

    const pl = new THREE.PointLight(0xffd9a0, 0, 9, 1.6);
    pl.position.set(r.x, H - 0.35, -r.y);
    lightGroup.add(pl);
  });
  scene.add(roomGroup); roomGroup.visible = !cleanView;
  scene.add(lightGroup);

  // aim orbit camera sensibly
  const c = boundsCenter();
  orbit.target.copy(new THREE.Vector3(c.x, project.wallHeight / 2, c.z));
  camera.position.set(c.x + Math.max(9, (b.maxX - b.minX) * 1.4), project.wallHeight * 3.2, c.z + Math.max(9, (b.maxY - b.minY) * 1.6));

  syncSite();
  buildCompass();
  buildElevations();
  buildServices();
  buildParking();
  applyEnvironment();
}

/* ---------- parking: asphalt field, bay markings, flow arrows ---------- */
function buildParking() {
  if (parkingGroup) { scene.remove(parkingGroup); disposeGroup(parkingGroup); }
  parkingGroup = new THREE.Group();
  const pk = project.parking;
  if (pk && pk.visible !== false) {
    const lineMat = new THREE.LineBasicMaterial({ color: 0xf2f2f2 });
    const accMat = new THREE.MeshStandardMaterial({ color: 0x2f6fb3, roughness: 0.9 });
    for (const b of pk.bays) {
      const pts = b.poly.map(([x, y]) => new THREE.Vector3(x, 0.04, -y));
      pts.push(pts[0].clone());
      parkingGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat));
      if (b.accessible) {
        const shape = new THREE.Shape(b.poly.map(([x, y]) => new THREE.Vector2(x, y)));
        const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), accMat);
        m.rotation.x = -Math.PI / 2; // plan (x, y) -> ground (x, -y), face up
        m.position.y = 0.02;
        parkingGroup.add(m);
      }
    }
    const arrowMat = new THREE.MeshStandardMaterial({ color: 0xffd54a });
    for (const a of pk.arrows) {
      const from = new THREE.Vector3(a.x, 0.06, -a.y), to = new THREE.Vector3(a.x2, 0.06, -a.y2);
      const dir = to.clone().sub(from);
      const len = dir.length(); if (len < 0.1) continue;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, len, 10), arrowMat);
      cone.position.copy(from.clone().add(to).multiplyScalar(0.5));
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      parkingGroup.add(cone);
    }
    for (const [pt, label, color] of [[pk.entry, 'IN', '#38c172'], [pk.exit, 'OUT', '#ff5555']]) {
      const sp = textSprite(label, color);
      sp.scale.set(3, 3, 1);
      sp.position.set(pt.x, 0.8, -pt.y);
      parkingGroup.add(sp);
    }
  }
  scene.add(parkingGroup);
}

/* ---------- electrical & drainage markers ---------- */
function buildServices() {
  if (servicesGroup) { scene.remove(servicesGroup); disposeGroup(servicesGroup); }
  servicesGroup = new THREE.Group();
  const e = project.services?.electrical, d = project.services?.drainage;
  const H = project.wallHeight;
  const box = (w, h, t, color) => new THREE.Mesh(new THREE.BoxGeometry(w, h, t), new THREE.MeshStandardMaterial({ color }));
  const cyl = (r, h, color) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 16), new THREE.MeshStandardMaterial({ color }));

  if (e?.visible) for (const it of e.items) {
    let m;
    if (it.type === 'light') {
      m = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffcc55, emissiveIntensity: 0.8 }));
      m.position.set(it.x, H - 0.15, -it.y);
    } else if (it.type === 'outlet') { m = box(0.09, 0.09, 0.05, 0x38c172); m.position.set(it.x, 0.3, -it.y); }
    else if (it.type === 'switch') { m = box(0.08, 0.12, 0.04, 0xff9f43); m.position.set(it.x, 1.2, -it.y); }
    else if (it.type === 'db') { m = box(0.45, 0.6, 0.15, 0xbb3333); m.position.set(it.x, 1.6, -it.y); }
    if (m) servicesGroup.add(m);
  }

  if (d?.visible) {
    for (const l of d.lines) {
      const g = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(l.pts[0].x, 0.06, -l.pts[0].y),
        new THREE.Vector3(l.pts[1].x, 0.06, -l.pts[1].y),
      ]);
      servicesGroup.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xa5693a })));
    }
    for (const it of d.items) {
      let m;
      if (it.type === 'manhole') { m = cyl(0.35, 0.06, 0xa5693a); m.position.set(it.x, 0.03, -it.y); }
      else if (it.type === 'downpipe') { m = cyl(0.05, H, 0x4aa8ff); m.position.set(it.x, H / 2, -it.y); }
      else if (it.type === 'gully') { m = cyl(0.2, 0.1, 0x5ec4d8); m.position.set(it.x, 0.05, -it.y); }
      else if (it.type === 'soil') { m = cyl(0.08, 0.3, 0xa5693a); m.position.set(it.x, 0.15, -it.y); }
      if (m) servicesGroup.add(m);
    }
  }
  scene.add(servicesGroup);
}

/* ---------- imported elevation drawings as vertical reference planes ---------- */
function buildElevations() {
  if (elevGroup) { scene.remove(elevGroup); disposeGroup(elevGroup); }
  elevGroup = new THREE.Group();
  const b = planBounds();
  const cx = (b.minX + b.maxX) / 2, cz = -(b.minY + b.maxY) / 2;

  for (const el of (project.elevations || [])) {
    if (el.visible === false) continue;
    const img = new Image();
    img.onload = () => {
      const h = el.heightM || 3;
      const w = h * (img.width / img.height);
      const tex = new THREE.CanvasTexture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, transparent: true, fog: false })
      );
      mesh.position.y = h / 2;
      // place on the requested side, just outside the building; rotate with manual north
      const off = 0.5;
      let x = cx, z = cz, ry = 0;
      if (el.side === 'N') { z = -b.minY - off; }
      else if (el.side === 'S') { z = -b.maxY + off; }
      else if (el.side === 'E') { x = b.maxX + off; ry = Math.PI / 2; }
      else { x = b.minX - off; ry = Math.PI / 2; }
      const [rx, rz] = northRotate(x - cx, z - cz);
      mesh.position.x = cx + rx; mesh.position.z = cz + rz;
      mesh.rotation.y = ry + (project.northDeg || 0) * Math.PI / 180;
      elevGroup.add(mesh);
    };
    img.src = el.dataURL;
  }
  scene.add(elevGroup);
}

/* ---------- site terrain ---------- */
function syncSite() {
  const s = project.site;
  const sig = s ? [s.lat, s.lon, s.size, s.interval, s.showContours, s.n, s.min, s.max].join('|') : '';
  if (sig === siteSig) return;
  siteSig = sig;
  if (siteGroup) { scene.remove(siteGroup); disposeGroup(siteGroup); siteGroup = null; }
  if (s) {
    siteGroup = buildSiteObject(s, s.showContours !== false);
    scene.add(siteGroup);
  }
}

/* ---------- sun path arc + current sun marker ---------- */
function buildSunPath(cx, cz, lat) {
  if (sunPathGroup) { scene.remove(sunPathGroup); disposeGroup(sunPathGroup); }
  sunPathGroup = new THREE.Group();
  const R = 45;
  const pts = [];
  for (let h = 4; h <= 20; h += 0.25) {
    const p = solarPosition(lat, SEASONS[season].day, h);
    if (p.elevation <= 0) continue;
    const az = p.azimuth * Math.PI / 180, el = p.elevation * Math.PI / 180;
    const [ox, oz] = northRotate(Math.sin(az) * Math.cos(el) * R, -Math.cos(az) * Math.cos(el) * R);
    pts.push(new THREE.Vector3(cx + ox, Math.sin(el) * R, cz + oz));
  }
  if (pts.length > 1) {
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: 0xffcc66, transparent: true, opacity: 0.8, fog: false })
    );
    sunPathGroup.add(line);
  }
  // current sun position marker
  const now = solarPosition(lat, SEASONS[season].day, sunHours);
  if (now.elevation > 0) {
    const az = now.azimuth * Math.PI / 180, el = now.elevation * Math.PI / 180;
    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(1.3, 20, 20),
      new THREE.MeshBasicMaterial({ color: 0xffdd55, fog: false })
    );
    const [sx2, sz2] = northRotate(Math.sin(az) * Math.cos(el) * R, -Math.cos(az) * Math.cos(el) * R);
    sun.position.set(cx + sx2, Math.sin(el) * R, cz + sz2);
    sunPathGroup.add(sun);
  }
  scene.add(sunPathGroup); sunPathGroup.visible = !cleanView;
}

/* ---------- compass: N / E / S / W ground markers + north arrow ---------- */
function textSprite(text, color) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.font = 'bold 84px Segoe UI, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.strokeStyle = 'rgba(0,0,0,.65)'; g.lineWidth = 9; g.strokeText(text, 64, 68);
  g.fillStyle = color; g.fillText(text, 64, 68);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(c), transparent: true, fog: false, depthTest: false,
  }));
  sp.scale.set(2.6, 2.6, 1);
  sp.userData.label = text;
  return sp;
}

function buildCompass() {
  if (compassGroup) { scene.remove(compassGroup); disposeGroup(compassGroup); }
  compassGroup = new THREE.Group();
  const b = planBounds();
  const cx = (b.minX + b.maxX) / 2, cz = -(b.minY + b.maxY) / 2;
  const R = project.site
    ? project.site.size * 0.32
    : Math.max(b.maxX - b.minX, b.maxY - b.minY) / 2 + 6;

  const markers = [
    ['N', '#ff5555', cx, cz - R],   // north = -z
    ['E', '#ffffff', cx + R, cz],   // east  = +x
    ['S', '#ffffff', cx, cz + R],
    ['W', '#ffffff', cx - R, cz],
  ];
  for (const [label, color, ox0, oz0] of markers) {
    const [ox, oz] = northRotate(ox0 - cx, oz0 - cz);
    const sp = textSprite(label, color);
    sp.position.set(cx + ox, 1.2, cz + oz);
    compassGroup.add(sp);
  }
  const [ax, az2] = northRotate(0, -1);
  const arrow = new THREE.ArrowHelper(
    new THREE.Vector3(ax, 0, az2), new THREE.Vector3(cx, 0.25, cz), R * 0.8, 0xff5555, 1.6, 0.9
  );
  compassGroup.add(arrow);
  scene.add(compassGroup); compassGroup.visible = !cleanView;
}

function disposeGroup(g) {
  const geometries = new Set(), materials = new Set(), textures = new Set();
  g.traverse(o => {
    if (o.geometry) geometries.add(o.geometry);
    if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      materials.add(m);
      // All textures here are scene-owned (elevation and generated compass canvases).
      if (m.map) textures.add(m.map);
    }
  });
  for (const t of textures) t.dispose();
  for (const m of materials) m.dispose();
  for (const geometry of geometries) geometry.dispose();
}

/* ---------- environment / render look ---------- */
function applyEnvironment() {
  if (!scene || !project) return;
  const P = PRESETS[preset] || PRESETS.day;

  scene.background = new THREE.Color(P.bg);
  scene.fog = project.site
    ? new THREE.Fog(P.bg, 60, Math.max(600, project.site.size * 2.2))
    : new THREE.Fog(P.bg, P.fog[0], P.fog[1]);
  renderer.toneMappingExposure = P.exp;

  // real solar position for the site's latitude and the selected date / solar time
  const { lat } = siteLatLon();
  const sp = solarPosition(lat, SEASONS[season].day, sunHours);
  const az = sp.azimuth * Math.PI / 180, el = sp.elevation * Math.PI / 180;
  const R = 45;
  const b = planBounds();
  const cx = (b.minX + b.maxX) / 2, cy = (b.minY + b.maxY) / 2;
  const dir = new THREE.Vector3(
    Math.sin(az) * Math.cos(el),   // east  = +x
    Math.sin(el),                  // up    = +y
    -Math.cos(az) * Math.cos(el)   // north = -z
  );
  [dir.x, dir.z] = northRotate(dir.x, dir.z); // manual north offset applies to the sun too
  sunLight.position.set(cx + dir.x * R, Math.max(1, dir.y * R), -cy + dir.z * R);
  sunLight.target.position.set(cx, 0, -cy);
  sunLight.color.set(P.sun);

  // daylight fades realistically as the sun approaches / drops below the horizon
  const dayFactor = Math.max(0, Math.min(1, Math.sin(el) * 3));
  sunLight.intensity = P.sunI * dayFactor;
  hemiLight.intensity = P.hemiI * (0.2 + 0.8 * dayFactor);
  ambientLight.intensity = P.ambI * (0.3 + 0.7 * dayFactor);

  buildSunPath(cx, -cy, lat);

  // night: warm interior lamps on
  const nightOn = preset === 'night';
  if (lightGroup) lightGroup.children.forEach(l => { l.intensity = nightOn ? 6 : 0; });

  // quality
  const high = quality === 'high';
  renderer.setPixelRatio(high ? Math.min(devicePixelRatio, 2) : 1);
  sunLight.castShadow = high;
  if (high) {
    sunLight.shadow.mapSize.set(Math.min(2048, renderer.capabilities.maxTextureSize), Math.min(2048, renderer.capabilities.maxTextureSize));
    const ext = Math.max(b.maxX - b.minX, b.maxY - b.minY) / 2 + 6;
    sunLight.shadow.camera.left = -ext; sunLight.shadow.camera.right = ext;
    sunLight.shadow.camera.top = ext; sunLight.shadow.camera.bottom = -ext;
    sunLight.shadow.camera.far = 150;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.camera.updateProjectionMatrix();
    sunLight.shadow.normalBias = 0.02;
  }
  renderer.shadowMap.enabled = high;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
}

/* ---------- per-frame loop ---------- */
const clock = new THREE.Clock();
export function tick3D() {
  if (!renderer) return;
  const dt = Math.min(clock.getDelta(), 0.05);
  if (screenshotBusy) return;

  if (mode === 'walk' && walk.isLocked) {
    const speed = (keys['ShiftLeft'] || keys['ShiftRight']) ? 5.2 : 2.6;
    const fwd = (keys['KeyW'] ? 1 : 0) - (keys['KeyS'] ? 1 : 0);
    const side = (keys['KeyD'] ? 1 : 0) - (keys['KeyA'] ? 1 : 0);
    if (fwd || side) {
      const dir = new THREE.Vector3();
      camera.getWorldDirection(dir); dir.y = 0; dir.normalize();
      const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0));
      const move = new THREE.Vector3()
        .addScaledVector(dir, fwd)
        .addScaledVector(right, side)
        .normalize().multiplyScalar(speed * dt);
      // wall collision: raycast along intended move
      if (wallGroup && wallGroup.children.length) {
        const ray = new THREE.Raycaster(camera.position.clone(), move.clone().normalize(), 0, 0.45);
        if (ray.intersectObjects(wallGroup.children, false).length === 0) camera.position.add(move);
      } else camera.position.add(move);
    }
    if (keys['KeyQ']) camera.position.y = Math.max(0.4, camera.position.y - speed * dt);
    if (keys['KeyE']) camera.position.y = Math.min(project ? project.wallHeight - 0.2 : 6, camera.position.y + speed * dt);
  } else {
    orbit.update();
  }

  renderer.render(scene, camera);
}

export async function capture3D(scale = 1, limits = {}) {
  if (!renderer || screenshotBusy) throw new Error('Renderer unavailable or another capture is in progress.');
  const prevRatio = renderer.getPixelRatio();
  const size = renderer.getSize(new THREE.Vector2());
  const ratio = Math.min(screenshotRatio(size.x,size.y,scale===1?prevRatio:scale,renderer.capabilities.maxTextureSize),
    limits.maxSide?limits.maxSide/size.x:Infinity,limits.maxSide?limits.maxSide/size.y:Infinity,
    limits.maxPixels?Math.sqrt(limits.maxPixels/(size.x*size.y)):Infinity);
  screenshotBusy = true;
  try {
    renderer.setPixelRatio(ratio);
    renderer.render(scene,camera);
    const width=renderer.domElement.width,height=renderer.domElement.height;
    const blob = await new Promise((resolve,reject)=>renderer.domElement.toBlob(b=>b?resolve(b):reject(new Error('Image encoding failed.')),'image/png'));
    return {blob,width,height};
  } finally { renderer.setPixelRatio(prevRatio); screenshotBusy=false; renderer.render(scene,camera); }
}
export async function screenshot3D(name = 'render', scale = 1) {
  const {blob,width,height}=await capture3D(scale);
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`${name}.png`;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  return {width,height};
}

/* ---------- GLB export: the actual model (walls, floor, ceiling, rooms, site) ---------- */
export function exportGLB() {
  return new Promise((resolve, reject) => {
    const group = new THREE.Group();
    group.name = 'ArchiStudio';
    for (const g of [wallGroup, detailGroup, floorMesh, ceilingMesh, roomGroup, siteGroup, servicesGroup, parkingGroup]) {
      if (g) { const copy=g.clone(true); if (g===roomGroup) copy.visible=true; group.add(copy); }
    }
    new GLTFExporter().parse(
      group,
      result => resolve(result),   // ArrayBuffer (binary glTF)
      err => reject(err),
      { binary: true }
    );
  });
}
