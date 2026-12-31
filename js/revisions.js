// revisions.js — local raster/PDF revision comparison, review sheets and coordination exports.
// Pixel comparison is deliberately explicit: it is not semantic Archicad/Revit object comparison.
import { inspectPDF, renderPDFPage } from './importers.js';

export const REVIEW_COLORS = {
  added: '#df3434',
  removed: '#176fc1',
  modified: '#a037b5',
  common: '#727980',
  selected: '#ffad18',
};
export const REVIEW_LAYER = {
  added: 'REVIEW_ADDED',
  removed: 'REVIEW_REMOVED',
  modified: 'REVIEW_MODIFIED',
};

const MAX_ANALYSIS_WIDTH = 1600;
const MAX_CHANGES = 120;
const PDF_DETAIL_LIMIT = 60;
const nextFrame = () => new Promise(resolve => setTimeout(resolve, 0));

function imageFromURL(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('The drawing image could not be decoded'));
    img.src = url;
  });
}

function sourceFromCanvas(canvas, name, extra = {}) {
  return { canvas, name, page: null, numPages: null, ...extra };
}

/** Load one image or one PDF page locally. The returned source owns no open PDF handle. */
export async function loadRevisionSource(file, pageNumber = 1) {
  if (!file) throw new Error('Choose both the old and new revision files');
  const isPDF = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  if (isPDF) {
    const { pdf, numPages } = await inspectPDF(file);
    try {
      const page = Math.max(1, Math.min(numPages, Number.parseInt(pageNumber, 10) || 1));
      const rendered = await renderPDFPage(pdf, page, 2);
      const img = await imageFromURL(rendered.dataURL);
      const canvas = document.createElement('canvas');
      canvas.width = rendered.w; canvas.height = rendered.h;
      const ctx = canvas.getContext('2d', { alpha: false });
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      return sourceFromCanvas(canvas, file.name, { page, numPages });
    } finally {
      pdf.destroy().catch(() => {});
    }
  }
  if (!/^image\//.test(file.type) && !/\.(png|jpe?g|webp|bmp|gif)$/i.test(file.name)) {
    throw new Error('Revision Compare accepts PDF, JPG, PNG, WEBP, BMP or GIF drawing files');
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await imageFromURL(url);
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
    return sourceFromCanvas(canvas, file.name);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function normalizeOptions(options, width) {
  const threshold = Math.max(80, Math.min(250, Number(options.threshold) || 215));
  const scale = Math.max(0.25, Math.min(4, Number(options.scale) || 1));
  const drawingWidthM = Number(options.drawingWidthM);
  return {
    offsetX: Math.max(-500, Math.min(500, Number(options.offsetX) || 0)),
    offsetY: Math.max(-500, Math.min(500, Number(options.offsetY) || 0)),
    scale,
    threshold,
    minPixels: Math.max(1, Math.min(100000, Number(options.minPixels) || 60)),
    drawingWidthM: drawingWidthM > 0 ? drawingWidthM : null,
    cell: Math.max(4, Math.round(width / 260)),
  };
}

/**
 * Compare two drawing rasters. New-revision scale/offset are in analysis-canvas pixels.
 * The old drawing is blue, new is red and coincident ink is grey.
 */
export async function compareRevisions(oldSource, newSource, options = {}) {
  if (!oldSource?.canvas || !newSource?.canvas) throw new Error('Both revisions must be loaded before comparison');
  const baseScale = Math.min(1, MAX_ANALYSIS_WIDTH / oldSource.canvas.width);
  const oldW = Math.max(1, Math.round(oldSource.canvas.width * baseScale));
  const oldH = Math.max(1, Math.round(oldSource.canvas.height * baseScale));
  const opt = normalizeOptions(options, oldW);
  const newScale = baseScale * opt.scale;
  const newW = Math.max(1, Math.round(newSource.canvas.width * newScale));
  const newH = Math.max(1, Math.round(newSource.canvas.height * newScale));
  const margin = 24;
  const oldX = margin + Math.max(0, -opt.offsetX);
  const oldY = margin + Math.max(0, -opt.offsetY);
  const newX = margin + Math.max(0, opt.offsetX);
  const newY = margin + Math.max(0, opt.offsetY);
  const width = Math.ceil(Math.max(oldX + oldW, newX + newW) + margin);
  const height = Math.ceil(Math.max(oldY + oldH, newY + newH) + margin);

  const oldCanvas = document.createElement('canvas');
  const newCanvas = document.createElement('canvas');
  oldCanvas.width = newCanvas.width = width;
  oldCanvas.height = newCanvas.height = height;
  const oldCtx = oldCanvas.getContext('2d', { alpha: false, willReadFrequently: true });
  const newCtx = newCanvas.getContext('2d', { alpha: false, willReadFrequently: true });
  oldCtx.fillStyle = newCtx.fillStyle = '#fff';
  oldCtx.fillRect(0, 0, width, height); newCtx.fillRect(0, 0, width, height);
  oldCtx.imageSmoothingEnabled = newCtx.imageSmoothingEnabled = true;
  oldCtx.imageSmoothingQuality = newCtx.imageSmoothingQuality = 'high';
  oldCtx.drawImage(oldSource.canvas, oldX, oldY, oldW, oldH);
  newCtx.drawImage(newSource.canvas, newX, newY, newW, newH);
  await nextFrame();

  const oldData = oldCtx.getImageData(0, 0, width, height).data;
  const newData = newCtx.getImageData(0, 0, width, height).data;
  const count = width * height;
  const oldInk = new Uint8Array(count);
  const newInk = new Uint8Array(count);
  const overlayCanvas = document.createElement('canvas');
  const changesCanvas = document.createElement('canvas');
  overlayCanvas.width = changesCanvas.width = width;
  overlayCanvas.height = changesCanvas.height = height;
  const overlayCtx = overlayCanvas.getContext('2d', { alpha: false });
  const changesCtx = changesCanvas.getContext('2d', { alpha: false });
  const overlay = overlayCtx.createImageData(width, height);
  const changed = changesCtx.createImageData(width, height);
  let oldOnlyTotal = 0, newOnlyTotal = 0, commonTotal = 0;

  for (let i = 0, p = 0; i < count; i++, p += 4) {
    const oldLum = oldData[p] * 0.2126 + oldData[p + 1] * 0.7152 + oldData[p + 2] * 0.0722;
    const newLum = newData[p] * 0.2126 + newData[p + 1] * 0.7152 + newData[p + 2] * 0.0722;
    const o = oldLum < opt.threshold ? 1 : 0;
    const n = newLum < opt.threshold ? 1 : 0;
    oldInk[i] = o; newInk[i] = n;
    let color;
    if (o && n) { color = [114, 121, 128]; commonTotal++; }
    else if (o) { color = [23, 111, 193]; oldOnlyTotal++; }
    else if (n) { color = [223, 52, 52]; newOnlyTotal++; }
    else color = [255, 255, 255];
    overlay.data[p] = color[0]; overlay.data[p + 1] = color[1]; overlay.data[p + 2] = color[2]; overlay.data[p + 3] = 255;
    // The changes-only underlay keeps very faint common geometry for orientation.
    const faint = o && n ? 235 : 255;
    const c = o !== n ? color : [faint, faint, faint];
    changed.data[p] = c[0]; changed.data[p + 1] = c[1]; changed.data[p + 2] = c[2]; changed.data[p + 3] = 255;
  }
  overlayCtx.putImageData(overlay, 0, 0);
  changesCtx.putImageData(changed, 0, 0);
  await nextFrame();

  const cell = opt.cell;
  const gw = Math.ceil(width / cell), gh = Math.ceil(height / cell);
  const active = new Uint8Array(gw * gh);
  const visited = new Uint8Array(gw * gh);
  const oldCell = new Uint16Array(gw * gh);
  const newCell = new Uint16Array(gw * gh);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (oldInk[i] === newInk[i]) continue;
      const gi = Math.floor(y / cell) * gw + Math.floor(x / cell);
      active[gi] = 1;
      if (oldInk[i]) oldCell[gi]++; else newCell[gi]++;
    }
  }
  // One-cell dilation joins anti-aliased segments and nearby letters without merging rooms wholesale.
  const dilated = new Uint8Array(active);
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      if (!active[gy * gw + gx]) continue;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const x = gx + dx, y = gy + dy;
        if (x >= 0 && x < gw && y >= 0 && y < gh) dilated[y * gw + x] = 1;
      }
    }
  }

  let changes = [];
  const queue = new Int32Array(gw * gh);
  for (let start = 0; start < dilated.length; start++) {
    if (!dilated[start] || visited[start]) continue;
    let head = 0, tail = 0;
    queue[tail++] = start; visited[start] = 1;
    let minX = width, minY = height, maxX = 0, maxY = 0;
    let oldPixels = 0, newPixels = 0;
    while (head < tail) {
      const gi = queue[head++];
      const gx = gi % gw, gy = Math.floor(gi / gw);
      oldPixels += oldCell[gi]; newPixels += newCell[gi];
      minX = Math.min(minX, gx * cell); minY = Math.min(minY, gy * cell);
      maxX = Math.max(maxX, Math.min(width, (gx + 1) * cell));
      maxY = Math.max(maxY, Math.min(height, (gy + 1) * cell));
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const x = gx + dx, y = gy + dy;
        if (x < 0 || x >= gw || y < 0 || y >= gh) continue;
        const ni = y * gw + x;
        if (dilated[ni] && !visited[ni]) { visited[ni] = 1; queue[tail++] = ni; }
      }
    }
    const pixels = oldPixels + newPixels;
    if (pixels < opt.minPixels) continue;
    const type = newPixels > oldPixels * 1.6 ? 'added' : oldPixels > newPixels * 1.6 ? 'removed' : 'modified';
    const pad = Math.max(4, cell);
    const x = Math.max(0, minX - pad), y = Math.max(0, minY - pad);
    changes.push({
      id: '', type, x, y,
      w: Math.min(width, maxX + pad) - x,
      h: Math.min(height, maxY + pad) - y,
      pixels, oldPixels, newPixels, status: 'Open', comment: '',
    });
  }
  const truncated = changes.length > MAX_CHANGES;
  if (truncated) changes.sort((a, b) => b.pixels - a.pixels);
  changes = changes.slice(0, MAX_CHANGES);
  changes.sort((a, b) => (a.y + a.h / 2) - (b.y + b.h / 2) || a.x - b.x);
  changes.forEach((change, i) => { change.id = 'C' + String(i + 1).padStart(2, '0'); });

  const metersPerPixel = opt.drawingWidthM ? opt.drawingWidthM / width : null;
  return {
    width, height, oldCanvas, newCanvas, overlayCanvas, changesCanvas, changes,
    oldName: oldSource.name, newName: newSource.name,
    oldPage: oldSource.page, newPage: newSource.page,
    options: { ...opt }, metersPerPixel,
    stats: { oldOnlyTotal, newOnlyTotal, commonTotal, truncated },
  };
}

export function drawChangeMarkers(ctx, result, selectedId = null, onlyId = null) {
  ctx.save();
  ctx.textBaseline = 'middle';
  for (const change of result.changes) {
    if (onlyId && change.id !== onlyId) continue;
    const selected = change.id === selectedId;
    const color = selected ? REVIEW_COLORS.selected : REVIEW_COLORS[change.type];
    ctx.strokeStyle = color;
    ctx.lineWidth = selected ? 4 : 2;
    if (change.type === 'modified' && !selected) ctx.setLineDash([8, 4]); else ctx.setLineDash([]);
    ctx.strokeRect(change.x + 1, change.y + 1, Math.max(2, change.w - 2), Math.max(2, change.h - 2));
    ctx.setLineDash([]);
    const label = change.id;
    ctx.font = 'bold 14px Segoe UI, Arial, sans-serif';
    const tw = Math.ceil(ctx.measureText(label).width) + 12;
    const lx = Math.max(0, Math.min(result.width - tw, change.x));
    const ly = change.y >= 25 ? change.y - 23 : change.y + 3;
    ctx.fillStyle = color;
    ctx.fillRect(lx, ly, tw, 21);
    ctx.fillStyle = '#fff';
    ctx.fillText(label, lx + 6, ly + 11);
  }
  ctx.restore();
}

export function makeRevisionPreview(result, selectedId = null, mode = 'overlay') {
  const canvas = document.createElement('canvas');
  canvas.width = result.width; canvas.height = result.height;
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.drawImage(mode === 'changes' ? result.changesCanvas : result.overlayCanvas, 0, 0);
  drawChangeMarkers(ctx, result, selectedId);
  return canvas;
}

function fitFont(ctx, text, maxWidth, initial = 16) {
  let size = initial;
  do {
    ctx.font = `600 ${size}px Segoe UI, Arial, sans-serif`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size--;
  } while (size > 9);
  return size;
}

function pageLabel(sourceName, page) {
  return sourceName + (page ? ` · PDF page ${page}` : '');
}

function drawLegend(ctx, x, y) {
  const items = [['Old / removed', REVIEW_COLORS.removed], ['New / added', REVIEW_COLORS.added], ['Modified', REVIEW_COLORS.modified], ['Unchanged', REVIEW_COLORS.common]];
  ctx.font = '12px Segoe UI, Arial, sans-serif';
  for (const [label, color] of items) {
    ctx.fillStyle = color; ctx.fillRect(x, y - 10, 18, 10);
    ctx.fillStyle = '#343a40'; ctx.fillText(label, x + 24, y);
    x += 24 + ctx.measureText(label).width + 24;
  }
}

function changeDimensions(result, change) {
  if (!result.metersPerPixel) return `${Math.round(change.w)} × ${Math.round(change.h)} px`;
  return `${(change.w * result.metersPerPixel).toFixed(2)} × ${(change.h * result.metersPerPixel).toFixed(2)} m`;
}

/** Compose a printable PNG sheet. The changes sheet includes a concise register. */
export function makeRevisionSheet(result, title, mode = 'overlay') {
  const margin = 36;
  const width = Math.max(1000, result.width + margin * 2);
  const header = 112;
  const registerRows = mode === 'changes' ? Math.min(result.changes.length, 14) : 0;
  const registerHeight = mode === 'changes' ? 64 + registerRows * 27 + (result.changes.length > 14 ? 26 : 0) : 38;
  const height = header + result.height + registerHeight + margin;
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#20262d'; ctx.fillRect(0, 0, width, 64);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 25px Segoe UI, Arial, sans-serif';
  ctx.fillText(title || 'Drawing Revision Review', margin, 39);
  ctx.font = '12px Segoe UI, Arial, sans-serif'; ctx.fillStyle = '#d8dee5';
  ctx.textAlign = 'right'; ctx.fillText(mode === 'changes' ? 'CHANGES DRAWING' : 'OLD / NEW OVERLAY', width - margin, 37); ctx.textAlign = 'left';
  ctx.fillStyle = '#343a40'; ctx.font = '12px Segoe UI, Arial, sans-serif';
  const oldLabel = 'OLD (blue): ' + pageLabel(result.oldName, result.oldPage);
  const newLabel = 'NEW (red): ' + pageLabel(result.newName, result.newPage);
  fitFont(ctx, oldLabel + '     ' + newLabel, width - margin * 2, 12);
  ctx.fillText(oldLabel + '     ' + newLabel, margin, 84);
  drawLegend(ctx, margin, 105);
  ctx.textAlign = 'right'; ctx.fillStyle = '#343a40';
  ctx.fillText(`${result.changes.length} numbered change region${result.changes.length === 1 ? '' : 's'}`, width - margin, 105); ctx.textAlign = 'left';
  ctx.drawImage(mode === 'changes' ? result.changesCanvas : result.overlayCanvas, margin, header);
  ctx.save(); ctx.translate(margin, header); drawChangeMarkers(ctx, result); ctx.restore();
  ctx.strokeStyle = '#b9c0c7'; ctx.lineWidth = 1; ctx.strokeRect(margin, header, result.width, result.height);
  let y = header + result.height + 24;
  if (mode === 'changes') {
    ctx.fillStyle = '#20262d'; ctx.font = 'bold 16px Segoe UI, Arial, sans-serif';
    ctx.fillText('CHANGE REGISTER', margin, y); y += 15;
    ctx.fillStyle = '#e8edf2'; ctx.fillRect(margin, y, width - margin * 2, 25);
    ctx.fillStyle = '#303840'; ctx.font = 'bold 11px Segoe UI, Arial, sans-serif';
    const columns = [margin + 8, margin + 65, margin + 160, margin + 350, width - margin - 90];
    ['ID', 'TYPE', 'REGION SIZE', 'STATUS', 'CHANGED PX'].forEach((label, i) => ctx.fillText(label, columns[i], y + 17));
    y += 25;
    ctx.font = '11px Segoe UI, Arial, sans-serif';
    for (const change of result.changes.slice(0, 14)) {
      ctx.strokeStyle = '#e1e5e9'; ctx.beginPath(); ctx.moveTo(margin, y + 26); ctx.lineTo(width - margin, y + 26); ctx.stroke();
      ctx.fillStyle = REVIEW_COLORS[change.type]; ctx.fillText(change.id, columns[0], y + 17);
      ctx.fillStyle = '#303840'; ctx.fillText(change.type.toUpperCase(), columns[1], y + 17);
      ctx.fillText(changeDimensions(result, change), columns[2], y + 17);
      ctx.fillText(change.status || 'Open', columns[3], y + 17);
      ctx.textAlign = 'right'; ctx.fillText(String(change.pixels), width - margin - 8, y + 17); ctx.textAlign = 'left';
      y += 27;
    }
    if (result.changes.length > 14) {
      ctx.fillStyle = '#5d6670'; ctx.fillText(`+ ${result.changes.length - 14} further regions in the CSV register and PDF detail pages.`, margin, y + 18); y += 26;
    }
    y += 16;
  }
  ctx.fillStyle = '#5d6670'; ctx.font = '10px Segoe UI, Arial, sans-serif';
  const scale = result.metersPerPixel ? `Confirmed sheet width ${result.options.drawingWidthM} m · CAD units metres` : 'Scale not confirmed · pixel coordinates · CAD export is unitless';
  ctx.fillText(`${scale}. Pixel-based comparison; verify alignment and every region against the source drawings before construction.`, margin, height - 17);
  return canvas;
}

function detailCanvas(result, change) {
  const pad = Math.max(40, Math.min(140, Math.max(change.w, change.h) * 0.45));
  const sx = Math.max(0, Math.floor(change.x - pad));
  const sy = Math.max(0, Math.floor(change.y - pad));
  const ex = Math.min(result.width, Math.ceil(change.x + change.w + pad));
  const ey = Math.min(result.height, Math.ceil(change.y + change.h + pad));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, ex - sx); canvas.height = Math.max(1, ey - sy);
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.drawImage(result.overlayCanvas, sx, sy, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
  ctx.save(); ctx.translate(-sx, -sy); drawChangeMarkers(ctx, result, change.id); ctx.restore();
  return canvas;
}

function csvCell(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}

export function buildRevisionCSV(result) {
  const header = ['ID', 'Change type', 'Status', 'X px', 'Y px', 'Width px', 'Height px', 'Width m', 'Height m', 'Changed pixels', 'Old-only pixels', 'New-only pixels', 'Comment'];
  const rows = result.changes.map(c => [
    c.id, c.type, c.status || 'Open', Math.round(c.x), Math.round(c.y), Math.round(c.w), Math.round(c.h),
    result.metersPerPixel ? (c.w * result.metersPerPixel).toFixed(4) : '',
    result.metersPerPixel ? (c.h * result.metersPerPixel).toFixed(4) : '',
    c.pixels, c.oldPixels, c.newPixels, c.comment || '',
  ]);
  return '﻿' + [header, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/** Numbered change rectangles and labels only. Import/link this DXF over the aligned CAD plan. */
export function buildRevisionDXF(result) {
  const out = [];
  const push = (...pairs) => { for (let i = 0; i < pairs.length; i += 2) out.push(String(pairs[i]), String(pairs[i + 1])); };
  const scale = result.metersPerPixel || 1;
  const unitCode = result.metersPerPixel ? 6 : 0;
  const layers = [['REVIEW_ADDED', 1], ['REVIEW_REMOVED', 5], ['REVIEW_MODIFIED', 6], ['REVIEW_LABELS', 7]];
  push(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1015', 9, '$INSUNITS', 70, unitCode, 9, '$MEASUREMENT', 70, result.metersPerPixel ? 1 : 0, 0, 'ENDSEC');
  push(0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LAYER', 70, layers.length);
  for (const [name, color] of layers) push(0, 'LAYER', 2, name, 70, 0, 62, color, 6, 'CONTINUOUS');
  push(0, 'ENDTAB', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
  const line = (x1, y1, x2, y2, layer) => push(0, 'LINE', 8, layer, 10, x1.toFixed(5), 20, y1.toFixed(5), 30, 0, 11, x2.toFixed(5), 21, y2.toFixed(5), 31, 0);
  const textHeight = result.metersPerPixel ? Math.max(0.12, 15 * scale) : 15;
  for (const c of result.changes) {
    const layer = REVIEW_LAYER[c.type];
    const x1 = c.x * scale, x2 = (c.x + c.w) * scale;
    const y1 = (result.height - c.y) * scale, y2 = (result.height - c.y - c.h) * scale;
    line(x1, y1, x2, y1, layer); line(x2, y1, x2, y2, layer);
    line(x2, y2, x1, y2, layer); line(x1, y2, x1, y1, layer);
    const label = `${c.id} ${c.type.toUpperCase()}`.replace(/[\r\n]/g, ' ');
    push(0, 'TEXT', 8, 'REVIEW_LABELS', 10, x1.toFixed(5), 20, (y1 + textHeight * 0.45).toFixed(5), 30, 0, 40, textHeight.toFixed(5), 1, label);
  }
  push(0, 'ENDSEC', 0, 'EOF');
  return out.join('\r\n') + '\r\n';
}

let jsPDFPromise = null;
export function loadJsPDF() {
  if (!jsPDFPromise) jsPDFPromise = new Promise((resolve, reject) => {
    const finish = () => window.jspdf?.jsPDF ? resolve(window.jspdf.jsPDF) : reject(new Error('The bundled PDF report library did not initialize'));
    if (window.jspdf?.jsPDF) { finish(); return; }
    const script = document.createElement('script');
    script.src = new URL('../lib/jspdf/jspdf.umd.min.js', import.meta.url).href;
    script.onload = finish;
    script.onerror = () => reject(new Error('Could not load the bundled PDF report library'));
    document.head.appendChild(script);
  });
  return jsPDFPromise;
}

/** Multi-page A3 landscape report: full overlay plus four legible change details per page. */
export async function buildRevisionPDF(result, title = 'Drawing Revision Review') {
  const JsPDF = await loadJsPDF();
  const doc = new JsPDF({ orientation: 'landscape', unit: 'mm', format: 'a3', compress: true });
  const pw = doc.internal.pageSize.getWidth(), ph = doc.internal.pageSize.getHeight();
  const margin = 12;
  const heading = (main, sub) => {
    doc.setFillColor(32, 38, 45); doc.rect(0, 0, pw, 22, 'F');
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.text(main, margin, 10);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.text(sub, margin, 17);
  };
  const addFitted = (canvas, x, y, maxW, maxH) => {
    const ratio = Math.min(maxW / canvas.width, maxH / canvas.height);
    const w = canvas.width * ratio, h = canvas.height * ratio;
    doc.addImage(canvas.toDataURL('image/png'), 'PNG', x + (maxW - w) / 2, y + (maxH - h) / 2, w, h, undefined, 'FAST');
    return { x: x + (maxW - w) / 2, y: y + (maxH - h) / 2, w, h };
  };
  heading(title, 'FULL OLD / NEW OVERLAY · OLD BLUE · NEW RED · UNCHANGED GREY');
  doc.setTextColor(35, 42, 49); doc.setFontSize(9); doc.setFont('helvetica', 'bold');
  doc.text(`Old: ${pageLabel(result.oldName, result.oldPage)}`, margin, 29);
  doc.text(`New: ${pageLabel(result.newName, result.newPage)}`, margin, 34);
  doc.setFont('helvetica', 'normal');
  const counts = ['added', 'removed', 'modified'].map(type => `${result.changes.filter(c => c.type === type).length} ${type}`).join(' · ');
  doc.text(`${result.changes.length} numbered regions · ${counts} · ${result.metersPerPixel ? `Confirmed drawing width ${result.options.drawingWidthM} m` : 'Scale not confirmed; dimensions are in pixels'}`, margin, 40);
  const fullSheet = makeRevisionPreview(result);
  addFitted(fullSheet, margin, 45, pw - margin * 2, ph - 65);
  doc.setFontSize(7); doc.setTextColor(85, 94, 103);
  doc.text('Pixel-based comparison, not semantic BIM object comparison. Verify alignment, source revisions and every marked region before professional reliance or construction.', margin, ph - 8);

  const detailChanges = result.changes.slice(0, PDF_DETAIL_LIMIT);
  for (let start = 0; start < detailChanges.length; start += 4) {
    doc.addPage('a3', 'landscape');
    heading(title, `CHANGE DETAILS ${start + 1}–${Math.min(start + 4, detailChanges.length)} OF ${result.changes.length}`);
    const group = detailChanges.slice(start, start + 4);
    const cellW = (pw - margin * 3) / 2, cellH = (ph - 38 - margin) / 2;
    group.forEach((change, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const x = margin + col * (cellW + margin), y = 29 + row * cellH;
      const color = change.type === 'added' ? [223, 52, 52] : change.type === 'removed' ? [23, 111, 193] : [160, 55, 181];
      doc.setTextColor(...color); doc.setFont('helvetica', 'bold'); doc.setFontSize(12);
      doc.text(`${change.id} · ${change.type.toUpperCase()}`, x, y + 4);
      doc.setTextColor(50, 57, 64); doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
      doc.text(`${changeDimensions(result, change)} · ${change.pixels} changed pixels · ${change.status || 'Open'}`, x + 55, y + 4);
      addFitted(detailCanvas(result, change), x, y + 8, cellW, cellH - 22);
      doc.setDrawColor(190, 197, 204); doc.rect(x, y + 8, cellW, cellH - 22);
      if (change.comment) {
        doc.setFontSize(7); doc.text(doc.splitTextToSize('Comment: ' + change.comment, cellW), x, y + cellH - 9);
      }
    });
  }
  if (result.changes.length > PDF_DETAIL_LIMIT) {
    doc.addPage('a3', 'landscape'); heading(title, 'REGISTER VOLUME NOTICE');
    doc.setTextColor(35, 42, 49); doc.setFontSize(12);
    doc.text(`PDF detail crops are limited to the first ${PDF_DETAIL_LIMIT} regions for a manageable report.`, margin, 38);
    doc.text(`The CSV and DXF include all ${result.changes.length} retained regions.`, margin, 47);
  }
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i); doc.setFontSize(7); doc.setTextColor(85, 94, 103);
    doc.text(`ArchiStudio Revision Review · Page ${i} of ${pages}`, pw - margin, ph - 7, { align: 'right' });
  }
  return doc.output('blob');
}
