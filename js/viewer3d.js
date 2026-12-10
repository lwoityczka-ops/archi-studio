// viewer3d.js — Three.js scene: extrudes the 2D plan into a walkable, renderable 3D model.
import * as THREE from 'three';
import { OrbitControls } from '../lib/OrbitControls.js';
import { PointerLockControls } from '../lib/PointerLockControls.js';
import { buildSiteObject } from './site.js';

let renderer, scene, camera, orbit, walk;
let sunLight, hemiLight, ambientLight, floorMesh, ceilingMesh;
let wallGroup, roomGroup, lightGroup;
let siteGroup = null, siteSig = '';
let project = null;
let quality = 'draft';
let preset = 'day';
let sunT = 0.55;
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
export function setSun(t) { sunT = t; applyEnvironment(); }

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
  scene.add(roomGroup);
  scene.add(lightGroup);

  // aim orbit camera sensibly
  const c = boundsCenter();
  orbit.target.copy(new THREE.Vector3(c.x, project.wallHeight / 2, c.z));
  camera.position.set(c.x + Math.max(9, (b.maxX - b.minX) * 1.4), project.wallHeight * 3.2, c.z + Math.max(9, (b.maxY - b.minY) * 1.6));

  syncSite();
  applyEnvironment();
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

function disposeGroup(g) {
  g.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose());
  });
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

  // sun position from slider: east -> west arc
  const az = THREE.MathUtils.lerp(-1.35, 1.35, sunT);      // radians across the sky
  const el = 0.35 + 0.75 * Math.sin(sunT * Math.PI);          // higher at midday
  const R = 40;
  const b = planBounds();
  const cx = (b.minX + b.maxX) / 2, cy = (b.minY + b.maxY) / 2;
  sunLight.position.set(cx + Math.sin(az) * R * Math.cos(el), R * Math.sin(el), -cy + Math.cos(az) * R * Math.cos(el));
  sunLight.target.position.set(cx, 0, -cy);
  sunLight.color.set(P.sun);
  sunLight.intensity = P.sunI;

  hemiLight.intensity = P.hemiI;
  ambientLight.intensity = P.ambI;

  // night: warm interior lamps on
  const nightOn = preset === 'night';
  if (lightGroup) lightGroup.children.forEach(l => { l.intensity = nightOn ? 6 : 0; });

  // quality
  const high = quality === 'high';
  renderer.setPixelRatio(high ? Math.min(devicePixelRatio, 2) : 1);
  sunLight.castShadow = high;
  if (high) {
    sunLight.shadow.mapSize.set(2048, 2048);
    const ext = Math.max(b.maxX - b.minX, b.maxY - b.minY) / 2 + 6;
    sunLight.shadow.camera.left = -ext; sunLight.shadow.camera.right = ext;
    sunLight.shadow.camera.top = ext; sunLight.shadow.camera.bottom = -ext;
    sunLight.shadow.camera.far = 150;
    sunLight.shadow.bias = -0.0005;
    if (sunLight.shadow.map) { sunLight.shadow.map.dispose(); sunLight.shadow.map = null; }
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

export function screenshot3D(name = 'render') {
  renderer.render(scene, camera);
  renderer.domElement.toBlob(blob => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${name}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });
}
