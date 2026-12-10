// importers.js — native PDF page underlays and ASCII DXF linework.
// PDF.js is bundled locally; imported files never leave the browser.

let pdfjsPromise = null;
async function pdfjs() {
  if (!pdfjsPromise) pdfjsPromise = new Promise((resolve, reject) => {
    const finish = () => {
      const lib = window.pdfjsLib;
      if (!lib) { reject(new Error('The bundled PDF renderer did not initialize')); return; }
      lib.GlobalWorkerOptions.workerSrc = new URL('../lib/pdf/pdf.worker.min.js', import.meta.url).href;
      resolve(lib);
    };
    if (window.pdfjsLib) { finish(); return; }
    const script = document.createElement('script');
    script.src = new URL('../lib/pdf/pdf.min.js', import.meta.url).href;
    script.onload = finish;
    script.onerror = () => reject(new Error('Could not load the bundled PDF renderer'));
    document.head.appendChild(script);
  });
  return pdfjsPromise;
}

export async function inspectPDF(file) {
  const lib = await pdfjs();
  const data = new Uint8Array(await file.arrayBuffer());
  const pdf = await lib.getDocument({ data }).promise;
  return { pdf, numPages: pdf.numPages };
}

export async function renderPDFPage(pdf, pageNumber, requestedScale = 2) {
  if (!pdf || pageNumber < 1 || pageNumber > pdf.numPages) throw new Error('Choose a valid PDF page');
  const page = await pdf.getPage(pageNumber);
  const base = page.getViewport({ scale: 1 });
  // Bound memory use on very large drawing sheets while retaining aspect ratio.
  const scale = Math.min(requestedScale, 4096 / Math.max(base.width, base.height));
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport }).promise;
  const result = {
    dataURL: canvas.toDataURL('image/png'),
    w: canvas.width,
    h: canvas.height,
    page: pageNumber,
    numPages: pdf.numPages,
    scale,
  };
  page.cleanup();
  return result;
}

const UNIT_DEFS = {
  m:   { factor: 1,       label: 'metres' },
  mm:  { factor: 0.001,   label: 'millimetres' },
  cm:  { factor: 0.01,    label: 'centimetres' },
  in:  { factor: 0.0254,  label: 'inches' },
  ft:  { factor: 0.3048,  label: 'feet' },
  km:  { factor: 1000,    label: 'kilometres' },
};
const INSUNITS = { 0: 'unitless', 1: 'in', 2: 'ft', 4: 'mm', 5: 'cm', 6: 'm', 7: 'km' };

function number(value) {
  const n = Number.parseFloat(value);
  return Number.isFinite(n) ? n : null;
}
function flag(groups, code) {
  const found = groups.find(([c]) => c === code);
  return found ? Number.parseInt(found[1], 10) || 0 : 0;
}
function value(groups, code) {
  const found = groups.find(([c]) => c === code);
  return found ? number(found[1]) : null;
}
function layerOf(entity) {
  const found = entity.groups.find(([c]) => c === 8);
  return found && found[1] ? found[1].trim() : '0';
}
function vertices(groups) {
  const pts = [];
  let current = null;
  for (const [code, raw] of groups) {
    if (code === 10) {
      current = { x: number(raw), y: null, bulge: 0 };
      pts.push(current);
    } else if (current && code === 20) current.y = number(raw);
    else if (current && code === 42) current.bulge = number(raw) || 0;
  }
  return pts.filter(p => p.x !== null && p.y !== null);
}

/** Parse ASCII DXF into metre-based, origin-centred straight wall segments. */
export function parseDXF(text, options = {}) {
  if (/^AutoCAD Binary DXF/i.test(text.trimStart())) {
    throw new Error('Binary DXF is not supported. In AutoCAD, use Save As → ASCII DXF.');
  }
  const lines = text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/);
  const pairs = [];
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const code = Number.parseInt(lines[i].trim(), 10);
    if (Number.isInteger(code)) pairs.push([code, lines[i + 1].trim()]);
  }
  if (!pairs.length) throw new Error('No DXF group codes found. Choose a valid ASCII DXF file.');

  let detectedInsunits = 0;
  for (let i = 0; i < pairs.length - 1; i++) {
    if (pairs[i][0] === 9 && pairs[i][1].toUpperCase() === '$INSUNITS') {
      for (let j = i + 1; j < Math.min(i + 12, pairs.length); j++) {
        if (pairs[j][0] === 9) break;
        if (pairs[j][0] === 70) { detectedInsunits = Number.parseInt(pairs[j][1], 10) || 0; break; }
      }
      break;
    }
  }

  let start = -1, end = pairs.length;
  for (let i = 0; i < pairs.length - 1; i++) {
    if (start < 0 && pairs[i][0] === 0 && pairs[i][1].toUpperCase() === 'SECTION' &&
        pairs[i + 1][0] === 2 && pairs[i + 1][1].toUpperCase() === 'ENTITIES') start = i + 2;
    else if (start >= 0 && pairs[i][0] === 0 && pairs[i][1].toUpperCase() === 'ENDSEC') { end = i; break; }
  }
  if (start < 0) throw new Error('This DXF has no ENTITIES section.');

  const entities = [];
  let current = null;
  for (let i = start; i < end; i++) {
    const [code, raw] = pairs[i];
    if (code === 0) {
      current = { type: raw.toUpperCase(), groups: [] };
      entities.push(current);
    } else if (current) current.groups.push([code, raw]);
  }

  const segments = [];
  const entityCounts = {};
  const unsupported = {};
  let curvedFlattened = 0, zeroLength = 0;
  const count = (object, key) => { object[key] = (object[key] || 0) + 1; };
  const add = (a, b, layer) => {
    if (![a?.x, a?.y, b?.x, b?.y].every(Number.isFinite)) return;
    if (Math.hypot(b.x - a.x, b.y - a.y) < 1e-10) { zeroLength++; return; }
    segments.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, layer });
  };
  const addPolyline = (pts, closed, layer) => {
    for (let i = 0; i + 1 < pts.length; i++) add(pts[i], pts[i + 1], layer);
    if (closed && pts.length > 2) add(pts[pts.length - 1], pts[0], layer);
  };

  for (let i = 0; i < entities.length; i++) {
    const e = entities[i];
    if (e.type === 'VERTEX' || e.type === 'SEQEND') continue;
    count(entityCounts, e.type);
    const layer = layerOf(e);
    if (e.type === 'LINE') {
      add({ x: value(e.groups, 10), y: value(e.groups, 20) },
          { x: value(e.groups, 11), y: value(e.groups, 21) }, layer);
    } else if (e.type === 'LWPOLYLINE') {
      const pts = vertices(e.groups);
      addPolyline(pts, !!(flag(e.groups, 70) & 1), layer);
      if (pts.some(p => p.bulge)) curvedFlattened++;
    } else if (e.type === 'POLYLINE') {
      const pts = [];
      let j = i + 1;
      for (; j < entities.length && entities[j].type !== 'SEQEND'; j++) {
        if (entities[j].type === 'VERTEX') pts.push(...vertices(entities[j].groups));
      }
      i = Math.min(j, entities.length - 1);
      addPolyline(pts, !!(flag(e.groups, 70) & 1), layer);
      if (pts.some(p => p.bulge)) curvedFlattened++;
    } else if (e.type === 'CIRCLE' || e.type === 'ARC') {
      const cx = value(e.groups, 10), cy = value(e.groups, 20), radius = value(e.groups, 40);
      if (cx === null || cy === null || !(radius > 0)) continue;
      let startAngle = 0, sweep = Math.PI * 2;
      if (e.type === 'ARC') {
        const a0 = value(e.groups, 50), a1 = value(e.groups, 51);
        if (a0 === null || a1 === null) continue;
        startAngle = a0 * Math.PI / 180;
        let degrees = (a1 - a0) % 360;
        if (degrees <= 0) degrees += 360;
        sweep = degrees * Math.PI / 180;
      }
      const steps = Math.max(e.type === 'CIRCLE' ? 32 : 4, Math.ceil(sweep * 180 / Math.PI / 5));
      const pts = [];
      for (let s = 0; s <= steps; s++) {
        const a = startAngle + sweep * s / steps;
        pts.push({ x: cx + radius * Math.cos(a), y: cy + radius * Math.sin(a) });
      }
      addPolyline(pts, false, layer);
    } else if (e.type !== 'TEXT' && e.type !== 'MTEXT' && e.type !== 'DIMENSION') {
      count(unsupported, e.type);
    }
  }

  const override = options.unitOverride || 'auto';
  const detected = INSUNITS[detectedInsunits] || 'unitless';
  const unitAssumed = override === 'auto' && detected === 'unitless';
  const unit = override === 'auto' ? (unitAssumed ? 'm' : detected) : override;
  const def = UNIT_DEFS[unit];
  if (!def) throw new Error(`Unsupported DXF units (${detected}). Choose a manual unit override.`);

  const requestedLayers = (options.layerFilter || []).map(s => s.trim().toLowerCase()).filter(Boolean);
  const layers = [...new Set(segments.map(s => s.layer))].sort();
  const filtered = requestedLayers.length
    ? segments.filter(s => requestedLayers.includes(s.layer.toLowerCase()))
    : segments;
  const capped = filtered.slice(0, 12000);
  if (!capped.length) throw new Error(requestedLayers.length
    ? 'No supported geometry was found on the selected layer(s).'
    : 'No supported LINE, POLYLINE, LWPOLYLINE, CIRCLE or ARC geometry was found.');

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of capped) {
    minX = Math.min(minX, s.x1, s.x2); maxX = Math.max(maxX, s.x1, s.x2);
    minY = Math.min(minY, s.y1, s.y2); maxY = Math.max(maxY, s.y1, s.y2);
  }
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const round = n => Math.round(n * 1e7) / 1e7;
  const walls = capped.map(s => ({
    x1: round((s.x1 - cx) * def.factor), y1: round((s.y1 - cy) * def.factor),
    x2: round((s.x2 - cx) * def.factor), y2: round((s.y2 - cy) * def.factor),
    layer: s.layer, source: 'DXF',
  }));
  const warnings = [];
  if (unitAssumed) warnings.push('DXF units were unspecified; metres were assumed. Reimport with a unit override if needed.');
  if (curvedFlattened) warnings.push(`${curvedFlattened} polyline(s) with bulges were flattened to straight chords.`);
  if (Object.keys(unsupported).length) warnings.push('Unsupported entities skipped: ' +
    Object.entries(unsupported).map(([type, n]) => `${type} ×${n}`).join(', ') + '. Explode blocks and save as ASCII DXF for more complete linework.');
  if (filtered.length > capped.length) warnings.push(`Import limited to ${capped.length} of ${filtered.length} segments for browser performance.`);
  if (zeroLength) warnings.push(`${zeroLength} zero-length segment(s) skipped.`);

  return {
    walls,
    stats: {
      entityCounts, unsupported, layers,
      detectedInsunits, detectedUnit: detected, unit, unitLabel: def.label,
      unitAssumed, totalSegments: segments.length, filteredSegments: filtered.length,
      importedSegments: walls.length,
      widthM: round((maxX - minX) * def.factor), heightM: round((maxY - minY) * def.factor),
      curvedFlattened,
    },
    warnings,
  };
}
