import {blankDocuments,validateDocuments} from './document-coordination.js';
import {initDocumentCoordination} from './document-coordination-ui.js';
import {blankIssues,validateIssueRegister} from './architectural-issues.js';
import {initArchitecturalIssues} from './architectural-issues-ui.js';
import {blankCoordination,validateCoordination} from './space-coordination.js';
import {initSpaceCoordination} from './space-coordination-ui.js';
import {blankSpaces,validateSavedSpaces} from './bim-space-authoring.js';
import {initBIMSpaces} from './bim-space-ui.js';
import {createQARegistry,qaBinding} from './project-qa.js';
import {initProjectQA} from './project-qa-ui.js';
import {initCinematic} from './cinematic-ui.js';
import {normalizeSequence} from './cinematic-walkthrough.js';
import {initVisualScene} from './visual-scene-ui.js';
import {normalizeVisualScene} from './visual-scene.js';
import {exportTexturedShellGLB} from './textured-glb.js';
// app.js — 2D plan editor, project state, undo, import/calibration, save/load, UI glue.
import { init3D, setProject, rebuild3D, tick3D, setMode, setPreset, setSunTime, setSeason, setQuality, setConceptStudio, getConceptRenderStatus, benchmarkConceptRender, screenshot3D, capture3D, resize3D, getSunDebug, setCameraView, exportGLB, setCleanView } from './viewer3d.js';
import { studioSettings } from './concept-render-profiles.js';
import { normalizeBrief } from './precedent-intelligence.js';
import { blankProgramme, normalizeProgramme } from './room-programme.js';
import { initSpaceReconciliation } from './space-reconciliation-ui.js';
import { blankRoomData, normalizeRoomData } from './room-data-sheets.js';
import { initRoomDataSheets } from './room-data-ui.js';
import { initRoomProgramme } from './room-programme-ui.js';
import { initPrecedentStudio } from './precedent-ui.js';
import { createIFCLineage, validLineage, nextProjectId } from './ifc-identity.js';
import { initIFCRevisionReview } from './ifc-revision-ui.js';
import { initIFCClashReview } from './ifc-clash-ui.js';
import { buildIFC, inspectIFC, IFC_MAX_BYTES } from './bim.js';
import { initIFCReader } from './ifc-viewer.js';
import { initSheetDesigner } from './sheet-ui.js';
import { downloadText, downloadBlob, buildDXF, buildAIBrief } from './exporters.js';
import { autoElectrical, autoDrainage, servicesSchedule } from './services.js';
import { autoParking } from './parking.js';
import { parseSchedule, generateLayout } from './layoutgen.js';
import { parseVoiceBrief, suggestSpaces } from './voicegen.js';
import { buildVideoPackage, buildVideoCSV, buildVideoSRT } from './videogen.js';
import { inspectPDF, renderPDFPage, parseDXF } from './importers.js';
import { NATIVE_MAX_BYTES, parseNativeDXF, buildNativeDXF, validateNativeReference, nativeBounds, nativeSnapPoints, traceNativePath, nativeViewportTransform } from './native-cad.js';
import { loadRevisionSource, compareRevisions, makeRevisionPreview, makeRevisionSheet, buildRevisionCSV, buildRevisionDXF, buildRevisionPDF } from './revisions.js';
import { auditProject, runParkingStudy, researchCandidate, paramsLabel, buildExperimentCSV, buildResearchJSON, buildResearchReport, buildKimiHandoff } from './research.js';
import { REGIONS, regionOf } from './regions.js';
import { geocodeAddress, elevationGrid } from './site.js';
import { SEASONS, sunTimes, formatHour } from './solar.js';

const $ = id => document.getElementById(id);

/* ================= STATE ================= */
const state = {
  projectName: 'Client Showhouse',
  ifcLineage: createIFCLineage(), // stable, private random project namespace for IFC revision exchange
  region: 'ZA', // South Africa is the default market; selectable for worldwide use
  wallHeight: 2.7,
  wallThickness: 0.15,
  matWalls: 'white',
  matFloor: 'oak',
  cinematicSequence: null, // detached camera sequence, bound to exact scene
  visualScene: null, // detached offline scene styling, never BIM
  renderStudio: studioSettings(), // presentation state, not BIM/material assignment
  walls: [],    // {id,x1,y1,x2,y2} metres
  doors: [],    // {id,wallId,t,width,height}
  windows: [],  // {id,wallId,t,width,sill,height}
  rooms: [],    // {id,x,y,name,color}
  planImage: null, // {dataURL,w,h}
  imgMetersPerPixel: null, // calibration; null = assume image is 12 m wide
  importMeta: null, // source format, PDF page or DXF units/layers/warnings
  nativeReference: null, // separate analytic 2D WCS source, never semantic walls
  voiceBrief: '', // natural-language mock-up brief; audio itself is never stored
  voiceMeta: null, // parsed rooms/features and disclosed dimension assumptions
  site: null, // {address,lat,lon,size,interval,showContours,n,values,min,max}
  northDeg: 0, // manual north: clockwise angle of true north from the top of the plan
  northConfirmed: false, // explicit user confirmation; zero degrees alone is not evidence
  elevations: [], // imported elevation drawings {id,side,name,dataURL,heightM,visible}
  services: { electrical: { items: [], visible: true }, drainage: { items: [], lines: [], visible: true } },
  parking: null, // commercial parking layout from autoParking()
  research: { run: null, notes: [] }, // local experiment ledger + shared decisions; saved with the project
  roomDataSheets: blankRoomData(), // saved programme-bound requirements, independent of model
  architecturalIssues: blankIssues(),
  documentCoordination: blankDocuments(),
  spaceCoordination: blankCoordination(), // explicit programme/space coordination and one comparison baseline
  bimSpaces: blankSpaces(), // explicit, source-bound semantic space occurrences
  roomProgramme: blankProgramme(), // explicit planning assumptions, independent of geometry
  clientBrief: normalizeBrief(), // sector-specific local briefing decisions, selected precedent snapshots
};
const qaRegistry=createQARegistry();
const beginQAReceipt=(kind,context=null,meta={})=>qaRegistry.begin(kind,()=>qaBinding(state,kind,context),meta);
let nextId = 1;
const uid = () => nextId++;

const undoStack = [];
function snapshot() {
  return {reference:state.nativeReference,data:JSON.stringify({
    walls: state.walls, doors: state.doors, windows: state.windows,
    rooms: state.rooms, wallHeight: state.wallHeight, wallThickness: state.wallThickness,
    imgMetersPerPixel: state.imgMetersPerPixel, planImage: state.planImage, importMeta: state.importMeta,
    voiceBrief: state.voiceBrief, voiceMeta: state.voiceMeta, parking: state.parking,
  })};
}
function pushUndo() { undoStack.push(snapshot()); if (undoStack.length > 60) undoStack.shift(); }
function undo() {
  const s = undoStack.pop();
  if (!s) { toast('Nothing to undo'); return; }
  const d = JSON.parse(s.data),referenceChanged=state.nativeReference!==s.reference;
  Object.assign(state, d);state.nativeReference=s.reference;if(referenceChanged)cachedNative=null;
  selection = null;
  rebuildAndRedraw(); updateProps();
  if(referenceChanged&&!is3D)zoomFit();
}

/* ================= VIEW (2D) ================= */
const canvas = document.getElementById('planCanvas');
const ctx = canvas.getContext('2d');
const view = { cx: 0, cy: 0, z: 60 }; // centre (metres), zoom px per metre
let tool = 'select', gridOn = true;
let selection = null;         // {type:'wall'|'door'|'window'|'room', id}
let drag = null;              // drag descriptor
let mouse = { x: 0, y: 0, wx: 0, wy: 0 };
let pendingWall = null;       // {x1,y1} while drawing
let typedLen = '';
let calPoints = [];           // calibration clicks
let measure = [];             // active measure clicks (0..2)
let measures = [];            // committed measures
let is3D = false;

const ASSUMED_WIDTH = 12; // metres, when uncalibrated
const mPerPx = () => state.planImage
  ? (state.imgMetersPerPixel ?? ASSUMED_WIDTH / state.planImage.w)
  : 1;

function resize() {
  const r = canvas.parentElement.getBoundingClientRect();
  canvas.width = r.width * devicePixelRatio;
  canvas.height = r.height * devicePixelRatio;
  canvas.style.width = r.width + 'px';
  canvas.style.height = r.height + 'px';
}
addEventListener('resize', resize); resize();

const sx = wx => (wx - view.cx) * view.z + canvas.width / devicePixelRatio / 2;
const sy = wy => (wy - view.cy) * view.z + canvas.height / devicePixelRatio / 2;
const wx = px => (px - canvas.width / devicePixelRatio / 2) / view.z + view.cx;
const wy = py => (py - canvas.height / devicePixelRatio / 2) / view.z + view.cy;

function snap(p) {
  if (!gridOn) return p;
  // snap to existing wall endpoints first
  for (const w of state.walls) {
    for (const [ex, ey] of [[w.x1, w.y1], [w.x2, w.y2]]) {
      if (Math.hypot(p.x - ex, p.y - ey) < 10 / view.z) return { x: ex, y: ey };
    }
  }
  if (state.nativeReference?.visible) {
    let closest = null, distance = 10 / view.z;
    for (const [x,y] of nativeCache().points) {
      const d = Math.hypot(p.x-x,p.y+y);
      if (d < distance) { closest = {x,y:-y}; distance = d; }
    }
    if (closest) return closest;
  }
  const g = 0.05;
  return { x: Math.round(p.x / g) * g, y: Math.round(p.y / g) * g };
}

/* ================= DRAWING ================= */
// Analytic Canvas2D arcs and lines, cached per reference object rather than
// building a tessellated wall model or new paths on every frame.
let cachedNative = null;
function nativeCache() {
  const r=state.nativeReference;
  if(cachedNative?.reference===r)return cachedNative;
  const path=traceNativePath(new Path2D(),r);
  cachedNative={reference:r,path,points:nativeSnapPoints(r),bounds:nativeBounds(r)};return cachedNative;
}
function drawNative(dpr,W,H) {
  if (!state.nativeReference?.visible) return;
  ctx.save();
  ctx.setTransform(...nativeViewportTransform(dpr,W,H,view));
  ctx.strokeStyle='#55d7e9';ctx.lineWidth=1.35/view.z;ctx.stroke(nativeCache().path);
  ctx.restore();
}
function draw() {
  const dpr = devicePixelRatio;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const W = canvas.width / dpr, H = canvas.height / dpr;
  ctx.fillStyle = '#17191d'; ctx.fillRect(0, 0, W, H);

  drawGrid(W, H);

  // imported plan image (centred on world origin)
  if (state.planImage?.img) {
    const im = state.planImage.img;
    const wm = state.planImage.w * mPerPx(), hm = state.planImage.h * mPerPx();
    ctx.globalAlpha = 0.85;
    ctx.drawImage(im, sx(-wm / 2), sy(-hm / 2), wm * view.z, hm * view.z);
    ctx.globalAlpha = 1;
  }

  drawNative(dpr,W,H);

  // rooms
  for (const r of state.rooms) {
    ctx.beginPath(); ctx.arc(sx(r.x), sy(r.y), 14, 0, Math.PI * 2);
    ctx.fillStyle = r.color || '#7fb3fa'; ctx.globalAlpha = 0.55; ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = '#e8eaed'; ctx.font = '12px Segoe UI'; ctx.textAlign = 'center';
    ctx.fillText(r.name, sx(r.x), sy(r.y) - 20);
    if (selection?.type === 'room' && selection.id === r.id) {
      ctx.strokeStyle = '#4f8cff'; ctx.lineWidth = 2; ctx.stroke();
    }
  }

  // walls
  for (const w of state.walls) {
    const T = state.wallThickness * view.z;
    const ang = Math.atan2(w.y2 - w.y1, w.x2 - w.x1);
    const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
    const midx = (w.x1 + w.x2) / 2, midy = (w.y1 + w.y2) / 2;
    ctx.save();
    ctx.translate(sx(midx), sy(midy)); ctx.rotate(ang);
    ctx.fillStyle = selection?.type === 'wall' && selection.id === w.id ? '#4f8cff' : '#d5d9e0';
    ctx.fillRect(-len * view.z / 2, -T / 2, len * view.z, T);
    ctx.restore();
    // dimension label
    ctx.fillStyle = '#9aa3af'; ctx.font = '11px Segoe UI'; ctx.textAlign = 'center';
    ctx.fillText(len.toFixed(2) + ' m', sx(midx), sy(midy) - T / 2 - 5);
    // endpoints
    for (const [ex, ey] of [[w.x1, w.y1], [w.x2, w.y2]]) {
      ctx.fillStyle = '#38c172'; ctx.fillRect(sx(ex) - 3, sy(ey) - 3, 6, 6);
    }
  }

  // doors & windows
  for (const d of state.doors) drawOpening(d, true);
  for (const d of state.windows) drawOpening(d, false);

  // committed measures
  for (const m of measures) drawMeasureLine(m[0], m[1]);
  if (measure.length === 1) drawMeasureLine(measure[0], { x: mouse.wx, y: mouse.wy }, true);

  // pending wall rubber band
  if (pendingWall) {
    const end = wallEndPoint();
    const ang = Math.atan2(end.y - pendingWall.y1, end.x - pendingWall.x1);
    const len = Math.hypot(end.x - pendingWall.x1, end.y - pendingWall.y1);
    const midx = (pendingWall.x1 + end.x) / 2, midy = (pendingWall.y1 + end.y) / 2;
    ctx.save();
    ctx.translate(sx(midx), sy(midy)); ctx.rotate(ang);
    ctx.fillStyle = 'rgba(79,140,255,.55)';
    ctx.fillRect(-len * view.z / 2, -state.wallThickness * view.z / 2, len * view.z, state.wallThickness * view.z);
    ctx.restore();
    ctx.fillStyle = '#4f8cff'; ctx.font = 'bold 13px Segoe UI'; ctx.textAlign = 'center';
    ctx.fillText((typedLen ? typedLen + ' m (Enter)' : len.toFixed(2) + ' m'), sx(midx), sy(midy) - 16);
    ctx.beginPath(); ctx.arc(sx(pendingWall.x1), sy(pendingWall.y1), 5, 0, Math.PI * 2);
    ctx.fillStyle = '#38c172'; ctx.fill();
  }

  // calibration points
  for (const p of calPoints) {
    ctx.beginPath(); ctx.arc(sx(p.x), sy(p.y), 6, 0, Math.PI * 2);
    ctx.fillStyle = '#ffcc00'; ctx.fill();
  }
  if (calPoints.length === 1) drawMeasureLine(calPoints[0], { x: mouse.wx, y: mouse.wy }, true, '#ffcc00');

  drawNorthArrow(W);
  drawServices();
  drawParking();
}

/* ---------- 2D parking layout ---------- */
function drawParking() {
  const pk = state.parking;
  if (!pk || pk.visible === false) return;
  for (const b of pk.bays) {
    ctx.beginPath();
    b.poly.forEach(([x, y], i) => i ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y)));
    ctx.closePath();
    if (b.accessible) { ctx.fillStyle = 'rgba(74,168,255,.35)'; ctx.fill(); }
    ctx.strokeStyle = b.accessible ? '#4aa8ff' : '#d5d9e0'; ctx.lineWidth = 1; ctx.stroke();
  }
  // traffic-flow arrows
  ctx.strokeStyle = '#ffd54a'; ctx.fillStyle = '#ffd54a'; ctx.lineWidth = 2;
  for (const a of pk.arrows) {
    const x1 = sx(a.x), y1 = sy(a.y), x2 = sx(a.x2), y2 = sy(a.y2);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    const ang = Math.atan2(y2 - y1, x2 - x1);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - 7 * Math.cos(ang - 0.45), y2 - 7 * Math.sin(ang - 0.45));
    ctx.lineTo(x2 - 7 * Math.cos(ang + 0.45), y2 - 7 * Math.sin(ang + 0.45));
    ctx.closePath(); ctx.fill();
  }
  ctx.font = 'bold 12px Segoe UI'; ctx.textAlign = 'center';
  ctx.fillStyle = '#38c172'; ctx.fillText('IN', sx(pk.entry.x), sy(pk.entry.y));
  ctx.fillStyle = '#ff5555'; ctx.fillText('OUT', sx(pk.exit.x), sy(pk.exit.y));
}

/* ---------- 2D services symbols ---------- */
function drawServices() {
  const e = state.services.electrical, d = state.services.drainage;
  const sym = (x, y, drawFn) => { ctx.save(); ctx.translate(sx(x), sy(y)); drawFn(); ctx.restore(); };
  if (e.visible) for (const it of e.items) {
    sym(it.x, it.y, () => {
      if (it.type === 'light') {
        ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-4, -4); ctx.lineTo(4, 4); ctx.moveTo(-4, 4); ctx.lineTo(4, -4); ctx.stroke();
      } else if (it.type === 'outlet') {
        ctx.fillStyle = '#38c172'; ctx.fillRect(-3, -3, 6, 6);
      } else if (it.type === 'switch') {
        ctx.fillStyle = '#ff9f43';
        ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(5, 4); ctx.lineTo(-5, 4); ctx.closePath(); ctx.fill();
      } else if (it.type === 'db') {
        ctx.fillStyle = '#ff5555'; ctx.fillRect(-6, -4, 12, 8);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 7px Segoe UI'; ctx.textAlign = 'center'; ctx.fillText('DB', 0, 2.5);
      }
    });
  }
  if (d.visible) {
    ctx.strokeStyle = '#a5693a'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
    for (const l of d.lines) {
      ctx.beginPath();
      ctx.moveTo(sx(l.pts[0].x), sy(l.pts[0].y));
      ctx.lineTo(sx(l.pts[1].x), sy(l.pts[1].y));
      ctx.stroke();
    }
    ctx.setLineDash([]);
    for (const it of d.items) {
      sym(it.x, it.y, () => {
        if (it.type === 'manhole') { ctx.strokeStyle = '#a5693a'; ctx.lineWidth = 2; ctx.strokeRect(-5, -5, 10, 10); }
        else if (it.type === 'downpipe') { ctx.fillStyle = '#4aa8ff'; ctx.fillRect(-3, -3, 6, 6); }
        else if (it.type === 'gully') { ctx.strokeStyle = '#5ec4d8'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.stroke(); }
        else if (it.type === 'soil') { ctx.fillStyle = '#a5693a'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill(); }
      });
    }
  }
}

// fixed north indicator — plan north defaults to up, adjustable via North ↻ (manual fallback)
function drawNorthArrow(W) {
  const x = W - 40, y = 60;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((state.northDeg || 0) * Math.PI / 180);
  ctx.translate(-x, -y);
  ctx.strokeStyle = '#ff5555'; ctx.fillStyle = '#ff5555'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(x, y + 28); ctx.lineTo(x, y - 18); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y - 26); ctx.lineTo(x - 7, y - 12); ctx.lineTo(x + 7, y - 12); ctx.closePath(); ctx.fill();
  ctx.font = 'bold 16px Segoe UI'; ctx.textAlign = 'center';
  ctx.fillText('N', x, y - 34);
  ctx.restore();
}

function drawGrid(W, H) {
  const step = view.z >= 40 ? 0.1 : view.z >= 12 ? 0.5 : Math.max(1,10 ** Math.ceil(Math.log10(8/view.z)));
  ctx.lineWidth = 1;
  const x0 = Math.floor(wx(0) / step) * step, x1 = wx(W);
  const y0 = Math.floor(wy(0) / step) * step, y1 = wy(H);
  ctx.strokeStyle = '#23262c';
  ctx.beginPath();
  for (let x = x0; x < x1; x += step) { ctx.moveTo(sx(x), 0); ctx.lineTo(sx(x), H); }
  for (let y = y0; y < y1; y += step) { ctx.moveTo(0, sy(y)); ctx.lineTo(W, sy(y)); }
  ctx.stroke();
  ctx.strokeStyle = '#2e3540';
  ctx.beginPath();
  ctx.moveTo(sx(0), 0); ctx.lineTo(sx(0), H);
  ctx.moveTo(0, sy(0)); ctx.lineTo(W, sy(0));
  ctx.stroke();
}

function drawOpening(d, isDoor) {
  const w = state.walls.find(w => w.id === d.wallId);
  if (!w) return;
  const ang = Math.atan2(w.y2 - w.y1, w.x2 - w.x1);
  const cx = w.x1 + (w.x2 - w.x1) * d.t, cy = w.y1 + (w.y2 - w.y1) * d.t;
  const sel = selection && selection.id === d.id && selection.type !== 'wall';
  ctx.save();
  ctx.translate(sx(cx), sy(cy)); ctx.rotate(ang);
  const half = d.width / 2 * view.z;
  ctx.fillStyle = sel ? '#4f8cff' : isDoor ? '#e0a34a' : '#5ec4d8';
  if (isDoor) {
    // gap + swing arc
    ctx.fillRect(-half, -state.wallThickness * view.z / 2 - 1, half * 2, state.wallThickness * view.z + 2);
    ctx.strokeStyle = '#17191d'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(-half, 0, half * 2, 0, -Math.PI / 2, true); ctx.stroke();
  } else {
    ctx.fillRect(-half, -2, half * 2, 4);
    ctx.fillRect(-half, -state.wallThickness * view.z / 2, half * 2, 2);
    ctx.fillRect(-half, state.wallThickness * view.z / 2 - 2, half * 2, 2);
  }
  ctx.restore();
}

function drawMeasureLine(a, b, temp = false, color = '#38c172') {
  ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(sx(a.x), sy(a.y)); ctx.lineTo(sx(b.x), sy(b.y)); ctx.stroke();
  ctx.setLineDash([]);
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  ctx.fillStyle = color; ctx.font = 'bold 12px Segoe UI'; ctx.textAlign = 'center';
  ctx.fillText(len.toFixed(2) + ' m', sx((a.x + b.x) / 2), sy((a.y + b.y) / 2) - 8);
}

/* ================= TOOL HELPERS ================= */
const hints = {
  select: 'Select: click to select, drag endpoints to reshape, drag walls/rooms to move, Del to delete.',
  wall: 'Wall: click start, click end. Type a number + Enter for an exact length. Shift = free angle. Esc = cancel.',
  door: 'Door: click on a wall to place a door (0.9 m wide, 2.1 m high).',
  window: 'Window: click on a wall (1.2 m wide, sill 0.9 m, height 1.2 m).',
  room: 'Room: click to drop a room label — name it in the dialog.',
  measure: 'Measure: click two points. Measures stay until you switch tool.',
  calibrate: 'Calibrate: click two points on the imported plan whose real distance you know.',
};
function setTool(t) {
  tool = t;
  document.querySelectorAll('.tool[data-tool]').forEach(b => b.classList.toggle('active', b.dataset.tool === t));
  document.getElementById('toolHint').textContent = hints[t] || '';
  pendingWall = null; typedLen = ''; calPoints = []; measure = [];
  if (t !== 'measure') measures = [];
}

function wallEndPoint() {
  let p = snap({ x: mouse.wx, y: mouse.wy });
  if (pendingWall && !mouse.shift) {
    // axis lock within ~7 degrees
    const dx = p.x - pendingWall.x1, dy = p.y - pendingWall.y1;
    if (Math.abs(dy) < Math.abs(dx) * 0.12) p = { x: p.x, y: pendingWall.y1 };
    else if (Math.abs(dx) < Math.abs(dy) * 0.12) p = { x: pendingWall.x1, y: p.y };
  }
  if (typedLen && pendingWall) {
    const a = Math.atan2(mouse.wy - pendingWall.y1, mouse.wx - pendingWall.x1);
    const L = parseFloat(typedLen) || 0;
    return { x: pendingWall.x1 + Math.cos(a) * L, y: pendingWall.y1 + Math.sin(a) * L };
  }
  return p;
}

function nearestWall(p, tolPx = 12) {
  let best = null, bestD = tolPx / view.z;
  for (const w of state.walls) {
    const dx = w.x2 - w.x1, dy = w.y2 - w.y1;
    const L2 = dx * dx + dy * dy; if (L2 < 1e-6) continue;
    let t = ((p.x - w.x1) * dx + (p.y - w.y1) * dy) / L2;
    t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(p.x - (w.x1 + t * dx), p.y - (w.y1 + t * dy));
    if (d < bestD) { bestD = d; best = { wall: w, t }; }
  }
  return best;
}

function hitTest(p) {
  // endpoints
  for (const w of state.walls) {
    if (Math.hypot(p.x - w.x1, p.y - w.y1) < 10 / view.z) return { type: 'endpoint', wall: w, end: 1 };
    if (Math.hypot(p.x - w.x2, p.y - w.y2) < 10 / view.z) return { type: 'endpoint', wall: w, end: 2 };
  }
  for (const arr of [state.doors, state.windows]) {
    for (const d of arr) {
      const w = state.walls.find(w => w.id === d.wallId); if (!w) continue;
      const cx = w.x1 + (w.x2 - w.x1) * d.t, cy = w.y1 + (w.y2 - w.y1) * d.t;
      if (Math.hypot(p.x - cx, p.y - cy) < 10 / view.z)
        return { type: arr === state.doors ? 'door' : 'window', obj: d };
    }
  }
  for (const r of state.rooms)
    if (Math.hypot(p.x - r.x, p.y - r.y) < 14 / view.z) return { type: 'room', obj: r };
  const nw = nearestWall(p);
  if (nw) return { type: 'wall', obj: nw.wall };
  return null;
}

/* ================= MOUSE EVENTS ================= */
function evtPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
let panning = null;

canvas.addEventListener('mousedown', e => {
  if (is3D) return;
  const p = evtPos(e);
  const wp = { x: wx(p.x), y: wy(p.y) };
  const sp = snap(wp);

  if (e.button === 1 || e.button === 2 || (tool === 'select' && e.altKey)) {
    panning = { x: p.x, y: p.y, cx: view.cx, cy: view.cy }; return;
  }

  if (tool === 'wall') {
    if (!pendingWall) { pendingWall = { x1: sp.x, y1: sp.y }; }
    else {
      const end = wallEndPoint();
      if (Math.hypot(end.x - pendingWall.x1, end.y - pendingWall.y1) > 0.02) {
        pushUndo();
        state.walls.push({ id: uid(), x1: pendingWall.x1, y1: pendingWall.y1, x2: end.x, y2: end.y });
        pendingWall = { x1: end.x, y1: end.y }; // chain next wall
        typedLen = '';
        rebuildAndRedraw();
      }
    }
    return;
  }

  if (tool === 'door' || tool === 'window') {
    const nw = nearestWall(wp, 20);
    if (!nw) { toast('Click closer to a wall'); return; }
    pushUndo();
    if (tool === 'door')
      state.doors.push({ id: uid(), wallId: nw.wall.id, t: nw.t, width: 0.9, height: 2.1 });
    else
      state.windows.push({ id: uid(), wallId: nw.wall.id, t: nw.t, width: 1.2, sill: 0.9, height: 1.2 });
    rebuildAndRedraw(); return;
  }

  if (tool === 'room') {
    const palette = ['#7fb3fa', '#fac97f', '#9be29b', '#e79bf0', '#f09b9b', '#9be2dd'];
    askDialog('Room name', 'Living Room', name => {
      if (!name) return;
      pushUndo();
      state.rooms.push({ id: uid(), x: sp.x, y: sp.y, name, color: palette[state.rooms.length % palette.length] });
      rebuildAndRedraw();
    });
    return;
  }

  if (tool === 'measure') {
    measure.push(sp);
    if (measure.length === 2) { measures.push(measure); measure = []; }
    return;
  }

  if (tool === 'calibrate') {
    if (!state.planImage) { toast('Import a plan image first'); return; }
    calPoints.push(wp);
    if (calPoints.length === 2) {
      const worldDist = Math.hypot(calPoints[1].x - calPoints[0].x, calPoints[1].y - calPoints[0].y);
      const pxDist = worldDist / mPerPx();
      if (pxDist < 1) { toast('Points too close'); calPoints = []; return; }
      askDialog('Real distance between the two points (m)', '5.0', val => {
        const real = parseFloat(val);
        if (!(real > 0)) { calPoints = []; return; }
        pushUndo();
        state.imgMetersPerPixel = real / pxDist;
        calPoints = [];
        updateProps();
        toast(`Calibrated: image is now ${(state.planImage.w * state.imgMetersPerPixel).toFixed(1)} m wide`);
      });
    }
    return;
  }

  // select tool
  const hit = hitTest(wp);
  if (!hit) { selection = null; updateSelInfo(); return; }
  if (hit.type === 'endpoint') {
    selection = { type: 'wall', id: hit.wall.id };
    drag = { kind: 'endpoint', wall: hit.wall, end: hit.end };
    pushUndo();
  } else if (hit.type === 'wall') {
    selection = { type: 'wall', id: hit.obj.id };
    drag = { kind: 'wall', wall: hit.obj, start: wp, orig: { ...hit.obj } };
    pushUndo();
  } else if (hit.type === 'door' || hit.type === 'window') {
    selection = { type: hit.type, id: hit.obj.id };
    drag = { kind: 'opening', obj: hit.obj };
    pushUndo();
  } else if (hit.type === 'room') {
    selection = { type: 'room', id: hit.obj.id };
    drag = { kind: 'room', obj: hit.obj, start: wp, orig: { x: hit.obj.x, y: hit.obj.y } };
    pushUndo();
  }
  updateSelInfo();
});

canvas.addEventListener('mousemove', e => {
  const p = evtPos(e);
  mouse.x = p.x; mouse.y = p.y;
  mouse.wx = wx(p.x); mouse.wy = wy(p.y);
  mouse.shift = e.shiftKey;
  document.getElementById('cursorPos').textContent =
    `x ${mouse.wx.toFixed(2)} m · y ${mouse.wy.toFixed(2)} m · zoom ${view.z.toFixed(0)} px/m`;

  if (panning) {
    view.cx = panning.cx - (p.x - panning.x) / view.z;
    view.cy = panning.cy - (p.y - panning.y) / view.z;
    return;
  }
  if (drag) {
    const sp = snap({ x: mouse.wx, y: mouse.wy });
    if (drag.kind === 'endpoint') {
      if (drag.end === 1) { drag.wall.x1 = sp.x; drag.wall.y1 = sp.y; }
      else { drag.wall.x2 = sp.x; drag.wall.y2 = sp.y; }
    } else if (drag.kind === 'wall') {
      const dx = mouse.wx - drag.start.x, dy = mouse.wy - drag.start.y;
      drag.wall.x1 = drag.orig.x1 + dx; drag.wall.y1 = drag.orig.y1 + dy;
      drag.wall.x2 = drag.orig.x2 + dx; drag.wall.y2 = drag.orig.y2 + dy;
    } else if (drag.kind === 'opening') {
      const nw = nearestWall({ x: mouse.wx, y: mouse.wy }, 2000);
      if (nw) { drag.obj.wallId = nw.wall.id; drag.obj.t = nw.t; }
    } else if (drag.kind === 'room') {
      drag.obj.x = drag.orig.x + (mouse.wx - drag.start.x);
      drag.obj.y = drag.orig.y + (mouse.wy - drag.start.y);
    }
    scheduleRebuild();
  }
});

addEventListener('mouseup', () => {
  panning = null;
  if (drag) { drag = null; updateSelInfo(); updateStats(); }
});
canvas.addEventListener('contextmenu', e => e.preventDefault());

canvas.addEventListener('wheel', e => {
  e.preventDefault();
  const p = evtPos(e);
  const before = { x: wx(p.x), y: wy(p.y) };
  view.z = Math.max(state.nativeReference?.visible ? 0.001 : 2, Math.min(600, view.z * (e.deltaY < 0 ? 1.12 : 0.89)));
  view.cx += before.x - wx(p.x);
  view.cy += before.y - wy(p.y);
}, { passive: false });

canvas.addEventListener('dblclick', e => {
  if (tool !== 'select') return;
  const p = evtPos(e);
  const hit = hitTest({ x: wx(p.x), y: wy(p.y) });
  if (hit && (hit.type === 'door' || hit.type === 'window')) {
    const o = hit.obj;
    askDialog('Width (m)', String(o.width), v => {
      const val = parseFloat(v); if (!(val > 0.1 && val < 5)) return;
      pushUndo(); o.width = val; rebuildAndRedraw(); updateSelInfo();
    });
  } else if (hit?.type === 'room') {
    askDialog('Room name', hit.obj.name, v => {
      if (!v) return; pushUndo(); hit.obj.name = v; rebuildAndRedraw();
    });
  }
});

/* ================= KEYBOARD ================= */
addEventListener('keydown', e => {
  if (document.getElementById('projectQADlg').open||document.getElementById('bimSpaceDlg').open||document.getElementById('spaceCoordDlg').open||document.getElementById('archIssuesDlg').open||document.getElementById('documentCoordDlg').open) return;
  if (document.getElementById('precedentDlg').open) return;
  if (document.getElementById('programmeDlg').open) return;
  if (document.getElementById('spaceReconDlg').open) return;
  if (document.getElementById('roomDataDlg').open) return;
  if (document.getElementById('visualSceneDlg').open||document.getElementById('cinematicDlg').open) return;
  if (document.getElementById('dlg').style.display !== 'none') return;
  if (document.getElementById('sketchDlg').style.display !== 'none') return;
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); document.getElementById('btnSave').click(); return; }
  if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey) { zoomFit(); return; }
  if (is3D) return;

  if (pendingWall && tool === 'wall') {
    if (/^[0-9.,]$/.test(e.key)) { typedLen += e.key.replace(',', '.'); e.preventDefault(); return; }
    if (e.key === 'Backspace') { typedLen = typedLen.slice(0, -1); e.preventDefault(); return; }
    if (e.key === 'Enter') {
      const end = wallEndPoint();
      if (Math.hypot(end.x - pendingWall.x1, end.y - pendingWall.y1) > 0.02) {
        pushUndo();
        state.walls.push({ id: uid(), x1: pendingWall.x1, y1: pendingWall.y1, x2: end.x, y2: end.y });
        pendingWall = { x1: end.x, y1: end.y }; typedLen = '';
        rebuildAndRedraw();
      }
      return;
    }
  }
  if (e.key === 'Escape') { pendingWall = null; typedLen = ''; calPoints = []; measure = []; return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return; }
  if (e.key === 'Delete' || e.key === 'Backspace') {
    if (!selection) return;
    pushUndo();
    if (selection.type === 'wall') {
      state.walls = state.walls.filter(w => w.id !== selection.id);
      state.doors = state.doors.filter(d => d.wallId !== selection.id);
      state.windows = state.windows.filter(d => d.wallId !== selection.id);
    } else if (selection.type === 'door') state.doors = state.doors.filter(d => d.id !== selection.id);
    else if (selection.type === 'window') state.windows = state.windows.filter(d => d.id !== selection.id);
    else if (selection.type === 'room') state.rooms = state.rooms.filter(r => r.id !== selection.id);
    selection = null; updateSelInfo(); rebuildAndRedraw(); return;
  }
  const k = e.key.toLowerCase();
  const map = { v: 'select', w: 'wall', d: 'door', n: 'window', r: 'room', m: 'measure' };
  if (map[k]) setTool(map[k]);
});

/* ================= UI: PROPS / STATS ================= */
function updateSelInfo() {
  const el = document.getElementById('selInfo');
  if (!selection) { el.textContent = 'Nothing selected.'; updateBrowser(); return; }
  if (selection.type === 'wall') {
    const w = state.walls.find(w => w.id === selection.id);
    if (!w) { el.textContent = '—'; return; }
    el.textContent = `Wall · ${Math.hypot(w.x2 - w.x1, w.y2 - w.y1).toFixed(2)} m long · ${state.wallThickness} m thick · ${state.wallHeight} m high. Del to delete.`;
  } else if (selection.type === 'door' || selection.type === 'window') {
    const arr = selection.type === 'door' ? state.doors : state.windows;
    const o = arr.find(d => d.id === selection.id);
    if (!o) { el.textContent = '—'; return; }
    el.textContent = `${selection.type === 'door' ? 'Door' : 'Window'} · ${o.width.toFixed(2)} m wide${selection.type === 'window' ? ` · sill ${o.sill} m · height ${o.height} m` : ` · height ${o.height} m`}. Double-click to change width. Drag along wall to move.`;
  } else {
    const r = state.rooms.find(r => r.id === selection.id);
    el.textContent = r ? `Room: ${r.name}. Drag to move, double-click to rename.` : '—';
  }
  updateBrowser();
}

function updateStats() {
  const total = state.walls.reduce((s, w) => s + Math.hypot(w.x2 - w.x1, w.y2 - w.y1), 0);
  document.getElementById('stats').innerHTML =
    `${state.walls.length} walls · ${total.toFixed(1)} m total<br>` +
    `${state.doors.length} doors · ${state.windows.length} windows<br>` +
    `${state.rooms.length} rooms` + (state.nativeReference ? `<br>${state.nativeReference.entities.length} CAD reference entities · ${state.nativeReference.visible ? "visible" : "hidden"} · 2D only` : '');
  syncNativeUI();
  updateBrowser();
}

/* ---------- project browser (Revit-style element tree) ---------- */
function updateBrowser() {
  const tree = document.getElementById('browserTree');
  const esc = s => String(s).replace(/</g, '&lt;');
  let html = '';
  const item = (type, id, label) =>
    `<div class="bitem${selection && selection.type === type && selection.id === id ? ' selected' : ''}" data-sel="${type}:${id}">${esc(label)}</div>`;

  html += `<div class="bgroup">Walls (${state.walls.length})</div>`;
  state.walls.forEach((w, i) => {
    html += item('wall', w.id, `🧱 Wall ${i + 1} — ${Math.hypot(w.x2 - w.x1, w.y2 - w.y1).toFixed(2)} m${w.layer ? ' · ' + w.layer : ''}`);
  });
  html += `<div class="bgroup">Doors (${state.doors.length}) · Windows (${state.windows.length})</div>`;
  state.doors.forEach((d, i) => html += item('door', d.id, `🚪 Door ${i + 1} — ${d.width.toFixed(2)} m`));
  state.windows.forEach((d, i) => html += item('window', d.id, `🪟 Window ${i + 1} — ${d.width.toFixed(2)} m`));
  html += `<div class="bgroup">Rooms (${state.rooms.length})</div>`;
  state.rooms.forEach(r => html += item('room', r.id, `🏠 ${r.name}`));
  html += `<div class="bgroup">Elevations (${state.elevations.length})</div>`;
  state.elevations.forEach(el => {
    html += `<div class="bitem" data-elvis="${el.id}" title="Click to show/hide in 3D">${el.visible === false ? '🚫' : '👁'} ${el.side} — ${esc(el.name)} <span data-eldel="${el.id}" title="Remove" style="float:right;cursor:pointer">✕</span></div>`;
  });
  html += `<div class="bgroup">Site</div>`;
  html += state.site
    ? `<div class="bitem" data-ribbon-link="site">🌍 ${esc(state.site.address || `${state.site.lat.toFixed(4)}, ${state.site.lon.toFixed(4)}`)}</div>`
    : `<div class="bitem dim" data-ribbon-link="site">No site — open the Site tab</div>`;
  tree.innerHTML = html;
}

document.getElementById('browser').addEventListener('click', e => {
  const el = e.target.closest('.bitem');
  if (!el) return;
  if (el.dataset.view) {
    if (el.dataset.view === '2d') switchTab(false);
    else {
      switchTab(true);
      if (el.dataset.view === 'walk') document.getElementById('btnWalk').click();
    }
    return;
  }
  if (el.dataset.ribbonLink) { setRibbon(el.dataset.ribbonLink); return; }
  const del = e.target.closest('[data-eldel]');
  if (del) {
    state.elevations = state.elevations.filter(x => x.id !== Number(del.dataset.eldel));
    if (is3D) rebuild3D();
    updateBrowser(); return;
  }
  if (el.dataset.elvis) {
    const item = state.elevations.find(x => x.id === Number(el.dataset.elvis));
    if (item) {
      item.visible = item.visible === false;
      if (is3D) rebuild3D();
      updateBrowser();
    }
    return;
  }
  if (el.dataset.sel) {
    const [type, id] = el.dataset.sel.split(':');
    selection = { type, id: Number(id) };
    if (is3D) switchTab(false);
    updateSelInfo(); updateBrowser();
  }
});

/* ---------- viewcube ---------- */
document.getElementById('viewcube').addEventListener('click', e => {
  const b = e.target.closest('button[data-cv]');
  if (!b) return;
  document.getElementById('btnOrbit').click(); // leave walk mode if active
  setCameraView(b.dataset.cv);
});

function syncNativeUI() {
  const r=state.nativeReference;
  $('btnNativeVisibility').disabled=!r;
  $('btnNativeVisibility').textContent=r?.visible===false?'Show reference':'Hide reference';
  $('btnNativeRemove').disabled=!r;
  $('btnExportNative').disabled=!r;
  $('btnNativeReport').disabled=!r;
}
$('btnNativeVisibility').onclick=()=>{
  if(!state.nativeReference)return;
  // Visibility is presentation state; geometry remains immutable.
  state.nativeReference={...state.nativeReference,visible:!state.nativeReference.visible};
  updateProps();
};
$('btnNativeRemove').onclick=()=>{
  if(!state.nativeReference)return;
  pushUndo();state.nativeReference=null;cachedNative=null;updateProps();zoomFit();
  toast('CAD reference removed — Undo restores it');
};
function updateProps() {
  document.getElementById('scaleBadge').textContent = state.importMeta?.kind === 'dxf'
    ? `DXF: ${state.importMeta.unitLabel} → m${state.importMeta.unitAssumed?' (assumed)':' ✓'}`
    : state.planImage
      ? (state.imgMetersPerPixel ? 'scale: calibrated ✓' : 'scale: assumed (calibrate!)')
      : state.nativeReference ? `CAD ref: ${state.nativeReference.unit} → m (2D only)` : 'scale: not set';
  updateStats(); updateSelInfo();
}

/* ================= 3D GLUE ================= */
let rebuildTimer = null;
function scheduleRebuild() {
  if (!is3D) return;
  clearTimeout(rebuildTimer);
  rebuildTimer = setTimeout(() => { rebuildTimer=null;rebuild3D(); }, 250);
}
function rebuildAndRedraw() { updateStats(); scheduleRebuild(); }

function switchTab(to3D) {
  is3D = to3D;
  document.getElementById('tab2d').classList.toggle('active', !to3D);
  document.getElementById('tab3d').classList.toggle('active', to3D);
  document.getElementById('planCanvas').style.display = to3D ? 'none' : '';
  document.getElementById('view3d').style.display = to3D ? '' : 'none';
  document.getElementById('viewcube').style.display = to3D ? '' : 'none';
  document.getElementById('toolHint').textContent = to3D
    ? 'Orbit: drag to rotate, wheel to zoom. ViewCube: Top / N / E / S / W. Walk: WASD + mouse.'
    : hints[tool];
  setRibbon(to3D ? 'visualize' : 'model');
  if (to3D) { setProject(state); resize3D(); rebuild3D(); resize();updateConceptStatus(); }
}

/* ---------- ribbon ---------- */
function setRibbon(name) {
  document.querySelectorAll('.rtab').forEach(b => b.classList.toggle('active', b.dataset.ribbon === name));
  for (const p of ['model', 'site', 'visualize', 'services', 'review', 'research', 'export', 'project'])
    document.getElementById('ribbon-' + p).style.display = p === name ? '' : 'none';
}
document.querySelectorAll('.rtab').forEach(b => b.addEventListener('click', () => setRibbon(b.dataset.ribbon)));

/* ---------- zoom to fit ---------- */
function zoomFit() {
  if (is3D) { rebuild3D(); return; }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const eat = (x, y) => { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); };
  for (const w of state.walls) { eat(w.x1, w.y1); eat(w.x2, w.y2); }
  for (const r of state.rooms) eat(r.x, r.y);
  if(state.nativeReference?.visible){const b=nativeCache().bounds;eat(b.minX,-b.maxY);eat(b.maxX,-b.minY);}
  if (state.planImage?.img) {
    const wm = state.planImage.w * mPerPx() / 2, hm = state.planImage.h * mPerPx() / 2;
    eat(-wm, -hm); eat(wm, hm);
  }
  if (!isFinite(minX)) { view.cx = 0; view.cy = 0; view.z = 60; return; }
  view.cx = (minX + maxX) / 2; view.cy = (minY + maxY) / 2;
  const W = canvas.width / devicePixelRatio, H = canvas.height / devicePixelRatio;
  view.z = Math.max(state.nativeReference?.visible ? 0.001 : 2, Math.min(400, Math.min(W / (maxX - minX + 4), H / (maxY - minY + 4)) * 0.9));
}
document.getElementById('btnFit').onclick = zoomFit;

/* ================= MAIN LOOP ================= */
let lastConceptStatus=0;
function loop(now) {
  if(!is3D)draw();
  else {tick3D();if(now-lastConceptStatus>1000){lastConceptStatus=now;updateConceptStatus();}}
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

/* ================= DIALOG / TOAST ================= */
let dlgCb = null;
function askDialog(label, value, cb) {
  document.getElementById('dlgLabel').textContent = label;
  const inp = document.getElementById('dlgInput');
  inp.value = value;
  document.getElementById('dlg').style.display = '';
  inp.focus(); inp.select();
  dlgCb = cb;
}
function closeDlg(ok) {
  document.getElementById('dlg').style.display = 'none';
  const v = document.getElementById('dlgInput').value;
  const cb = dlgCb; dlgCb = null;
  if (ok && cb) cb(v);
}
document.getElementById('dlgOk').onclick = () => closeDlg(true);
document.getElementById('dlgCancel').onclick = () => closeDlg(false);
document.getElementById('dlgInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') closeDlg(true);
  if (e.key === 'Escape') closeDlg(false);
  e.stopPropagation();
});
function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.getElementById('toasts').appendChild(t);
  setTimeout(() => t.remove(), 3100);
}

/* ================= SAVE / LOAD / IMPORT ================= */
document.getElementById('btnSave').onclick = () => {
  const data = { ...state, planImage: state.planImage ? { dataURL: state.planImage.dataURL, w: state.planImage.w, h: state.planImage.h } : null, nextId };
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = state.projectName.replace(/\s+/g, '_') + '.astudio.json';
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('Project saved');
};
document.getElementById('btnLoad').onclick = () => document.getElementById('fileLoad').click();
document.getElementById('fileLoad').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  let d;
  try {
    d=JSON.parse(await f.text());
    if(!d||typeof d!=='object'||Array.isArray(d))throw Error('Invalid project');
    if(d.nativeReference!=null)validateNativeReference(d.nativeReference);
    if(d.bimSpaces!=null)d.bimSpaces=validateSavedSpaces(d.bimSpaces);
    if(d.spaceCoordination!=null)d.spaceCoordination=validateCoordination(d.spaceCoordination);
    if(d.architecturalIssues!=null)d.architecturalIssues=validateIssueRegister(d.architecturalIssues);
    if(d.documentCoordination!=null)d.documentCoordination=validateDocuments(d.documentCoordination);
  }catch(err){toast('Project not loaded: '+err.message);e.target.value='';return;}
  // A project load is a new undo boundary: do not mix local IDs between lineages.
  undoStack.length=0;
  qaRegistry.reset();projectQA.reset();sheetDesigner.markProjectLoad();
  for (const k of Object.keys(state)) if (k in d) state[k] = d[k];
  for(const k of ['walls','doors','windows','rooms','elevations'])if(!Array.isArray(d[k]))state[k]=[];
  if (!('importMeta' in d)) state.importMeta = null;
  state.nativeReference=d.nativeReference??null;cachedNative=null;
  state.renderStudio=studioSettings(d.renderStudio);syncConceptControls();
  cinematicUI.reset();
  state.cinematicSequence=normalizeSequence(d.cinematicSequence);
  if(d.cinematicSequence!=null&&!state.cinematicSequence)toast('Invalid saved cinematic sequence omitted; original file unchanged.');
  visualSceneUI.reset();
  state.visualScene=normalizeVisualScene(state,d.visualScene);
  if(d.visualScene!=null&&!state.visualScene)toast('Invalid saved visual scene omitted; original file unchanged.');
  roomDataUI.reset();
  state.roomDataSheets=normalizeRoomData(d.roomDataSheets); // old projects never inherit room data sheets
  const roomDataNormalized=d.roomDataSheets!=null&&JSON.stringify(d.roomDataSheets)!==JSON.stringify(state.roomDataSheets);
  spaceReconciliation.reset(); // source-bound review session never carries across projects
  state.roomProgramme=normalizeProgramme(d.roomProgramme);
  state.bimSpaces=d.bimSpaces??blankSpaces();bimSpaceUI.reset();
  state.spaceCoordination=d.spaceCoordination??blankCoordination();spaceCoordUI.reset();
  state.architecturalIssues=d.architecturalIssues??blankIssues();archIssueUI.reset();
  state.documentCoordination=d.documentCoordination??blankDocuments();documentCoordUI.reset();
  if (!$('programmeSketchNotice').hidden) $('roomSchedule').value=$('roomSchedule').defaultValue;
  $('programmeSketchNotice').hidden=true;
  state.clientBrief=normalizeBrief(d.clientBrief); // old or different projects never inherit another client's answers
  if (!('voiceBrief' in d)) state.voiceBrief = '';
  if (!('voiceMeta' in d)) state.voiceMeta = null;
  if (!('northConfirmed' in d)) state.northConfirmed = false;
  if (!state.research || !Array.isArray(state.research.notes)) state.research = { run: null, notes: [] };
  $('voiceBrief').value = state.voiceBrief || DEFAULT_VOICE_BRIEF;
  const migrated=!validLineage(d.ifcLineage);
  state.ifcLineage=migrated?createIFCLineage():d.ifcLineage;
  nextId = nextProjectId(state,d.nextId);
  await loadPlanImage();
  syncSiteUI();
  // The saved project is authoritative; refresh numeric/text controls before BIM export.
  for (const [id,key] of [['propName','projectName'],['propHeight','wallHeight'],['propThick','wallThickness'],['matWalls','matWalls'],['matFloor','matFloor']]) $(id).value = state[key];
  selection = null; pendingWall = null;
  updateProps(); zoomFit(); scheduleRebuild();
  if (is3D) rebuild3D();
  updateSun();
  toast(migrated?'Project loaded — save the upgraded project to retain IFC revision IDs.':'Project loaded');
  if(roomDataNormalized)toast('Room data sheets normalized; review the original file and retained decisions before reuse.');
  e.target.value = '';
});

document.getElementById('btnImport').onclick = () => document.getElementById('fileImport').click();

let pendingImport = null;
function importError(message = '') {
  $('importError').textContent = message;
  $('importError').style.display = message ? '' : 'none';
}
function setImportBusy(busy) {
  $('btnImportConfirm').disabled = busy;
  $('btnImportCancel').disabled = busy;
  $('btnImportConfirm').textContent = busy ? 'Importing…' : 'Import';
}
function closeImportDialog() {
  if (pendingImport?.pdf) pendingImport.pdf.destroy().catch(() => {});
  pendingImport = null;
  $('importDlg').style.display = 'none';
  importError();
  setImportBusy(false);
}
function dxfOptions() {
  return {
    unitOverride: $('dxfUnit').value,
    layerFilter: $('dxfLayerFilter').value.split(',').map(s => s.trim()).filter(Boolean),
  };
}
function refreshDXFPreview() {
  if (pendingImport?.kind !== 'dxf') return;
  importError();
  try {
    if($('dxfMode').value==='native'){
      const result=parseNativeDXF(pendingImport.text,{...dxfOptions(),name:pendingImport.file.name,fingerprint:pendingImport.fingerprint});
      pendingImport.preview=result;
      const b=nativeBounds(result),counts={};
      for(const o of result.omissions)counts[o.reason]=(counts[o.reason]||0)+1;
      $('dxfSummary').textContent=[
        `Native reference: ${result.entities.length} entities · ${(b.maxX-b.minX).toFixed(2)} × ${(b.maxY-b.minY).toFixed(2)} m`,
        `Confirmed units: ${result.unit} (${result.unitSource}); ${new Set(result.entities.map(e=>e.layer)).size} layers`,
        `Source origin: ${result.origin.join(', ')} ${result.unit} · independently positioned`,
        `Omitted: ${result.omissions.length}`,...Object.entries(counts).map(([reason,n])=>`⚠ ${n} × ${reason}`),
        'Supported curves stay analytic; no walls are created or replaced.'
      ].join('\n');
      return;
    }
    const result = parseDXF(pendingImport.text, dxfOptions());
    pendingImport.preview = result;
    const s = result.stats;
    const lines = [
      `Units: ${s.detectedUnit} → ${s.unitLabel}${s.unitAssumed ? ' (assumed)' : ''}`,
      `Geometry: ${s.importedSegments} of ${s.totalSegments} supported segments · ${s.widthM.toFixed(2)} × ${s.heightM.toFixed(2)} m`,
      `Layers: ${s.layers.join(', ') || '—'}`,
      ...result.warnings.map(w => `⚠ ${w}`),
    ];
    $('dxfSummary').textContent = lines.join('\n');
  } catch (err) {
    pendingImport.preview = null;
    $('dxfSummary').textContent = 'Choose a manual unit override or check the layer filter.';
    importError(err.message || String(err));
  }
}
async function importImageFile(file) {
  const dataURL = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read the image file'));
    reader.readAsDataURL(file);
  });
  pushUndo();
  state.planImage = { dataURL, w: 0, h: 0 };
  state.imgMetersPerPixel = null;
  state.importMeta = { kind: 'image', name: file.name };
  await loadPlanImage();
  updateProps(); zoomFit();
  toast('Plan imported — now use Calibrate to set real-world scale');
  setTool('calibrate');
}

document.getElementById('fileImport').addEventListener('change', async e => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const extension = file.name.split('.').pop().toLowerCase();
    if (extension === 'pdf' || file.type === 'application/pdf') {
      const inspected = await inspectPDF(file);
      pendingImport = { kind: 'pdf', file, ...inspected };
      $('importTitle').textContent = '📄 Import PDF drawing';
      $('importFileName').textContent = file.name;
      $('pdfImportOptions').style.display = '';
      $('dxfImportOptions').style.display = 'none';
      $('pdfPage').max = inspected.numPages;
      $('pdfPage').value = 1;
      $('pdfPageInfo').textContent = `${inspected.numPages} page${inspected.numPages === 1 ? '' : 's'} found. Large sheets are automatically capped at 4096 px.`;
      $('importDlg').style.display = '';
    } else if (extension === 'dxf') {
      if(file.size>NATIVE_MAX_BYTES)throw Error('DXF exceeds 8 MiB import limit');
      const bytes=await file.arrayBuffer();
      if(!globalThis.crypto?.subtle)throw Error('Local DXF fingerprint requires a secure context (localhost or HTTPS)');
      const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
      const fingerprint=Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('');
      pendingImport = {kind:'dxf',file,text:new TextDecoder().decode(bytes),fingerprint,preview:null};
      $('importTitle').textContent = '📐 Import ASCII DXF linework';
      $('importFileName').textContent = file.name;
      $('pdfImportOptions').style.display = 'none';
      $('dxfImportOptions').style.display = '';
      $('dxfUnit').value = 'auto';
      $('dxfLayerFilter').value = '';
      $('dxfMode').value = 'native';
      $('importDlg').style.display = '';
      refreshDXFPreview();
    } else if (file.type.startsWith('image/') || /^(jpe?g|png|gif|webp|bmp)$/.test(extension)) {
      await importImageFile(file);
    } else {
      throw new Error('Choose a JPG, PNG, PDF or ASCII DXF file.');
    }
  } catch (err) {
    if (pendingImport?.pdf) pendingImport.pdf.destroy().catch(() => {});
    pendingImport = null;
    $('importDlg').style.display = 'none';
    toast(err.message || String(err));
  } finally {
    e.target.value = '';
  }
});

$('dxfUnit').addEventListener('change', refreshDXFPreview);
$('dxfMode').addEventListener('change', refreshDXFPreview);
$('dxfLayerFilter').addEventListener('change', refreshDXFPreview);
$('btnImportCancel').onclick = closeImportDialog;
$('btnImportConfirm').onclick = async () => {
  const current = pendingImport;
  if (!current) return;
  importError(); setImportBusy(true);
  try {
    if (current.kind === 'pdf') {
      const rendered = await renderPDFPage(current.pdf, Number($('pdfPage').value), Number($('pdfScale').value));
      pushUndo();
      state.planImage = { dataURL: rendered.dataURL, w: rendered.w, h: rendered.h };
      state.imgMetersPerPixel = null;
      state.importMeta = { kind: 'pdf', name: current.file.name, page: rendered.page, numPages: rendered.numPages, resolutionScale: rendered.scale };
      await loadPlanImage();
      updateProps(); zoomFit(); setTool('calibrate');
      toast(`PDF page ${rendered.page} imported — calibrate one known dimension`);
    } else if($('dxfMode').value==='native') {
      const reference=parseNativeDXF(current.text,{...dxfOptions(),name:current.file.name,fingerprint:current.fingerprint});
      pushUndo();state.nativeReference=reference;cachedNative=null;
      if(is3D)switchTab(false);
      updateProps();zoomFit();setTool('select');
      toast(`Native CAD reference: ${reference.entities.length} entities · ${reference.omissions.length} omitted · model unchanged`);
    } else {
      const result = parseDXF(current.text, dxfOptions());
      pushUndo();
      if ($('dxfMode').value === 'replace') {
        state.walls = []; state.doors = []; state.windows = []; selection = null;
      }
      const imported = result.walls.map(w => ({ ...w, id: uid() }));
      state.walls.push(...imported);
      state.importMeta = {
        kind: 'dxf', name: current.file.name, unit: result.stats.unit,
        unitLabel: result.stats.unitLabel, unitAssumed: result.stats.unitAssumed,
        layers: result.stats.layers, importedSegments: imported.length, warnings: result.warnings,
      };
      rebuildAndRedraw(); updateProps(); zoomFit(); setTool('select');
      toast(`Imported ${imported.length} DXF segments from ${result.stats.unitLabel}${result.warnings.length ? ` · ${result.warnings.length} warning(s)` : ''}`);
    }
    closeImportDialog();
  } catch (err) {
    importError(err.message || String(err));
    setImportBusy(false);
  }
};

function loadPlanImage() {
  return new Promise(res => {
    if (!state.planImage?.dataURL) { state.planImage = null; res(); return; }
    const img = new Image();
    img.onload = () => {
      state.planImage.img = img;
      if (!state.planImage.w) { state.planImage.w = img.width; state.planImage.h = img.height; }
      updateProps(); res();
    };
    img.onerror = () => { toast('Could not read image'); res(); };
    img.src = state.planImage.dataURL;
  });
}

/* ================= TOP BAR WIRING ================= */
document.querySelectorAll('#toolbar .tool[data-tool], #btnCalibrate').forEach(b =>
  b.addEventListener('click', () => setTool(b.dataset.tool)));
document.getElementById('btnUndo').onclick = undo;
document.getElementById('btnGrid').onclick = e => {
  gridOn = !gridOn; e.currentTarget.classList.toggle('on', gridOn);
};
document.getElementById('tab2d').onclick = () => switchTab(false);
document.getElementById('tab3d').onclick = () => switchTab(true);

document.getElementById('propName').addEventListener('input', e => state.projectName = e.target.value);
$('regionSel').addEventListener('change', () => {
  state.region = $('regionSel').value;
  if (is3D) rebuild3D();
  updateSun();
  const r = regionOf(state);
  toast(`Region: ${r.name} — schedules use ${r.buildingReg}`);
});
document.getElementById('propHeight').addEventListener('change', e => {
  pushUndo(); state.wallHeight = Math.max(2, Math.min(6, parseFloat(e.target.value) || 2.7)); scheduleRebuild();
});
document.getElementById('propThick').addEventListener('change', e => {
  pushUndo(); state.wallThickness = Math.max(0.05, Math.min(0.6, parseFloat(e.target.value) || 0.15)); scheduleRebuild();
});
document.getElementById('matWalls').addEventListener('change', e => { state.matWalls = e.target.value; if (is3D) rebuild3D(); });
document.getElementById('matFloor').addEventListener('change', e => { state.matFloor = e.target.value; if (is3D) rebuild3D(); });

document.getElementById('btnOrbit').onclick = () => {
  setMode('orbit');
  document.getElementById('btnOrbit').classList.add('active');
  document.getElementById('btnWalk').classList.remove('active');
  document.getElementById('walkHint').style.display = 'none';
};
document.getElementById('btnWalk').onclick = () => {
  setMode('walk');
  document.getElementById('btnWalk').classList.add('active');
  document.getElementById('btnOrbit').classList.remove('active');
  document.getElementById('walkHint').style.display = '';
  toast('Click the 3D view to lock the mouse and walk');
};
function updateSun() {
  const hours = 4 + document.getElementById('sunSlider').value / 100 * 16; // 04:00–20:00 solar time
  setSunTime(hours);
  const lat = state.site ? state.site.lat : regionOf(state).lat;
  const t = sunTimes(lat, SEASONS[document.getElementById('seasonSel').value].day);
  document.getElementById('sunInfo').textContent = t.polar
    ? `${formatHour(hours)} · polar ${t.polar}`
    : `${formatHour(hours)} · ↑${formatHour(t.sunrise)} ↓${formatHour(t.sunset)}`;
}
document.getElementById('sunSlider').addEventListener('input', updateSun);
document.getElementById('seasonSel').addEventListener('change', () => { setSeason(document.getElementById('seasonSel').value); updateSun(); });
document.getElementById('presetSel').addEventListener('change', e => setPreset(e.target.value));
let highQ = false;
document.getElementById('btnQuality').onclick = e => {
  highQ = !highQ;
  setQuality(highQ ? 'high' : 'draft');
  e.target.textContent = highQ ? '✨ Quality: High' : '✨ Quality: Draft';updateConceptStatus();
};
function updateConceptStatus(){
  const r=getConceptRenderStatus(),items=[r.look==='studio'?'Studio preview':'Classic preview'];
  if(r.look==='studio'){
    items.push(r.mapCount+' local maps',r.reflections?'local reflections':'no reflections');
    if(r.fallback)items.push(r.fallback);
    if(r.reflectionFallback)items.push('reflection fallback');
  }
  items.push(r.shadow.enabled?`shadow ${r.shadow.mapSize}px`:`shadows off (${r.shadow.reason})`);
  if(r.cpu.count>=5)items.push(`CPU p95 ${r.cpu.p95.toFixed(1)} ms · ${r.calls} draws · ${r.triangles.toLocaleString()} triangles`);
  $('conceptRenderStatus').textContent=items.join(' · ');
}
function syncConceptControls(){
  state.renderStudio=studioSettings(state.renderStudio);
  $('conceptLook').value=state.renderStudio.look;
  $('conceptExposure').value=state.renderStudio.exposure;
  $('conceptExposureValue').textContent=`${state.renderStudio.exposure>0?'+':''}${state.renderStudio.exposure.toFixed(1)} EV`;
  setConceptStudio(state.renderStudio);updateConceptStatus();
}
$('conceptLook').addEventListener('change',e=>{
  state.renderStudio={...state.renderStudio,look:e.target.value};syncConceptControls();
  if(currentVideoPackage)markVideoStale();
});
$('conceptExposure').addEventListener('input',e=>{
  state.renderStudio={...state.renderStudio,exposure:Number(e.target.value)};syncConceptControls();
  if(currentVideoPackage)markVideoStale();
});
$('btnConceptReset').onclick=()=>{
  state.renderStudio=studioSettings();syncConceptControls();
  if(currentVideoPackage)markVideoStale();
};
$('btnConceptReport').onclick=()=>{
  if(!is3D){toast('Open and frame your 3D view before saving a render setup');return;}
  const view=getConceptRenderStatus(),sun=getSunDebug();
  const report={version:1,scope:'Local concept raster preview, not a calibrated light study or offline-render job',
    engine:'Three.js r160 WebGL',coordinateFrame:'metres; Y up; concept plan Y mapped to negative Z',
    project:state.projectName,materials:{walls:state.matWalls,floor:state.matFloor},
    sourceViewport:{...view,cleanGuides:$('cleanRender').checked,solar:{season:sun.season,hours:sun.hours,azimuth:sun.azimuth,elevation:sun.elevation,northDeg:state.northDeg,northConfirmed:state.northConfirmed}},
    note:'CPU render-call timing is not GPU frame timing. Studio maps/reflections are preview only; standard GLB retains classic material palette.'};
  downloadText(JSON.stringify(report,null,2),fileBase()+'_render_setup.json','application/json');
  toast('Local render setup downloaded');
};
$('cleanRender').onchange = e => setCleanView(e.target.checked);
$('btnShot').onclick = async () => {
  if (!is3D) { switchTab(true); toast('Frame your 3D view, then render'); return; }
  try { await screenshot3D(fileBase()); toast('Render saved as PNG'); } catch (error) { toast('Render failed: ' + error.message); }
};

/* ================= EXPORT CENTER ================= */
const fileBase = () => state.projectName.replace(/\s+/g, '_');

$('btnShotHQ').onclick = async () => {
  if (!is3D) { toast('Switch to 3D first, frame your view, then render'); switchTab(true); return; }
  try { const result = await screenshot3D(fileBase(), parseInt($('shotScale').value,10)); toast(`PNG downloaded: ${result.width} × ${result.height}`); } catch (error) { toast('Render failed: ' + error.message); }
};

$('btnExportGLB').onclick = async () => {
  if (!state.walls.length) { toast('Draw some walls first'); return; }
  try {
    if (!is3D) switchTab(true);
    const buf = await exportGLB();
    downloadBlob(new Blob([buf], { type: 'model/gltf-binary' }), fileBase() + '.glb');
    toast('GLB model downloaded with classic source palette — Studio maps not included');
  } catch (err) { toast('GLB export failed: ' + err.message); }
};

$('btnExportTexturedGLB').onclick = async () => {
  const button=$('btnExportTexturedGLB');
  button.disabled=true;
  try {
    const receipt=beginQAReceipt('textured'),name=fileBase()+'_textured-shell.glb';
    const buffer=await exportTexturedShellGLB(state);
    const blob=new Blob([buffer],{type:'model/gltf-binary'});downloadBlob(blob,name);void receipt(blob,name);
    toast('Textured architectural shell downloaded — original PBR maps; no site, services, IFC or lighting');
  } catch(error){toast('Textured GLB export failed: '+error.message);}
  finally{button.disabled=false;}
};

$('btnExportDXF').onclick = () => {
  if (!state.walls.length) { toast('Draw some walls first'); return; }
  downloadText(buildDXF(state), fileBase() + '.dxf', 'application/dxf');
  toast('DXF plan downloaded — import into Archicad / Revit / AutoCAD (metres)');
};

$('btnExportNative').onclick=()=>{
  if(!state.nativeReference)return;
  try{
    downloadText(buildNativeDXF(state.nativeReference),fileBase()+'_reference.dxf','application/dxf');
    toast('Native reference DXF downloaded — supported source geometry only');
  }catch(err){toast('Reference export failed: '+err.message);}
};
$('btnNativeReport').onclick=()=>{
  if(!state.nativeReference)return;
  const r=state.nativeReference;
  const report={scope:'Native 2D CAD reference; not BIM, construction, full-file reconstruction or registered geometry',name:r.name,fingerprint:r.fingerprint,unit:r.unit,unitSource:r.unitSource,detectedInsunits:r.detectedInsunits,sourceOrigin:r.origin,entities:r.entities.map(({type,ordinal,handle,layer})=>({type,ordinal,handle,layer})),omissions:r.omissions};
  downloadText(JSON.stringify(report,null,2),fileBase()+'_reference_inventory.json','application/json');
  toast('Source and omission inventory downloaded');
};
$('btnExportIFC').onclick = () => {
  try {
    const receipt=beginQAReceipt('ifc'),ifc=buildIFC(state),name=fileBase()+'.ifc',blob=new Blob([ifc],{type:'application/x-step'});
    downloadBlob(blob,name);void receipt(blob,name);
    toast('IFC4 concept exported — verify in the target BIM application');
  } catch (err) { toast('IFC export blocked: ' + err.message); }
};
$('btnNewIFCLineage').onclick=()=>{
  if(!confirm('Start a new IFC identity lineage for this independent project copy? Future exports will not match earlier GlobalIds. Save the project after changing lineage.'))return;
  state.ifcLineage=createIFCLineage();
  toast('New IFC lineage started — save this project before exporting.');
};
initIFCRevisionReview();
initIFCClashReview();
let ifcReport = null;
$('btnInspectIFC').onclick = () => $('fileIFC').click();
$('fileIFC').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  ifcReport = null; $('btnIFCReport').disabled = true; $('btnInspectIFC').disabled = true;
  $('ifcSummary').textContent = 'Inspecting local IFC…';
  if (!$('ifcDialog').open) $('ifcDialog').showModal();
  try {
    if (f.size > IFC_MAX_BYTES) throw new Error('IFC inspection is limited to 16 MiB.');
    ifcReport = inspectIFC(await f.text());
    const c = ifcReport.counts;
    $('ifcSummary').textContent = `${ifcReport.schema} · ${ifcReport.records} records · ${ifcReport.danglingReferences} unresolved references\n\n` + Object.entries(c).map(([key,n]) => `${key}: ${n}`).join('\n') + '\n\n' + ifcReport.scope;
    $('btnIFCReport').disabled = false;
  } catch (err) { $('ifcSummary').textContent = 'Inspection failed: ' + err.message; }
  finally { $('btnInspectIFC').disabled = false; }
};
$('btnIFCClose').onclick = () => $('ifcDialog').close();
$('btnIFCReport').onclick = () => { if (ifcReport) downloadText(JSON.stringify(ifcReport,null,2), 'ifc-inspection.json','application/json'); };
const sheetDesigner=initSheetDesigner({getProject:()=>state,beginQAReceipt});
initIFCReader(sheetDesigner);
$('btnSheetCapture3D').onclick=async ()=>{
  if(!is3D){switchTab(true);toast('Frame the 3D view, then use Export → Add 3D view to sheets');return;}
  if(!sheetDesigner.canCapture()){toast('Sheet view budget reached or PDF export active.');return;}
  if(rebuildTimer!==null){toast('Model updating; wait and frame the view again before capture.');return;}
  const btn=$('btnSheetCapture3D');btn.disabled=true;
  const source=state.projectName,detail=`Editable concept 3D viewport | ${$('presetSel').selectedOptions[0]?.textContent||'Current lighting'} | ${state.renderStudio.look==='studio'?'Studio surface preview':'Classic'} | ${state.renderStudio.exposure.toFixed(1)} EV | ${$('cleanRender').checked?'Clean guides':'Guides shown'}`;
  try{
    const output=await capture3D(2,{maxSide:2560,maxPixels:3686400});
    const n=sheetDesigner.addView({...output,title:'Concept perspective',source,detail});
    toast(`View added to presentation sheets (${n}/8)`);
  }catch(err){toast('Sheet capture failed: '+err.message);}finally{btn.disabled=false;}
};

const aiBrief = () => buildAIBrief(state, {
  season: $('seasonSel').value,
  hours: 4 + $('sunSlider').value / 100 * 16,
  preset: $('presetSel').value,
  quality: highQ ? 'high' : 'draft',
  renderStudio: state.renderStudio,
});

$('btnExportAI').onclick = () => {
  downloadText(aiBrief(), fileBase() + '_AI_brief.md', 'text/markdown');
  toast('AI brief downloaded — attach your PNG render in Gemini / ChatGPT and paste the prompt');
};

$('btnCopyAI').onclick = async () => {
  const prompt = aiBrief().split('## PASTE THIS PROMPT (with the render attached)')[1].split('---')[0].trim();
  try {
    await navigator.clipboard.writeText(prompt);
    toast('AI prompt copied — paste it with your render in Nano Banana / Gemini');
  } catch {
    downloadText(prompt, fileBase() + '_AI_prompt.txt');
    toast('Clipboard blocked — prompt downloaded as TXT instead');
  }
};

/* ================= VIDEO PRODUCTION STUDIO ================= */
let currentVideoPackage = null;
function videoSettings() {
  return {
    purpose: $('videoPurpose').value,
    audience: $('videoAudience').value,
    duration: Number($('videoDuration').value),
    aspect: $('videoAspect').value,
    style: $('videoStyle').value,
    voice: $('videoVoice').value,
    music: $('videoMusic').value,
    cta: $('videoCTA').value,
    notes: $('videoNotes').value,
  };
}
function videoContext() {
  return {
    season: $('seasonSel').value,
    hours: 4 + $('sunSlider').value / 100 * 16,
    preset: $('presetSel').value,
    quality: highQ ? 'high' : 'draft',
    renderStudio: state.renderStudio,
  };
}
function setVideoExports(enabled) {
  for (const id of ['btnVideoCopy', 'btnVideoMD', 'btnVideoCSV', 'btnVideoSRT']) $(id).disabled = !enabled;
}
function updateVideoFacts() {
  const rooms = state.rooms.map(r => r.name).filter(Boolean);
  $('videoProjectFacts').textContent = [
    `Project: ${state.projectName} · Region: ${regionOf(state).name}`,
    `Model: ${state.walls.length} walls · ${state.doors.length} doors · ${state.windows.length} windows · ${rooms.length} named spaces`,
    `Spaces: ${rooms.join(', ') || 'none supplied — the brief will not invent room names'}`,
    `Materials: ${state.matWalls} walls / ${state.matFloor} floor · Site: ${state.site ? (state.site.address || `${state.site.lat}, ${state.site.lon}`) : 'not set'}`,
    `Scale: ${state.importMeta?.kind === 'dxf' ? 'DXF units detected/selected' : state.imgMetersPerPixel ? 'calibrated' : state.planImage ? 'provisional — calibrate before dimensional claims' : 'editable concept geometry — confirm before technical claims'}`,
  ].join('\n');
}
function generateVideoPackage() {
  try {
    currentVideoPackage = buildVideoPackage(state, videoSettings(), videoContext());
    $('videoPromptOutput').value = currentVideoPackage.brief;
    $('videoStatus').textContent = `${currentVideoPackage.shots.length} timed shots · ${currentVideoPackage.settings.duration}s · ${currentVideoPackage.settings.aspect} · ready to edit/copy/export`;
    setVideoExports(true);
    return currentVideoPackage;
  } catch (err) {
    currentVideoPackage = null; setVideoExports(false);
    $('videoStatus').textContent = 'Could not generate the video package: ' + err.message;
    return null;
  }
}
function markVideoStale() {
  currentVideoPackage = null; setVideoExports(false);
  $('videoStatus').textContent = 'Settings changed — select Generate to refresh the prompt and timed assets.';
}
$('btnVideoStudio').onclick = () => {
  updateVideoFacts();
  $('videoDlg').style.display = '';
  generateVideoPackage();
};
$('btnVideoGenerate').onclick = generateVideoPackage;
for (const id of ['videoPurpose', 'videoAudience', 'videoDuration', 'videoAspect', 'videoStyle', 'videoVoice', 'videoMusic', 'videoCTA', 'videoNotes'])
  $(id).addEventListener($(id).tagName === 'SELECT' ? 'change' : 'input', markVideoStale);
$('btnVideoClose').onclick = () => { $('videoDlg').style.display = 'none'; };
$('btnVideoCopy').onclick = async () => {
  if (!currentVideoPackage) return;
  try {
    await navigator.clipboard.writeText($('videoPromptOutput').value);
    toast('Full video production prompt copied');
  } catch {
    downloadText($('videoPromptOutput').value, fileBase() + '_video-production-prompt.txt');
    toast('Clipboard blocked — video prompt downloaded as TXT instead');
  }
};
$('btnVideoMD').onclick = () => {
  if (!currentVideoPackage) return;
  downloadText($('videoPromptOutput').value, fileBase() + '_video-production-brief.md', 'text/markdown');
  toast('Editable video production brief downloaded');
};
$('btnVideoCSV').onclick = () => {
  if (!currentVideoPackage) return;
  downloadText(buildVideoCSV(currentVideoPackage), fileBase() + '_video-shot-list.csv', 'text/csv;charset=utf-8');
  toast('Timed editor shot list downloaded');
};
$('btnVideoSRT').onclick = () => {
  if (!currentVideoPackage) return;
  downloadText(buildVideoSRT(currentVideoPackage), fileBase() + '_video-captions.srt', 'application/x-subrip');
  toast('Synchronized video captions downloaded');
};

/* ================= SKETCH TO PLAN ================= */
$('btnSketch').onclick = () => { $('sketchDlg').style.display = ''; };
$('sketchClose').onclick = () => { $('sketchDlg').style.display = 'none'; };
$('btnSketchImage').onclick = () => {
  $('sketchDlg').style.display = 'none';
  $('fileImport').click(); // existing import flow: image underlay + calibrate
};

$('btnGenLayout').onclick = () => {
  const { rooms, errors } = parseSchedule($('roomSchedule').value);
  if (errors.length) { toast('Could not read: "' + errors[0] + '" — use e.g. Room 1: 4 x 5'); return; }
  if (!rooms.length) { toast('Add at least one room with dimensions'); return; }
  if (!$('programmeSketchNotice').hidden && !confirm('Replace the current drawing with a generic corridor concept? The adjacency diagram is not applied. You can undo the change.')) return;
  const gen = generateLayout(rooms, nextId);
  if (!gen.walls.length) { toast('Nothing to generate — check the schedule'); return; }

  pushUndo(); // one undo restores the previous model
  const palette = ['#7fb3fa', '#fac97f', '#9be29b', '#e79bf0', '#f09b9b', '#9be2dd'];
  state.walls = gen.walls;
  state.doors = gen.doors;
  state.windows = gen.windows;
  state.rooms = gen.rooms.map((r, i) => ({ id: r.id, x: r.x, y: r.y, name: r.name, color: palette[i % palette.length] }));
  nextId = gen.nextId;
  selection = null;

  $('sketchDlg').style.display = 'none';
  $('programmeSketchNotice').hidden=true;
  if (is3D) switchTab(false);
  zoomFit();
  updateProps();
  toast(`Layout generated: ${state.rooms.length} spaces · ${state.walls.length} walls · ${gen.totalArea.toFixed(1)} m² — export DXF for AutoCAD/Revit`);
};

/* ================= VOICE NOTE TO MOCK-UP ================= */
const DEFAULT_VOICE_BRIEF = $('voiceBrief').value;
let voiceRooms = [], voiceFeatures = {}, voiceWarnings = [], voiceAccepted = new Set();
let recognition = null, dictating = false, dictationBase = '', dictationFinal = '';
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

function stopDictation() {
  if (recognition && dictating) recognition.stop();
}
function setupDictation() {
  if (!SpeechRecognition) {
    $('voiceStatus').textContent = 'Live dictation is not supported here — type or paste the brief instead.';
    $('btnMic').disabled = true;
    return;
  }
  $('voiceStatus').textContent = 'Microphone ready · browser speech service may require internet.';
  if (recognition) return;
  recognition = new SpeechRecognition();
  recognition.lang = 'en-ZA';
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.onstart = () => {
    dictating = true;
    $('btnMic').textContent = '⏹ Stop dictation';
    $('btnMic').classList.add('listening');
    $('voiceStatus').textContent = 'Listening… describe rooms, counts and positions.';
  };
  recognition.onresult = event => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const phrase = event.results[i][0].transcript;
      if (event.results[i].isFinal) dictationFinal += phrase + ' ';
      else interim += phrase;
    }
    $('voiceBrief').value = [dictationBase, dictationFinal.trim(), interim.trim()].filter(Boolean).join(' ');
  };
  recognition.onerror = event => {
    $('voiceStatus').textContent = event.error === 'not-allowed'
      ? 'Microphone permission denied — type or paste the brief instead.'
      : `Dictation stopped (${event.error}) — the typed brief is preserved.`;
  };
  recognition.onend = () => {
    dictating = false;
    $('btnMic').textContent = '🎙 Start dictation';
    $('btnMic').classList.remove('listening');
    if (!$('voiceStatus').textContent.includes('denied')) $('voiceStatus').textContent = 'Dictation stopped · review the text, then generate.';
  };
}
$('btnMic').onclick = () => {
  setupDictation();
  if (!recognition) return;
  if (dictating) { stopDictation(); return; }
  try {
    dictationBase = $('voiceBrief').value.trim();
    dictationFinal = '';
    recognition.start();
  } catch { toast('Dictation is already starting — please wait'); }
};

function applyVoiceLayout() {
  const gen = generateLayout(voiceRooms, nextId, voiceFeatures);
  if (!gen.walls.length) { toast('Nothing to generate — add at least one supported room'); return null; }
  pushUndo();
  const palette = ['#7fb3fa', '#fac97f', '#9be29b', '#e79bf0', '#f09b9b', '#9be2dd'];
  state.walls = gen.walls;
  state.doors = gen.doors;
  state.windows = gen.windows;
  state.rooms = gen.rooms.map((r, i) => ({ id: r.id, x: r.x, y: r.y, name: r.name, color: palette[i % palette.length] }));
  state.voiceBrief = $('voiceBrief').value;
  state.voiceMeta = { rooms: voiceRooms, features: voiceFeatures, assumptions: voiceWarnings };
  state.importMeta = null;
  nextId = gen.nextId;
  selection = null;
  if (is3D) switchTab(false);
  zoomFit(); updateProps();
  return gen;
}
function renderVoiceReview(gen) {
  const area = gen ? ` · ${gen.totalArea.toFixed(1)} m²` : '';
  $('voicePreview').style.display = '';
  $('voicePreview').textContent = [
    `Editable mock-up: ${voiceRooms.length} requested spaces + central passage${area}`,
    ...voiceRooms.map(r => `${r.name}: ${r.w} × ${r.l} m · ${r.zone}${r.xPreference ? ' / ' + r.xPreference : ''} · ${r.dimensionSource}`),
    ...voiceWarnings.map(w => `⚠ ${w}`),
  ].join('\n');
  const suggestions = suggestSpaces(voiceRooms, voiceFeatures).filter(s => !voiceAccepted.has(s.key));
  $('voiceSuggestions').style.display = '';
  const list = $('voiceSuggestionList');
  list.replaceChildren();
  for (const suggestion of suggestions) {
    const row = document.createElement('div'); row.className = 'suggestion-item';
    const copy = document.createElement('div'); copy.className = 'suggestion-copy';
    const title = document.createElement('strong'); title.textContent = suggestion.label;
    const reason = document.createElement('span'); reason.textContent = suggestion.reason;
    const place = document.createElement('span'); place.textContent = 'Suggested position: ' + suggestion.placement;
    copy.append(title, reason, place);
    const add = document.createElement('button');
    add.textContent = suggestion.action === 'parking' ? 'Add parking' : 'Add & rebuild';
    add.onclick = () => {
      voiceAccepted.add(suggestion.key);
      if (suggestion.room) {
        voiceRooms.push({ ...suggestion.room });
        const updated = applyVoiceLayout();
        renderVoiceReview(updated);
        toast(`${suggestion.label} added — one Undo restores the previous mock-up`);
      } else if (suggestion.feature) {
        voiceFeatures[suggestion.feature] = true;
        const updated = applyVoiceLayout();
        renderVoiceReview(updated);
        toast('Second passage exit added — fire escape design still requires professional review');
      } else if (suggestion.action === 'parking') {
        state.parking = autoParking(state, { angle: 90, flow: 'two-way', side: 'S', target: 30 });
        if (is3D) rebuild3D();
        renderVoiceReview(null);
        toast('Parking and traffic flow added on the south side — visible when you close this dialog');
      }
    };
    row.append(copy, add); list.appendChild(row);
  }
  if (!suggestions.length) list.textContent = 'No additional high-priority omissions detected. Review storage, accessibility, fire design and services with the project team.';
  $('btnVoiceView').style.display = '';
}
$('btnVoiceGenerate').onclick = () => {
  stopDictation();
  const parsed = parseVoiceBrief($('voiceBrief').value.trim());
  if (!parsed.rooms.length) { toast(parsed.warnings[0]); return; }
  voiceRooms = parsed.rooms;
  voiceFeatures = parsed.features;
  voiceWarnings = parsed.warnings;
  voiceAccepted = new Set();
  const gen = applyVoiceLayout();
  if (gen) {
    renderVoiceReview(gen);
    toast(`Mock-up generated: ${state.rooms.length} spaces · ${state.walls.length} walls — review sizes and optional suggestions`);
  }
};
$('btnVoice').onclick = () => { setupDictation(); $('voiceDlg').style.display = ''; };
$('btnVoiceView').onclick = () => { $('voiceDlg').style.display = 'none'; };
$('voiceClose').onclick = () => { stopDictation(); $('voiceDlg').style.display = 'none'; };

/* ================= DRAWING REVISION REVIEW ================= */
let revisionResult = null, revisionSelectedId = null, revisionBusy = false;

function revisionError(message = '') {
  $('revError').textContent = message;
  $('revError').style.display = message ? '' : 'none';
}
function revisionBase() {
  return ($('revTitle').value.trim() || state.projectName || 'drawing-revision-review')
    .replace(/[<>:"/\\|?*]+/g, '-').replace(/\s+/g, '_').slice(0, 100);
}
function selectedRevision() {
  return revisionResult?.changes.find(c => c.id === revisionSelectedId) || null;
}
function updateRevisionExports() {
  for (const id of ['btnRevOverlay', 'btnRevChanges', 'btnRevDXF', 'btnRevPDF', 'btnRevCSV'])
    $(id).disabled = !revisionResult || revisionBusy;
}
function setRevisionBusy(busy, message = '') {
  revisionBusy = busy;
  $('btnRevCompare').disabled = busy;
  $('btnRevCompare').textContent = busy ? 'Working…' : 'Compare / re-run';
  if (message) $('revStatusMsg').textContent = message;
  updateRevisionExports();
}
function revisionDimensions(change) {
  return revisionResult?.metersPerPixel
    ? `${(change.w * revisionResult.metersPerPixel).toFixed(2)} × ${(change.h * revisionResult.metersPerPixel).toFixed(2)} m`
    : `${Math.round(change.w)} × ${Math.round(change.h)} px`;
}
function renderRevisionPreview() {
  if (!revisionResult) return;
  const preview = makeRevisionPreview(revisionResult, revisionSelectedId);
  const target = $('revisionCanvas');
  target.width = preview.width; target.height = preview.height;
  target.getContext('2d', { alpha: false }).drawImage(preview, 0, 0);
}
function renderRevisionRegister() {
  const list = $('revChangeList');
  list.replaceChildren();
  if (!revisionResult) {
    const empty = document.createElement('div'); empty.className = 'muted small'; empty.style.padding = '10px';
    empty.textContent = 'Run a comparison to populate the register.'; list.appendChild(empty); return;
  }
  $('revRegisterTitle').textContent = `Change register (${revisionResult.changes.length})`;
  if (!revisionResult.changes.length) {
    const empty = document.createElement('div'); empty.className = 'muted small'; empty.style.padding = '10px';
    empty.textContent = 'No regions passed the current noise filter. Check alignment or reduce Minimum change.'; list.appendChild(empty); return;
  }
  for (const change of revisionResult.changes) {
    const button = document.createElement('button');
    button.className = `rev-change ${change.type}${change.id === revisionSelectedId ? ' selected' : ''}`;
    button.dataset.changeId = change.id;
    const id = document.createElement('span'); id.className = 'rev-id'; id.textContent = change.id;
    const type = document.createElement('span'); type.className = 'rev-type'; type.textContent = change.type.toUpperCase();
    const size = document.createElement('span'); size.className = 'rev-size'; size.textContent = revisionDimensions(change);
    button.append(id, type, size);
    button.onclick = () => selectRevision(change.id);
    list.appendChild(button);
  }
}
function selectRevision(id) {
  if (!revisionResult?.changes.some(c => c.id === id)) return;
  revisionSelectedId = id;
  const change = selectedRevision();
  $('revSelectedInfo').textContent = `${change.id} · ${change.type.toUpperCase()} · ${revisionDimensions(change)} · ${change.pixels} changed pixels`;
  $('revItemStatus').value = change.status || 'Open';
  $('revItemComment').value = change.comment || '';
  renderRevisionPreview(); renderRevisionRegister();
}
function clearRevisionPreview() {
  revisionResult = null; revisionSelectedId = null;
  const canvas = $('revisionCanvas'); canvas.width = 1000; canvas.height = 500;
  const ctx = canvas.getContext('2d', { alpha: false }); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#65707b'; ctx.font = '18px Segoe UI'; ctx.textAlign = 'center';
  ctx.fillText('Select two revisions and run Compare', 500, 250);
  $('revSelectedInfo').textContent = 'No change selected.';
  $('revItemComment').value = ''; $('revItemStatus').value = 'Open';
  renderRevisionRegister(); updateRevisionExports();
}
function invalidateRevision() {
  if (revisionBusy) return;
  if (revisionResult) $('revStatusMsg').textContent = 'Inputs changed — re-run Compare before exporting.';
  clearRevisionPreview();
}
async function downloadRevisionCanvas(canvas, filename) {
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Could not create the PNG export');
  downloadBlob(blob, filename);
}

$('btnReview').onclick = () => {
  if ($('revTitle').value === 'Drawing Revision Review' && state.projectName)
    $('revTitle').value = state.projectName + ' — Revision Review';
  $('reviewDlg').style.display = '';
  if (!revisionResult && !$('revChangeList').children.length) clearRevisionPreview();
};
$('btnRevClose').onclick = () => { $('reviewDlg').style.display = 'none'; };
for (const id of ['revOldFile', 'revNewFile', 'revOldPage', 'revNewPage', 'revOffsetX', 'revOffsetY', 'revScale', 'revThreshold', 'revMinPixels', 'revDrawingWidth'])
  $(id).addEventListener('change', invalidateRevision);
$('revItemStatus').onchange = () => { const c = selectedRevision(); if (c) { c.status = $('revItemStatus').value; renderRevisionRegister(); } };
$('revItemComment').oninput = () => { const c = selectedRevision(); if (c) c.comment = $('revItemComment').value; };
$('btnRevPrev').onclick = () => {
  if (!revisionResult?.changes.length) return;
  const i = revisionResult.changes.findIndex(c => c.id === revisionSelectedId);
  selectRevision(revisionResult.changes[(i <= 0 ? revisionResult.changes.length : i) - 1].id);
};
$('btnRevNext').onclick = () => {
  if (!revisionResult?.changes.length) return;
  const i = revisionResult.changes.findIndex(c => c.id === revisionSelectedId);
  selectRevision(revisionResult.changes[(i + 1 + revisionResult.changes.length) % revisionResult.changes.length].id);
};
$('revisionCanvas').onclick = event => {
  if (!revisionResult) return;
  const rect = event.currentTarget.getBoundingClientRect();
  const x = (event.clientX - rect.left) * revisionResult.width / rect.width;
  const y = (event.clientY - rect.top) * revisionResult.height / rect.height;
  const hit = [...revisionResult.changes].reverse().find(c => x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h);
  if (hit) selectRevision(hit.id);
};
$('btnRevCompare').onclick = async () => {
  const oldFile = $('revOldFile').files[0], newFile = $('revNewFile').files[0];
  revisionError();
  if (!oldFile || !newFile) { revisionError('Choose both an old and a new PDF/image revision.'); return; }
  setRevisionBusy(true, 'Loading old revision…');
  try {
    const oldSource = await loadRevisionSource(oldFile, $('revOldPage').value);
    setRevisionBusy(true, 'Loading new revision…');
    const newSource = await loadRevisionSource(newFile, $('revNewPage').value);
    setRevisionBusy(true, 'Comparing ink and grouping change regions…');
    revisionResult = await compareRevisions(oldSource, newSource, {
      offsetX: $('revOffsetX').value, offsetY: $('revOffsetY').value, scale: $('revScale').value,
      threshold: $('revThreshold').value, minPixels: $('revMinPixels').value,
      drawingWidthM: $('revDrawingWidth').value,
    });
    revisionSelectedId = revisionResult.changes[0]?.id || null;
    renderRevisionPreview(); renderRevisionRegister();
    if (revisionSelectedId) selectRevision(revisionSelectedId);
    else {
      $('revSelectedInfo').textContent = 'No change selected.';
      $('revItemComment').value = ''; $('revItemStatus').value = 'Open';
    }
    const scale = revisionResult.metersPerPixel ? 'metric CAD markers enabled' : 'unitless CAD markers — enter a confirmed sheet width for metres';
    $('revStatusMsg').textContent = `${revisionResult.changes.length} change region(s) · ${scale}${revisionResult.stats.truncated ? ' · capped at 120 largest regions' : ''}`;
    toast(revisionResult.changes.length ? `Revision review ready: ${revisionResult.changes.length} numbered change regions` : 'Comparison complete — no regions passed the current filter');
  } catch (err) {
    revisionResult = null; revisionSelectedId = null;
    revisionError(err.message || 'Revision comparison failed');
    $('revStatusMsg').textContent = 'Comparison failed. Check both files and PDF page numbers.';
  } finally { setRevisionBusy(false); }
};
$('btnRevOverlay').onclick = async () => {
  if (!revisionResult) return;
  await downloadRevisionCanvas(makeRevisionSheet(revisionResult, $('revTitle').value.trim(), 'overlay'), revisionBase() + '_old-blue_new-red.png');
  toast('Old-blue / new-red overlay downloaded');
};
$('btnRevChanges').onclick = async () => {
  if (!revisionResult) return;
  await downloadRevisionCanvas(makeRevisionSheet(revisionResult, $('revTitle').value.trim(), 'changes'), revisionBase() + '_changes-drawing.png');
  toast('Separate changes drawing downloaded');
};
$('btnRevDXF').onclick = () => {
  if (!revisionResult) return;
  downloadText(buildRevisionDXF(revisionResult), revisionBase() + '_change-markers.dxf', 'application/dxf');
  toast(revisionResult.metersPerPixel ? 'Metric DXF markers downloaded for Archicad / Revit / AutoCAD' : 'Unitless DXF markers downloaded — confirm drawing scale in CAD');
};
$('btnRevCSV').onclick = () => {
  if (!revisionResult) return;
  downloadText(buildRevisionCSV(revisionResult), revisionBase() + '_change-register.csv', 'text/csv;charset=utf-8');
  toast('Change register downloaded with status and comments');
};
$('btnRevPDF').onclick = async () => {
  if (!revisionResult) return;
  setRevisionBusy(true, 'Building full overlay and detailed PDF report…'); revisionError();
  try {
    const blob = await buildRevisionPDF(revisionResult, $('revTitle').value.trim() || 'Drawing Revision Review');
    downloadBlob(blob, revisionBase() + '_review-report.pdf');
    $('revStatusMsg').textContent = `PDF report downloaded · ${revisionResult.changes.length} registered region(s)`;
    toast('Professional PDF review report downloaded');
  } catch (err) { revisionError('PDF export failed: ' + err.message); }
  finally { setRevisionBusy(false); }
};

/* ================= RESEARCH & EVOLUTION STUDIO ================= */
let currentResearchAudit = auditProject(state);
const researchNode = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
function markResearchHandoffStale() {
  if (!$('researchHandoffOutput').value) return;
  $('researchHandoffOutput').dataset.stale = 'true';
  $('btnResearchHandoff').textContent = 'Generate / refresh handoff (changes pending)';
}
function setResearchTab(name) {
  document.querySelectorAll('.research-tab').forEach(b => b.classList.toggle('active', b.dataset.researchTab === name));
  for (const view of ['audit', 'evolution', 'knowledge', 'method'])
    $('research-view-' + view).style.display = view === name ? '' : 'none';
}
document.querySelectorAll('.research-tab').forEach(b => b.onclick = () => setResearchTab(b.dataset.researchTab));

function renderResearchAudit() {
  currentResearchAudit = auditProject(state);
  $('researchProjectName').textContent = `${state.projectName || 'Architectural Project'} · ${regionOf(state).name} · audit reflects the current model`;
  $('researchConfirmed').textContent = currentResearchAudit.counts.confirmed;
  $('researchActions').textContent = currentResearchAudit.counts.action;
  $('researchReviews').textContent = currentResearchAudit.counts.review;
  const list = $('researchAuditList'); list.replaceChildren();
  for (const item of currentResearchAudit.items) {
    const card = researchNode('article', `research-audit-item ${item.status}`);
    card.append(
      researchNode('strong', '', item.title),
      researchNode('span', 'research-domain', `${item.domain} · ${item.status}`),
      researchNode('p', '', item.evidence),
      researchNode('p', 'research-next', 'Next: ' + item.next),
    );
    if (item.id === 'north' && !state.northConfirmed) {
      const confirm = researchNode('button', '', `Confirm current north (${state.northDeg || 0}°)`);
      confirm.onclick = () => {
        state.northConfirmed = true;
        renderResearchAudit(); markResearchHandoffStale();
        toast('North marked as user-confirmed — recheck if plan orientation changes');
      };
      card.appendChild(confirm);
    }
    list.appendChild(card);
  }
}
function renderResearchNotes() {
  const list = $('researchNotes'); list.replaceChildren();
  const notes = state.research?.notes || [];
  if (!notes.length) {
    list.appendChild(researchNode('div', 'muted small', 'No entries yet. Add only confirmed decisions, explicit assumptions or lessons worth reusing.'));
    return;
  }
  notes.forEach(note => {
    const card = researchNode('article', 'research-note');
    card.append(researchNode('strong', '', note.role), researchNode('p', '', note.text));
    const remove = researchNode('button', '', 'Remove');
    remove.title = 'Remove this ledger entry';
    remove.onclick = () => {
      state.research.notes = state.research.notes.filter(n => n.id !== note.id);
      renderResearchNotes(); markResearchHandoffStale();
    };
    card.appendChild(remove); list.appendChild(card);
  });
}
function renderResearchRun() {
  const run = state.research?.run;
  const body = $('researchExperimentRows'); body.replaceChildren();
  $('btnResearchCSV').disabled = !run;
  $('btnResearchJSON').disabled = !run;
  $('btnResearchView').disabled = !state.parking;
  if (!run?.history?.length) {
    const row = researchNode('tr'), cell = researchNode('td', 'research-empty', 'Run a study to populate the keep/discard ledger.');
    cell.colSpan = 7; row.appendChild(cell); body.appendChild(row);
    $('researchRunStatus').textContent = 'No study yet. The baseline will use current parking when present, otherwise 90° · two-way · south.';
    $('researchSelected').textContent = 'Nothing selected.';
    $('btnResearchApply').disabled = true;
    return;
  }
  const best = researchCandidate(run, run.bestId);
  const kept = run.history.filter(r => r.decision === 'keep').length;
  $('researchRunStatus').textContent = `${run.history.length - 1} candidate options + baseline · ${run.iterations} iterations · seed ${run.seed} · ${kept} champion improvement${kept === 1 ? '' : 's'} · best ${best.id} at ${best.score.toFixed(3)} points`;
  for (const experiment of run.history) {
    const row = researchNode('tr');
    if (experiment.id === run.bestId) row.classList.add('champion');
    if (experiment.id === run.selectedId) row.classList.add('selected');
    const values = [
      experiment.id + (experiment.id === run.bestId ? ' ★' : ''), experiment.iteration,
      `${experiment.params.angle}° · ${experiment.params.flow} · ${experiment.params.side} / ${experiment.params.target}`,
      experiment.metrics.total, experiment.metrics.areaPerBay.toFixed(2), experiment.score.toFixed(3), experiment.decision.toUpperCase(),
    ];
    values.forEach((value, index) => row.appendChild(researchNode('td', index === 6 ? experiment.decision : '', String(value))));
    row.title = experiment.reason;
    row.onclick = () => { run.selectedId = experiment.id; renderResearchRun(); };
    body.appendChild(row);
  }
  const selected = researchCandidate(run) || best;
  if (selected) {
    run.selectedId = selected.id;
    const appliedToCurrent = run.applied?.candidateId === selected.id && state.parking &&
      ['angle', 'flow', 'side', 'target'].every(key => state.parking[key] === selected.params[key]);
    $('researchSelected').textContent = [
      `${selected.id}${selected.id === best.id ? ' · CURRENT CHAMPION' : ''}`,
      paramsLabel(selected.params),
      `Score: ${selected.score.toFixed(3)} / 100`,
      `Generated: ${selected.metrics.total} bays (${selected.metrics.accessible} accessible)`,
      `Field: ${selected.metrics.area} m² · ${selected.metrics.areaPerBay} m²/bay`,
      `Target fit: ${(selected.metrics.targetFit * 100).toFixed(0)}% · aisle ${selected.metrics.aisle} m`,
      `Area index: ${selected.metrics.landEfficiency} · circulation index: ${selected.metrics.circulation}`,
      '', selected.reason,
      appliedToCurrent ? '\n✓ Applied to current project parking.' : '\nNot applied to the current parking layout.',
    ].join('\n');
  }
  $('btnResearchApply').disabled = !selected;
}
function refreshResearchStudio() {
  if (!state.research || !Array.isArray(state.research.notes)) state.research = { run: null, notes: [] };
  renderResearchAudit(); renderResearchRun(); renderResearchNotes();
}
function generateResearchHandoff() {
  currentResearchAudit = auditProject(state);
  $('researchHandoffOutput').value = buildKimiHandoff(state, currentResearchAudit, state.research?.run, state.research?.notes || [], { includeSite: $('researchIncludeSite').checked });
  $('researchHandoffOutput').dataset.stale = 'false';
  $('btnResearchHandoff').textContent = 'Generate / refresh handoff';
  $('btnResearchCopyHandoff').disabled = false;
  $('btnResearchHandoffMD').disabled = false;
}
$('btnResearch').onclick = () => {
  refreshResearchStudio(); setResearchTab('audit');
  $('researchDlg').style.display = '';
  if (!$('researchHandoffOutput').value) generateResearchHandoff();
};
$('btnResearchClose').onclick = () => { $('researchDlg').style.display = 'none'; };
$('btnResearchRefresh').onclick = () => { renderResearchAudit(); markResearchHandoffStale(); toast('Audit refreshed from current project state'); };
$('btnResearchRun').onclick = () => {
  if (!state.walls.length) { toast('Add or import building geometry before running parking experiments'); return; }
  try {
    state.research.run = runParkingStudy(state, {
      target: Number($('researchTarget').value), iterations: Number($('researchIterations').value),
      priority: $('researchPriority').value, seed: Number($('researchSeed').value),
    });
    renderResearchRun(); markResearchHandoffStale();
    toast(`Study complete: ${state.research.run.history.length - 1} alternatives measured · project unchanged`);
  } catch (err) { toast('Research run failed: ' + err.message); }
};
$('btnResearchApply').onclick = () => {
  const run = state.research?.run, selected = researchCandidate(run);
  if (!selected) return;
  pushUndo();
  state.parking = autoParking(state, { ...selected.params });
  run.applied = { candidateId: selected.id, appliedAt: new Date().toISOString() };
  if (is3D) rebuild3D();
  renderResearchRun(); renderResearchAudit(); markResearchHandoffStale();
  toast(`${selected.id} applied: ${state.parking.field.total} bays · Ctrl+Z restores the previous parking`);
};
$('btnResearchView').onclick = () => {
  if (!state.parking) return;
  $('researchDlg').style.display = 'none';
  if (!is3D) switchTab(true); else rebuild3D();
};
$('btnResearchNoteAdd').onclick = () => {
  const text = $('researchNoteText').value.trim();
  if (!text) { toast('Type a decision, constraint or lesson first'); return; }
  state.research.notes.push({ id: Date.now(), role: $('researchNoteRole').value, text });
  $('researchNoteText').value = '';
  renderResearchNotes(); markResearchHandoffStale();
};
$('researchIncludeSite').addEventListener('change', markResearchHandoffStale);
$('btnResearchHandoff').onclick = generateResearchHandoff;
$('btnResearchCopyHandoff').onclick = async () => {
  const text = $('researchHandoffOutput').value; if (!text) return;
  try { await navigator.clipboard.writeText(text); toast('Kimi research handoff copied'); }
  catch { downloadText(text, fileBase() + '_kimi-research-handoff.txt'); toast('Clipboard blocked — handoff downloaded as TXT'); }
};
$('btnResearchHandoffMD').onclick = () => {
  const text = $('researchHandoffOutput').value; if (!text) return;
  downloadText(text, fileBase() + '_kimi-research-handoff.md', 'text/markdown');
  toast('Editable Kimi handoff downloaded');
};
$('btnResearchReport').onclick = () => {
  currentResearchAudit = auditProject(state);
  downloadText(buildResearchReport(state, currentResearchAudit, state.research?.run, state.research?.notes || []), fileBase() + '_research-report.md', 'text/markdown');
  toast('Research and assumption report downloaded');
};
$('btnResearchCSV').onclick = () => {
  const run = state.research?.run; if (!run) return;
  downloadText(buildExperimentCSV(run), fileBase() + '_experiment-ledger.csv', 'text/csv;charset=utf-8');
  toast('Complete keep/discard experiment ledger downloaded');
};
$('btnResearchJSON').onclick = () => {
  currentResearchAudit = auditProject(state);
  const data = buildResearchJSON(state, currentResearchAudit, state.research?.run, state.research?.notes || []);
  downloadText(JSON.stringify(data, null, 2), fileBase() + '_research-selected-option.json', 'application/json');
  toast('Research record and selected parking geometry downloaded · exact site omitted');
};

/* ================= SERVICES ASSISTANT ================= */
$('btnAutoElec').onclick = () => {
  const r = autoElectrical(state);
  state.services.electrical.items = r.items;
  if (is3D) rebuild3D();
  toast(r.note + ' — lights, outlets, switches, DB (schematic)');
};
$('btnAutoDrain').onclick = () => {
  const r = autoDrainage(state);
  state.services.drainage.items = r.items;
  state.services.drainage.lines = r.lines;
  if (is3D) rebuild3D();
  toast(r.note);
};
$('btnServicesClear').onclick = () => {
  state.services.electrical.items = [];
  state.services.drainage.items = []; state.services.drainage.lines = [];
  if (is3D) rebuild3D();
  toast('Services cleared');
};
$('visElec').addEventListener('change', () => { state.services.electrical.visible = $('visElec').checked; if (is3D) rebuild3D(); });
$('visDrain').addEventListener('change', () => { state.services.drainage.visible = $('visDrain').checked; if (is3D) rebuild3D(); });
$('btnSchedule').onclick = () => {
  downloadText(servicesSchedule(state), fileBase() + '_services.md', 'text/markdown');
  toast('Services schedule + design guidance downloaded');
};

$('btnParking').onclick = () => {
  state.parking = autoParking(state, {
    angle: parseInt($('parkAngle').value, 10),
    flow: $('parkFlow').value,
    side: $('parkSide').value,
    target: Math.max(4, parseInt($('parkBays').value, 10) || 30),
  });
  if (!is3D) switchTab(true); else rebuild3D();
  toast(state.parking.note);
};
$('btnParkClear').onclick = () => { state.parking = null; if (is3D) rebuild3D(); toast('Parking removed'); };
$('visPark').addEventListener('change', () => { if (state.parking) { state.parking.visible = $('visPark').checked; if (is3D) rebuild3D(); } });

/* ================= MANUAL NORTH + ELEVATION IMPORT + FLAT SITE ================= */
$('northDeg').addEventListener('change', e => {
  state.northDeg = Math.max(0, Math.min(360, parseFloat(e.target.value) || 0));
  state.northConfirmed = true;
  if (is3D) rebuild3D();
  toast(`North set to ${state.northDeg}° clockwise from the top of the plan`);
});

$('btnFlatSite').onclick = () => {
  const lat = parseFloat($('siteLat').value), lon = parseFloat($('siteLon').value);
  if (!(lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180)) {
    toast('Enter GPS coordinates first (they drive the sun study)'); return;
  }
  const elev = parseFloat($('flatElev').value) || 0;
  const size = parseInt($('siteSize').value, 10);
  const n = 8, values = new Array(n * n).fill(elev);
  state.site = {
    address: $('siteAddress').value.trim() + ' (flat)', lat, lon, size,
    interval: parseFloat($('siteInterval').value), showContours: false,
    n, values, min: elev, max: elev,
  };
  if (!is3D) switchTab(true); else rebuild3D();
  updateSun();
  toast(`Flat site created at ${elev} m ASL (offline mode — no contours on flat ground)`);
};

$('btnElImport').onclick = () => $('fileElevation').click();
$('fileElevation').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  const dataURL = await new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(f); });
  state.elevations.push({
    id: uid(), side: $('elSide').value, name: f.name,
    dataURL, heightM: Math.max(1, parseFloat($('elHeight').value) || 3), visible: true,
  });
  toast(`${$('elSide').value} elevation imported — shown as a reference plane in 3D`);
  if (!is3D) switchTab(true); else rebuild3D();
  updateBrowser();
  e.target.value = '';
});

/* ================= SITE & CONTOURS ================= */
$('btnGeocode').onclick = async () => {
  const q = $('siteAddress').value.trim();
  if (!q) { toast('Type an address first'); return; }
  $('btnGeocode').disabled = true;
  try {
    const r = await geocodeAddress(q, regionOf(state).countryCode);
    $('siteLat').value = r.lat.toFixed(6);
    $('siteLon').value = r.lon.toFixed(6);
    toast('Found: ' + r.label.slice(0, 80));
  } catch (err) { toast(err.message + ' — or type the GPS coordinates manually'); }
  finally { $('btnGeocode').disabled = false; }
};

$('btnSite').onclick = async () => {
  const lat = parseFloat($('siteLat').value), lon = parseFloat($('siteLon').value);
  if (!(lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180)) {
    toast('Enter valid GPS coordinates (or use Find address)'); return;
  }
  const size = parseInt($('siteSize').value, 10);
  const interval = parseFloat($('siteInterval').value);
  $('btnSite').disabled = true;
  $('btnSite').textContent = '⏳ Downloading elevation…';
  try {
    const g = await elevationGrid(lat, lon, size);
    state.site = {
      address: $('siteAddress').value.trim(), lat, lon, size, interval,
      showContours: $('siteContours').checked,
      n: g.n, values: g.values, min: g.min, max: g.max,
    };
    toast(`Site ready — elevation ${g.min.toFixed(0)}–${g.max.toFixed(0)} m above sea level`);
    if (!is3D) switchTab(true); else rebuild3D();
    updateSun();
  } catch (err) { toast(err.message + ' — offline? Use “Flat site” instead'); }
  finally { $('btnSite').disabled = false; $('btnSite').textContent = '🌍 Build site & contours'; }
};

$('btnSiteClear').onclick = () => {
  state.site = null;
  if (is3D) rebuild3D();
  toast('Site removed');
};

$('siteContours').addEventListener('change', () => {
  if (state.site) { state.site.showContours = $('siteContours').checked; if (is3D) rebuild3D(); }
});

function syncSiteUI() {
  $('regionSel').value = state.region || 'ZA';
  $('northDeg').value = state.northDeg || 0;
  if (!state.site) return;
  $('siteAddress').value = state.site.address || '';
  $('siteLat').value = state.site.lat;
  $('siteLon').value = state.site.lon;
  $('siteSize').value = state.site.size;
  $('siteInterval').value = state.site.interval;
  $('siteContours').checked = state.site.showContours !== false;
}

/* ================= BOOT ================= */
const cinematicUI=initCinematic({getProject:()=>state,getScene:()=>state.visualScene,getSequence:()=>state.cinematicSequence,setSequence:v=>{state.cinematicSequence=v;},downloadBlob,beginQAReceipt});
const visualSceneUI=initVisualScene({getProject:()=>state,getScene:()=>state.visualScene,setScene:v=>{state.visualScene=v;},downloadBlob,beginQAReceipt});
const roomDataUI=initRoomDataSheets({getData:()=>state.roomDataSheets,setData:d=>{state.roomDataSheets=d;},getProgramme:()=>state.roomProgramme,getBrief:()=>state.clientBrief,getProjectName:()=>state.projectName,downloadText,downloadBlob});
const spaceReconciliation=initSpaceReconciliation({getProgramme:()=>state.roomProgramme,getBrief:()=>state.clientBrief,downloadText,beginQAReceipt});
const documentCoordUI=initDocumentCoordination({getProject:()=>state,downloadBlob,downloadText,beginQAReceipt});
const archIssueUI=initArchitecturalIssues({getProject:()=>state,downloadBlob,downloadText,beginQAReceipt,openDocumentCoordination:id=>documentCoordUI.openForIssue(id)});
const spaceCoordUI=initSpaceCoordination({getProject:()=>state,downloadBlob,downloadText,beginQAReceipt});
const bimSpaceUI=initBIMSpaces({getProject:()=>state,downloadBlob,downloadText,beginQAReceipt});
const projectQA=initProjectQA({getProject:()=>state,getSheets:()=>sheetDesigner.qaSnapshot(),registry:qaRegistry,downloadText});
initRoomProgramme({getProgramme:()=>state.roomProgramme,setProgramme:p=>{state.roomProgramme=p;},getBrief:()=>state.clientBrief,downloadText,onSketchSchedule:text=>{
  if (!confirm('Replace the existing Sketch to Plan draft with this programme? No drawing changes yet.')) return false;
  $('roomSchedule').value=text;
  $('programmeSketchNotice').hidden=false;
  $('sketchDlg').style.display='';
  return true;
}});
initPrecedentStudio({getBrief:()=>state.clientBrief,setBrief:b=>{state.clientBrief=b;},downloadText});
setTool('select');
init3D(document.getElementById('view3d'));
setProject(state);
syncConceptControls();
updateProps();
clearRevisionPreview();

// scripting / diagnostics hook
window.archiStudio = {
  state,
  rebuild3D: () => rebuild3D(),
  renderOnce: () => tick3D(),
  sun: () => getSunDebug(),
  conceptRender: () => getConceptRenderStatus(),
  benchmarkConcept: () => is3D ? benchmarkConceptRender() : Promise.reject(Error('Open concept 3D first')),
  updateBrowser: () => updateBrowser(),
  review: () => revisionResult,
  videoPackage: () => currentVideoPackage,
  research: () => ({ audit: auditProject(state), run: state.research?.run || null, notes: state.research?.notes || [] }),
};
updateSun();
