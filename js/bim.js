import {validateSpaces,spaceSchedule,SPACE_METHOD} from './bim-space-authoring.js';
import { stableIFCGuid, validLineage, MAX_LOCAL_IFC_ID } from './ifc-identity.js';
// Local, deliberately scoped IFC4 STEP exchange. No external calls or IFC geometry parser.
export const IFC_MAX_BYTES = 16 * 1024 * 1024;
const IFC_MAX_ELEMENTS = 5000;
const IFC_MAX_RECORDS = 250000;
const digits = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
function guid() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let n = 0n;
  for (const b of bytes) n = (n << 8n) | BigInt(b);
  let result = '';
  for (let i = 0; i < 22; i++) { result = digits[Number(n & 63n)] + result; n >>= 6n; }
  return result;
}
// Encode non-ASCII/control characters using STEP X2 UTF-16 escape; escape quote and backslash.
function str(value) {
  let s = '';
  for (let i = 0; i < String(value).length; i++) {
    const c = String(value)[i], code = c.charCodeAt(0);
    s += c === "'" ? "''" : c === '\\' ? '\\\\' : code < 32 || code > 126 ? `\\X2\\${code.toString(16).toUpperCase().padStart(4, '0')}\\X0\\` : c;
  }
  return "'" + s + "'";
}
const real = n => { const s = Number(n).toFixed(8).replace(/0+$/, ''); return s.endsWith('.') ? s + '0' : s; };
const finite = n => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= 1e6;
function fail(msg) { throw new Error(msg); }

export function validateIFCProject(p) {
  if (!p || !Array.isArray(p.walls) || !p.walls.length) fail('Draw or import walls before exporting IFC.');
  if (p.planImage && !(finite(p.imgMetersPerPixel) && p.imgMetersPerPixel > 0)) fail('Calibrate the plan underlay before exporting IFC.');
  if (p.importMeta?.kind === 'dxf' && p.importMeta?.unitAssumed) fail('Confirm the imported DXF units before IFC export.');
  const doors = p.doors || [], windows = p.windows || [];
  if (!Array.isArray(doors) || !Array.isArray(windows) || p.walls.length + doors.length + windows.length > IFC_MAX_ELEMENTS) fail('IFC export exceeds the 5,000-element concept limit.');
  const H = p.wallHeight, T = p.wallThickness;
  if (!finite(H) || H < 0.01 || H > 100 || !finite(T) || T < 0.005 || T > 10) fail('Check wall height and thickness (metres).');
  const walls = new Map();
  const stable=p.ifcLineage!=null, localIds=new Set();
  if(stable&&!validLineage(p.ifcLineage))fail('Invalid IFC project lineage. Start a new lineage or open a valid saved project.');
  const checkId=(id)=>{if(stable&&(!Number.isInteger(id)||id<1||id>MAX_LOCAL_IFC_ID||localIds.has(id)))fail('Persistent IFC export requires unique positive integer wall, door and window IDs within the supported range.');localIds.add(id);};
  for (const w of p.walls) {
    if (!w || w.id == null || walls.has(w.id) || ![w.x1,w.y1,w.x2,w.y2].every(finite)) fail('Invalid or duplicate wall ID/coordinates.');
    checkId(w.id);
    const length = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
    if (length < 0.01) fail(`Wall ${w.id} is too short for IFC export.`);
    walls.set(w.id, { w, length, openings: [] });
  }
  for (const [list, kind] of [[doors,'door'],[windows,'window']]) for (const o of list) {
    const host = o && walls.get(o.wallId);
    const z = kind === 'window' ? o?.sill : 0;
    if (!host || ![o.t,o.width,o.height,z].every(finite) || o.width < 0.01 || o.height < 0.01 || z < 0 || z + o.height > H + 1e-8) fail(`Invalid or unhosted ${kind} ${o?.id ?? ''}: check dimensions and host wall.`);
    checkId(o.id);
    const center = o.t * host.length, start = center - o.width / 2, end = center + o.width / 2;
    if (start < -1e-8 || end > host.length + 1e-8) fail(`${kind} ${o.id} extends beyond wall ${o.wallId}.`);
    host.openings.push({ ...o, kind, z, center, start, end });
  }
  for (const {w, openings} of walls.values()) {
    openings.sort((a,b) => a.start - b.start);
    // The current concept renderer cannot represent stacked or overlapping openings reliably.
    for (let i=1;i<openings.length;i++) if (openings[i].start < openings[i-1].end - 1e-8) fail(`Overlapping openings on wall ${w.id}; separate them before IFC export.`);
  }
  return { walls, H, T, doors: doors.length, windows: windows.length };
}

export function buildIFC(p, { date = new Date(), includeSpaces = false } = {}) {
  const { walls,H,T } = validateIFCProject(p);
  const spaces=includeSpaces?(validateSpaces(p,p.bimSpaces,{requireReview:true}),spaceSchedule(p,p.bimSpaces)):[];
  const rows = [], ids = new Set();
  const entity = (type, args) => { rows.push(`#${rows.length + 1}=${type}(${args});`); return `#${rows.length}`; };
  const root = (label, desc = '$', role=0, local=0) => { let id; if(p.ifcLineage!=null){id=stableIFCGuid(p.ifcLineage,role,local);if(ids.has(id))fail('Duplicate persistent IFC GlobalId.');}else do { id = guid(); } while (ids.has(id)); ids.add(id); return `${str(id)},$,${str(label)},${desc}`; };
  const tuple = values => `(${values.map(real).join(',')})`;
  const point = (...v) => entity('IFCCARTESIANPOINT', tuple(v));
  const dir = (...v) => entity('IFCDIRECTION', tuple(v));
  const zDir = dir(0,0,1), xDir = dir(1,0,0), origin = point(0,0,0);
  const world = entity('IFCAXIS2PLACEMENT3D', `${origin},${zDir},${xDir}`);
  const north = p.northConfirmed && finite(p.northDeg) ? dir(Math.sin(p.northDeg*Math.PI/180),Math.cos(p.northDeg*Math.PI/180)) : '$';
  const ctx = entity('IFCGEOMETRICREPRESENTATIONCONTEXT', `$,'Model',3,0.00001,${world},${north}`);
  const body = entity('IFCGEOMETRICREPRESENTATIONSUBCONTEXT', `'Body','Model',*,*,*,*,${ctx},$,.MODEL_VIEW.,$`);
  const lengthUnit = entity('IFCSIUNIT', '*,.LENGTHUNIT.,$,.METRE.');
  const areaUnit = entity('IFCSIUNIT', '*,.AREAUNIT.,$,.SQUARE_METRE.');
  const volUnit = entity('IFCSIUNIT', '*,.VOLUMEUNIT.,$,.CUBIC_METRE.');
  const angleUnit = entity('IFCSIUNIT', '*,.PLANEANGLEUNIT.,$,.RADIAN.');
  const units = entity('IFCUNITASSIGNMENT', `(${lengthUnit},${areaUnit},${volUnit},${angleUnit})`);
  const name = String(p.projectName || 'ArchiStudio concept').slice(0,120);
  const project = entity('IFCPROJECT', `${root(name, str('Single-storey conceptual architecture; verify before professional use'),0,1)},$,$,$,(${ctx}),${units}`);
  const placement = (parent,x=0,y=0,z=0,dx=1,dy=0) => entity('IFCLOCALPLACEMENT', `${parent},${entity('IFCAXIS2PLACEMENT3D', `${point(x,y,z)},${zDir},${dir(dx,dy,0)}`)}`);
  const sitePlace = placement('$');
  const site = entity('IFCSITE', `${root('Local site','$',0,2)},$,${sitePlace},$,$,.ELEMENT.,$,$,$,$,$`);
  const buildingPlace = placement(sitePlace);
  const building = entity('IFCBUILDING', `${root('Concept building','$',0,3)},$,${buildingPlace},$,$,.ELEMENT.,$,$,$`);
  const storeyPlace = placement(buildingPlace);
  const storey = entity('IFCBUILDINGSTOREY', `${root('Ground floor','$',0,4)},$,${storeyPlace},$,$,.ELEMENT.,0.0`);
  for (const [parent,child,key] of [[project,site,5],[site,building,6],[building,storey,7]]) entity('IFCRELAGGREGATES', `${root('Spatial hierarchy','$',0,key)},${parent},(${child})`);
  const profileOrigin = entity('IFCAXIS2PLACEMENT2D', `${point(0,0)},${dir(1,0)}`);
  const boxRep = (width,depth,height) => {
    const prof = entity('IFCRECTANGLEPROFILEDEF', `.AREA.,$,${profileOrigin},${real(width)},${real(depth)}`);
    const solid = entity('IFCEXTRUDEDAREASOLID', `${prof},${world},${zDir},${real(height)}`);
    const shape = entity('IFCSHAPEREPRESENTATION', `${body},'Body','SweptSolid',(${solid})`);
    return entity('IFCPRODUCTDEFINITIONSHAPE', `$,$,(${shape})`);
  };
  const material = entity('IFCMATERIAL', `${str(String(p.matWalls || 'Unspecified').slice(0,60))},$,$`);
  const wallRefs = [], contained = [];
  for (const {w,length,openings} of walls.values()) {
    const dx = (w.x2-w.x1)/length, dy = -(w.y2-w.y1)/length;
    const wallPlace = placement(storeyPlace,(w.x1+w.x2)/2,-(w.y1+w.y2)/2,0,dx,dy);
    const wall = entity('IFCWALL', `${root(`Wall ${w.id}`,'$',1,w.id)},$,${wallPlace},${boxRep(length,T,H)},${str(String(w.id))},.NOTDEFINED.`);
    contained.push(wall); wallRefs.push(wall);
    for (const o of openings) {
      const localX = o.center - length/2;
      const voidPlace = placement(wallPlace,localX,0,o.z);
      const opening = entity('IFCOPENINGELEMENT', `${root(`${o.kind} opening ${o.id}`,'$',o.kind==='door'?4:5,o.id)},$,${voidPlace},${boxRep(o.width,T+0.02,o.height)},$,.OPENING.`);
      entity('IFCRELVOIDSELEMENT', `${root('Hosted opening','$',o.kind==='door'?6:7,o.id)},${wall},${opening}`);
      const fillPlace = placement(voidPlace);
      // A conceptual solid represents the opening fill, not a manufactured product.
      const fillRep = boxRep(o.width,Math.min(T, o.kind === 'door' ? 0.045 : 0.025),o.height);
      const fill = entity(o.kind==='door'?'IFCDOOR':'IFCWINDOW', `${root(`${o.kind} ${o.id}`,str('Conceptual opening fill, not product specification'),o.kind==='door'?2:3,o.id)},$,${fillPlace},${fillRep},${str(String(o.id))},${real(o.height)},${real(o.width)},.NOTDEFINED.,.NOTDEFINED.,$`);
      entity('IFCRELFILLSELEMENT', `${root('Concept fill','$',o.kind==='door'?8:9,o.id)},${opening},${fill}`);
      contained.push(fill);
    }
  }
  entity('IFCRELCONTAINEDINSPATIALSTRUCTURE', `${root('Ground floor elements','$',0,8)},(${contained.join(',')}),${storey}`);
  entity('IFCRELASSOCIATESMATERIAL', `${root('Wall material','$',0,9)},(${wallRefs.join(',')}),${material}`);
  if(spaces.length){
    const refs=[];
    for(const r of spaces){
      const sp=entity('IFCSPACE', `${root(r.code,str('Explicit reviewed concept space prism; not certified enclosure'),10,r.id)},$,${placement(storeyPlace,r.x+r.width/2,-(r.y+r.length/2),0)},${boxRep(r.width,r.length,r.height)},${str(r.name)},.ELEMENT.,.SPACE.,$`);
      refs.push(sp);
      const length=(name,value)=>entity('IFCQUANTITYLENGTH',`${str(name)},$,$,${real(value)},$`);
      const q=[length('Height',r.height)];
      if(r.netFloorArea!==null)q.push(entity('IFCQUANTITYAREA',`'NetFloorArea',$,$,${real(r.netFloorArea)},$`));
      const qset=entity('IFCELEMENTQUANTITY',`${root('Qto_SpaceBaseQuantities','$',12,r.id)},${str(SPACE_METHOD)},(${q.join(',')})`);
      entity('IFCRELDEFINESBYPROPERTIES',`${root('Space occurrence quantities','$',13,r.id)},(${sp}),${qset}`);
    }
    entity('IFCRELAGGREGATES',`${root('Authored ground floor spaces','$',11,0)},${storey},(${refs.join(',')})`);
  }
  return ["ISO-10303-21;", "HEADER;", "FILE_DESCRIPTION(('ArchiStudio concept exchange; not a certified MVD'),'2;1');", `FILE_NAME('archistudio.ifc',${str(date.toISOString().slice(0,19))},(''),(''),'ArchiStudio','ArchiStudio','');`, "FILE_SCHEMA(('IFC4'));", "ENDSEC;", "DATA;", ...rows, "ENDSEC;", "END-ISO-10303-21;", ""].join('\n');
}

// Bounded read-only STEP inventory. Strip quoted content and comments before matching;
// a string containing e.g. '#3=IFCWALL(...)' cannot forge a record. Not schema validation.
export function inspectIFC(text) {
  if (typeof text !== 'string' || text.length > IFC_MAX_BYTES || new TextEncoder().encode(text).length > IFC_MAX_BYTES) fail('IFC inspection is limited to 16 MiB of STEP text.');
  const clean = text.replace(/^\uFEFF/,'').replace(/'(?:[^']|'')*'|\/\*[\s\S]*?\*\//g, m => m.startsWith("'") ? m : ' '.repeat(m.length));
  const header = clean.match(/^\s*ISO-10303-21;\s*HEADER;([\s\S]*?)\bENDSEC;\s*DATA;/i);
  if (!header || !/ENDSEC;\s*END-ISO-10303-21;\s*$/i.test(clean)) fail('Not a complete IFC STEP exchange file. IFCZIP/IFCXML/native .RVT/.PLN are not supported.');
  const schema = header[1].match(/\bFILE_SCHEMA\s*\(\s*\(\s*'([A-Z0-9_]+)'\s*\)\s*\)\s*;/i)?.[1]?.toUpperCase();
  if (!schema || !/^IFC(?:2X3|4(?:X[1-9](?:_[A-Z0-9]+)?)?)$/.test(schema)) fail('Unsupported or missing IFC STEP schema declaration.');
  const data = clean.slice(header[0].length).replace(/ENDSEC;\s*END-ISO-10303-21;\s*$/i,'');
  // Mask strings (including doubled quotes) before scanning delimiters and references.
  const masked = data.replace(/'(?:[^']|'')*'/g, m => ' '.repeat(m.length));
  if (masked.includes("'") || masked.includes('/*')) fail('Unterminated STEP string or comment.');
  const counts = {}, seen = new Set(), refs = new Set();
  for (const record of masked.split(';')) {
    if (!record.trim()) continue;
    const m = record.match(/^\s*#([1-9]\d*)\s*=\s*(IFC[A-Z0-9_]+)\s*\(([\s\S]*)\)\s*$/i);
    if (!m) fail('Unsupported or malformed IFC STEP entity record.');
    if (seen.has(m[1])) fail('Duplicate STEP entity ID.');
    seen.add(m[1]);
    if (seen.size > IFC_MAX_RECORDS) fail('IFC exceeds the 250,000-record inspection limit.');
    const type = m[2].toUpperCase(); counts[type] = (counts[type] || 0) + 1;
    for (const ref of m[3].matchAll(/#([1-9]\d*)/g)) refs.add(ref[1]);
  }
  if (!seen.size || !counts.IFCPROJECT) fail('No IFC project entities found.');
  const dangling = [...refs].filter(id => !seen.has(id)).length;
  return { schema, records:seen.size, danglingReferences:dangling, counts:Object.fromEntries(Object.entries(counts).sort(([a],[b])=>a.localeCompare(b))), scope:'Read-only entity inventory; not geometry import, full schema validation or certification.' };
}
