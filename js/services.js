// services.js — rule-based MEP assistant: smart electrical & drainage layouts.
// Electrical heuristics follow common practice / SANS 10142-1 conventions;
// drainage follows SANS 10400-P style rules and routes downhill using the real site grid.

const WET = /kitchen|bath|toilet|wc|ensuite|en-suite|shower|laundry|scullery|utility/i;

import { parkingStats } from './parking.js';
import { regionOf } from './regions.js';

function nearestOnWall(p, walls, excludeIds = new Set()) {
  let best = null, bestD = Infinity;
  for (const w of walls) {
    if (excludeIds.has(w.id)) continue;
    const dx = w.x2 - w.x1, dy = w.y2 - w.y1;
    const L2 = dx * dx + dy * dy; if (L2 < 1e-6) continue;
    let t = ((p.x - w.x1) * dx + (p.y - w.y1) * dy) / L2;
    t = Math.max(0, Math.min(1, t));
    const x = w.x1 + t * dx, y = w.y1 + t * dy;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = { x, y, wall: w, t }; }
  }
  return best;
}

/* ================= ELECTRICAL ================= */
export function autoElectrical(p) {
  const items = [];
  if (!p.walls.length) return { items, note: 'Draw walls first' };

  // ceiling light per named room
  for (const r of p.rooms) items.push({ type: 'light', x: r.x, y: r.y, room: r.name });

  // two outlets per room on the two nearest walls (300 mm AFF)
  for (const r of p.rooms) {
    const used = new Set();
    for (let k = 0; k < 2; k++) {
      const n = nearestOnWall(r, p.walls, used);
      if (!n) break;
      used.add(n.wall.id);
      items.push({ type: 'outlet', x: n.x, y: n.y, room: r.name });
    }
  }
  // no rooms? fallback: one outlet on every wall longer than 3 m
  if (!p.rooms.length) {
    for (const w of p.walls) {
      if (Math.hypot(w.x2 - w.x1, w.y2 - w.y1) > 3)
        items.push({ type: 'outlet', x: (w.x1 + w.x2) / 2, y: (w.y1 + w.y2) / 2 });
    }
  }

  // light switch beside every door (1.2 m AFF, 300 mm from jamb)
  for (const d of p.doors) {
    const w = p.walls.find(w => w.id === d.wallId); if (!w) continue;
    const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1); if (len < 0.1) continue;
    const ux = (w.x2 - w.x1) / len, uy = (w.y2 - w.y1) / len;
    const cx = w.x1 + (w.x2 - w.x1) * d.t, cy = w.y1 + (w.y2 - w.y1) * d.t;
    items.push({ type: 'switch', x: cx + ux * (d.width / 2 + 0.3) - uy * 0.25, y: cy + uy * (d.width / 2 + 0.3) + ux * 0.25 });
  }

  // distribution board near the main (first) door, 1.8 m AFF
  if (p.doors.length) {
    const d = p.doors[0];
    const w = p.walls.find(w => w.id === d.wallId);
    if (w) {
      const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
      const ux = (w.x2 - w.x1) / len, uy = (w.y2 - w.y1) / len;
      items.push({ type: 'db', x: w.x1 + (w.x2 - w.x1) * d.t + ux * 1.2 - uy * 0.3, y: w.y1 + (w.y2 - w.y1) * d.t + uy * 1.2 + ux * 0.3 });
    }
  }
  return { items, note: `${items.length} electrical points placed` };
}

/* ================= DRAINAGE ================= */
/** Downhill unit vector in plan coords (x east, y south) from the real site grid. */
export function siteFallDirection(site) {
  if (!site || site.max - site.min < 0.5) return { x: 0, y: 1, source: 'default (south)' };
  const { n, values, size } = site;
  const cell = size / (n - 1), c = Math.floor(n / 2), i = c * n + c;
  const dE = (values[i + 1] - values[i - 1]) / (2 * cell);   // east gradient
  const dS = (values[i + n] - values[i - n]) / (2 * cell);   // south gradient
  const len = Math.hypot(dE, dS) || 1;
  return { x: -dE / len, y: -dS / len, source: 'site terrain (flows downhill)' };
}

export function autoDrainage(p) {
  const items = [], lines = [];
  if (!p.walls.length) return { items, lines, note: 'Draw walls first' };

  // soil/waste points at wet rooms
  const wet = p.rooms.filter(r => WET.test(r.name));
  const soilPts = wet.length ? wet.map(r => ({ x: r.x, y: r.y, room: r.name }))
    : [{ x: p.rooms[0]?.x ?? 0, y: p.rooms[0]?.y ?? 0, room: 'assumed wet area' }];
  for (const s of soilPts) items.push({ type: 'soil', x: s.x, y: s.y, room: s.room });

  // trunk sewer routed downhill to the site boundary / 25 m default
  const dir = siteFallDirection(p.site);
  const start = {
    x: soilPts.reduce((s, p2) => s + p2.x, 0) / soilPts.length,
    y: soilPts.reduce((s, p2) => s + p2.y, 0) / soilPts.length,
  };
  const L = p.site ? Math.max(15, p.site.size / 2) : 25;
  const trunk = [start, { x: start.x + dir.x * L, y: start.y + dir.y * L }];
  lines.push({ kind: 'sewer', pts: trunk, dia: 110 });

  // laterals: each soil point joins the trunk at its projection -> manhole at the junction
  for (const s of soilPts) {
    const t = Math.max(0, Math.min(L, (s.x - start.x) * dir.x + (s.y - start.y) * dir.y));
    const j = { x: start.x + dir.x * t, y: start.y + dir.y * t };
    if (Math.hypot(s.x - j.x, s.y - j.y) > 0.5) {
      lines.push({ kind: 'sewer', pts: [{ x: s.x, y: s.y }, j], dia: 110 });
      items.push({ type: 'manhole', x: j.x, y: j.y });
    }
  }
  items.push({ type: 'manhole', x: trunk[1].x, y: trunk[1].y }); // boundary manhole
  for (let k = 25; k < L; k += 25)                               // max 25 m spacing
    items.push({ type: 'manhole', x: start.x + dir.x * k, y: start.y + dir.y * k });

  // downpipes at external corners (shared wall endpoints) + gullies
  const ends = new Map();
  for (const w of p.walls) {
    for (const [x, y] of [[w.x1, w.y1], [w.x2, w.y2]]) {
      const key = `${x.toFixed(2)},${y.toFixed(2)}`;
      ends.set(key, (ends.get(key) || 0) + 1);
    }
  }
  for (const [key, count] of ends) {
    if (count < 2) continue;
    const [x, y] = key.split(',').map(Number);
    items.push({ type: 'downpipe', x, y });
    items.push({ type: 'gully', x: x + 0.5, y: y + 0.5 });
  }
  return { items, lines, note: `${items.length} drainage points · fall: ${dir.source}` };
}

/* ================= SERVICES SCHEDULE + GUIDANCE ================= */
export function servicesSchedule(p) {
  const el = p.services.electrical.items, dr = p.services.drainage.items;
  const count = (arr, t) => arr.filter(i => i.type === t).length;
  const sewerLen = p.services.drainage.lines.reduce((s, l) =>
    s + Math.hypot(l.pts[1].x - l.pts[0].x, l.pts[1].y - l.pts[0].y), 0);
  const dir = siteFallDirection(p.site);
  const R = regionOf(p);

  return `# Services Schedule & Design Guidance — ${p.projectName}

**Region: ${R.name}** · Standards: ${R.buildingReg} · ${R.notes}

Generated by the ArchiStudio rule-based services assistant. Schematic layout only —
must be reviewed and signed off by a registered electrician / engineer and the local authority.

## Electrical (${R.electricalReg} conventions)

| Item | Qty | Mounting height |
|---|---|---|
| Ceiling light points | ${count(el, 'light')} | Soffit, centred per room |
| Socket outlets | ${count(el, 'outlet')} | 300 mm AFF (2 per room, on separate walls) |
| Light switches | ${count(el, 'switch')} | 1 200 mm AFF, 300 mm from door jamb |
| Distribution board | ${count(el, 'db')} | 1 800 mm AFF, near main entrance |

Guidance:
- Put kitchens and laundry outlets on a dedicated 20 A circuit; stoves and geysers on dedicated circuits.
- Wet-area outlets must be ≥ 1 m from baths/showers or be suitably rated (IP zones).
- Bond all metalwork in bathrooms; earth leakage (RCD 30 mA) on socket circuits.

## Drainage (${R.drainageReg} conventions)

| Item | Qty / length |
|---|---|
| Soil / waste connection points | ${count(dr, 'soil')} (wet rooms: ${p.rooms.filter(r => WET.test(r.name)).map(r => r.name).join(', ') || 'assumed'}) |
| 110 mm sewer pipe (schematic) | ${sewerLen.toFixed(1)} m |
| Inspection manholes | ${count(dr, 'manhole')} |
| Rainwater downpipes | ${count(dr, 'downpipe')} |
| Gullies at downpipes | ${count(dr, 'gully')} |

Guidance:
- Sewer falls: route **downhill** — this layout drains toward ${dir.source}.
  Target gradient 1:60 minimum for 110 mm soil pipes (1:40 preferred where possible).
- Manholes at every junction and change of direction > 45°, and at most every 25 m on straight runs.
- Vent the soil stack above roof level; fit accessible rodding eyes at upstream ends.
- Stormwater: discharge downpipes into gullies / lined channels leading **away from foundations**
  (min 1 m), never into the sewer unless the authority permits combined drainage.
- On sloping sites, keep cut-and-fill and foundation platforms clear of the sewer route.

## Next steps

1. Export the DXF (layers ELECTRICAL / DRAINAGE) for your engineer's base drawing.
2. Export the AI brief to visualise the services in context.
3. Have the layout verified against local municipal requirements before construction.

${parkingStats(p.parking)}
`;
}
