// exporters.js — DXF plan writer, AI enhancement brief, download/clipboard helpers.
import { SEASONS, formatHour } from './solar.js';
import { regionOf } from './regions.js';

export function downloadBlob(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export function downloadText(text, filename, mime = 'text/plain') {
  downloadBlob(new Blob([text], { type: mime }), filename);
}

/* ================= DXF (2D plan for Archicad / Revit / AutoCAD) ================= */
// Minimal, standards-compliant ASCII DXF: LINE + TEXT entities on named layers. Units = metres.
export function buildDXF(p) {
  const out = [];
  const push = (...pairs) => { for (let i = 0; i < pairs.length; i += 2) out.push(String(pairs[i]), String(pairs[i + 1])); };

  push(0, 'SECTION', 2, 'HEADER', 9, '$INSUNITS', 70, 6, 9, '$MEASUREMENT', 70, 1, 0, 'ENDSEC'); // metres
  // layer table
  const layers = [['WALLS', 7], ['OPENINGS', 3], ['ROOMS', 5], ['SITE', 2], ['ELECTRICAL', 1], ['DRAINAGE', 30], ['PARKING', 7]];
  for (const w of p.walls) {
    const name = String(w.layer || 'WALLS');
    if (!layers.some(([existing]) => existing.toUpperCase() === name.toUpperCase())) layers.push([name, 7]);
  }
  push(0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LAYER', 70, layers.length);
  for (const [name, color] of layers) {
    push(0, 'LAYER', 2, name, 70, 0, 62, color, 6, 'CONTINUOUS');
  }
  push(0, 'ENDTAB', 0, 'ENDSEC');
  push(0, 'SECTION', 2, 'ENTITIES');

  const line = (x1, y1, x2, y2, layer) => {
    push(0, 'LINE', 8, layer, 10, x1.toFixed(4), 20, y1.toFixed(4), 30, 0, 11, x2.toFixed(4), 21, y2.toFixed(4), 31, 0);
  };
  const text = (x, y, h, str, layer) => {
    push(0, 'TEXT', 8, layer, 10, x.toFixed(4), 20, y.toFixed(4), 30, 0, 40, h, 1, str);
  };
  const circle = (x, y, r, layer) => {
    push(0, 'CIRCLE', 8, layer, 10, x.toFixed(4), 20, y.toFixed(4), 30, 0, 40, r);
  };

  const T = p.wallThickness;
  for (const w of p.walls) {
    const dx = w.x2 - w.x1, dy = w.y2 - w.y1;
    const len = Math.hypot(dx, dy);
    if (len < 0.01) continue;
    const ux = dx / len, uy = dy / len;      // along wall
    const nx = -uy * T / 2, ny = ux * T / 2; // half-thickness normal (DXF y-up matches plan y-up)
    const A = [w.x1 + nx, w.y1 + ny], B = [w.x2 + nx, w.y2 + ny];
    const C = [w.x2 - nx, w.y2 - ny], D = [w.x1 - nx, w.y1 - ny];
    const wallLayer = String(w.layer || 'WALLS');
    line(...A, ...B, wallLayer); line(...B, ...C, wallLayer);
    line(...C, ...D, wallLayer); line(...D, ...A, wallLayer);

    // openings: jambs + leaf/frame lines
    const openings = [
      ...p.doors.filter(o => o.wallId === w.id).map(o => ({ ...o, door: true })),
      ...p.windows.filter(o => o.wallId === w.id).map(o => ({ ...o, door: false })),
    ];
    for (const o of openings) {
      const cx = w.x1 + dx * o.t, cy = w.y1 + dy * o.t;
      const hw = o.width / 2;
      const j1 = [cx - ux * hw, cy - uy * hw], j2 = [cx + ux * hw, cy + uy * hw];
      line(j1[0] + nx, j1[1] + ny, j1[0] - nx, j1[1] - ny, 'OPENINGS');
      line(j2[0] + nx, j2[1] + ny, j2[0] - nx, j2[1] - ny, 'OPENINGS');
      if (o.door) {
        // door leaf + swing (segmented quarter arc)
        line(j1[0], j1[1], j1[0] - uy * o.width, j1[1] + ux * o.width, 'OPENINGS');
        let prev = null;
        for (let a = 0; a <= 12; a++) {
          const θ = a / 12 * Math.PI / 2;
          const pt = [j1[0] - Math.sin(θ) * uy * o.width + Math.cos(θ) * ux * o.width,
                      j1[1] + Math.sin(θ) * ux * o.width + Math.cos(θ) * uy * o.width];
          if (prev) line(...prev, ...pt, 'OPENINGS');
          prev = pt;
        }
      } else {
        for (const f of [-0.25, 0, 0.25]) {
          line(cx - ux * hw + nx * f * 2, cy - uy * hw + ny * f * 2,
               cx + ux * hw + nx * f * 2, cy + uy * hw + ny * f * 2, 'OPENINGS');
        }
      }
    }
  }
  for (const r of p.rooms) text(r.x, r.y, 0.35, r.name, 'ROOMS');
  if (p.site) {
    text(-p.site.size / 2, p.site.size / 2 + 2, 1.0,
      `SITE ${p.site.lat.toFixed(5)}, ${p.site.lon.toFixed(5)} (north = +Y)`, 'SITE');
  }
  // services: electrical points + drainage network on their own layers
  if (p.services) {
    for (const it of p.services.electrical.items) {
      circle(it.x, it.y, 0.15, 'ELECTRICAL');
      text(it.x + 0.2, it.y + 0.2, 0.18, { light: 'LIGHT', outlet: 'SOCKET 300AFF', switch: 'SWITCH 1200AFF', db: 'DB 1800AFF' }[it.type] || it.type, 'ELECTRICAL');
    }
    for (const l of p.services.drainage.lines)
      line(l.pts[0].x, l.pts[0].y, l.pts[1].x, l.pts[1].y, 'DRAINAGE');
    for (const it of p.services.drainage.items) {
      circle(it.x, it.y, it.type === 'manhole' ? 0.35 : 0.12, 'DRAINAGE');
      text(it.x + 0.25, it.y - 0.25, 0.18, { manhole: 'MH', downpipe: 'DP', gully: 'GULLY', soil: 'SOIL 110' }[it.type] || it.type, 'DRAINAGE');
    }
  }
  // parking: bay markings, flow arrows, IN/OUT
  if (p.parking) {
    for (const b of p.parking.bays) {
      for (let i = 0; i < 4; i++) {
        const a = b.poly[i], c = b.poly[(i + 1) % 4];
        line(a[0], a[1], c[0], c[1], 'PARKING');
      }
    }
    for (const a of p.parking.arrows) line(a.x, a.y, a.x2, a.y2, 'PARKING');
    text(p.parking.entry.x, p.parking.entry.y, 0.6, 'IN', 'PARKING');
    text(p.parking.exit.x, p.parking.exit.y, 0.6, 'OUT', 'PARKING');
    text(p.parking.bays[0].poly[0][0], p.parking.bays[0].poly[0][1] - 1, 0.5,
      `PARKING ${p.parking.angle}deg - ${p.parking.field.total} BAYS`, 'PARKING');
  }
  push(0, 'ENDSEC', 0, 'EOF');
  return out.join('\n') + '\n';
}

/* ================= AI enhancement brief (Nano Banana / Gemini / LLMs) ================= */
export function buildAIBrief(p, opts) {
  const { season = 'dec', hours = 12.5, preset = 'day', quality = 'draft', renderStudio } = opts || {};
  const total = p.walls.reduce((s, w) => s + Math.hypot(w.x2 - w.x1, w.y2 - w.y1), 0);
  const lat = p.site ? p.site.lat : -26.2041;
  const hemi = lat < 0 ? 'Southern' : 'Northern';
  const seasonName = { dec: lat < 0 ? 'summer solstice (21 Dec)' : 'winter solstice (21 Dec)',
                       jun: lat < 0 ? 'winter solstice (21 Jun)' : 'summer solstice (21 Jun)',
                       mar: 'equinox (20 Mar)' }[season];
  const wallMat = { white: 'white painted plaster', plaster: 'warm beige plaster', brick: 'exposed red brick', concrete: 'raw concrete', wood: 'natural timber cladding' }[p.matWalls];
  const floorMat = { oak: 'oak timber flooring', tile: 'large light porcelain tiles', concrete: 'polished concrete', carpet: 'soft grey carpet' }[p.matFloor];

  return `# AI Render Enhancement Brief — ${p.projectName}

**How to use:** export a PNG render from ArchiStudio (Export tab), attach it in
Gemini ("Nano Banana"), ChatGPT, or another image-capable LLM, then paste the prompt below.
The brief is generated from your actual model — geometry, materials, site and sun.

---

## PASTE THIS PROMPT (with the render attached)

Photorealistically enhance this architectural 3D massing render of "${p.projectName}".
KEEP the exact building geometry, footprint, wall positions, door and window openings,
proportions and the camera angle — do not redesign anything.

Architecture & materials:
- ${p.walls.length} walls, ${total.toFixed(1)} m total wall length; walls ${p.wallHeight} m high, ${p.wallThickness * 1000} mm thick.
- Wall finish: ${wallMat}. Floor: ${floorMat}.
- ${p.doors.length} door opening(s) and ${p.windows.length} window(s) — glaze the windows with realistic glass and slim aluminium frames; add realistic door leaves in the door openings.
${p.rooms.length ? '- Spaces: ' + p.rooms.map(r => r.name).join(', ') + ' — furnish each appropriately with photo-real, contemporary furniture.' : '- Furnish the interior in a contemporary, market-ready style suitable for a property sales presentation.'}

Light & orientation (this matters for the shadows):
- ${hemi} Hemisphere, latitude ${lat.toFixed(4)}°.
- Date: ${seasonName}; solar time ${formatHour(hours)}.
- Sun is ${hemi === 'Southern' ? 'generally to the NORTH at midday' : 'generally to the SOUTH at midday'}; keep the shadow directions in my render, just make them softer and more realistic.
- Source viewport appearance: ${renderStudio?.look==='studio'?'Studio procedural preview':'classic preview'}, exposure compensation ${Number.isFinite(renderStudio?.exposure)?renderStudio.exposure.toFixed(1):'0.0'} EV; visual reference, not measured materials or lighting.
- Mood preset: ${preset}. Render quality target: ultra-realistic, ${quality === 'high' ? 'crisp shadows, global illumination' : 'soft daylight, natural tones'}.

${p.site ? `Site & landscape:
- Real site at ${p.site.lat.toFixed(5)}, ${p.site.lon.toFixed(5)}${p.site.address ? ' (' + p.site.address + ')' : ''}.
- Terrain elevation ${p.site.min.toFixed(0)}–${p.site.max.toFixed(0)} m above sea level with contour lines — replace the green massing terrain with realistic grass, natural ground cover and context-appropriate trees; remove the contour lines and red site marker from the final image.
` : 'Setting: add a simple, realistic garden / paving context around the building.'}
Output: one high-resolution photorealistic image, same framing as the input.
Do NOT: move or add windows/doors, change the footprint, add storeys, warp walls,
invent extra buildings, or change the camera angle.

---

## Project facts (for the LLM's reference — do not paste if length is limited)

| Item | Value |
|---|---|
| Project | ${p.projectName} |
| Region | ${regionOf(p).name} |
| Walls | ${p.walls.length} (${total.toFixed(1)} m total) |
| Wall height / thickness | ${p.wallHeight} m / ${p.wallThickness} m |
| Doors / windows | ${p.doors.length} / ${p.windows.length} |
| Rooms | ${p.rooms.map(r => r.name).join(', ') || '—'} |
| Materials | ${wallMat} / ${floorMat} |
| Site | ${p.site ? `${p.site.lat.toFixed(5)}, ${p.site.lon.toFixed(5)} (${p.site.min.toFixed(0)}–${p.site.max.toFixed(0)} m ASL)` : 'not set'} |
| Sun study | ${seasonName}, ${formatHour(hours)} solar time, ${hemi} Hemisphere |
| Preset | ${preset} |

## Iteration tips

1. First pass: geometry-faithful photorealism (prompt above).
2. Then ask for variations: "same image, but dusk with warm interior lights",
   "same image, Scandinavian interior", "aerial drone angle, keep the building identical".
3. For plan enhancement, attach the 2D plan PNG instead and ask for a
   "presentation-style furnished floor plan, same dimensions".
`;
}
