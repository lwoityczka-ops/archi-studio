// parking.js — commercial parking assistant: bay layout + ideal traffic flow.
// Dimensions follow common commercial practice (SANS 10400 aligned): 2.5 x 5.0 m bays,
// 6.0 m two-way aisles, one-way loops for angled bays, accessible bays near the entrance.

const STANDARDS = {
  90: { along: 2.5, depth: 5.0, aisleTwo: 6.0, aisleOne: 4.5, note: '90° — most space-efficient, suits two-way aisles' },
  60: { along: 2.9, depth: 5.2, aisleTwo: 5.5, aisleOne: 4.5, note: '60° — easier entry/exit, best as a one-way loop' },
  45: { along: 3.55, depth: 4.8, aisleTwo: 4.5, aisleOne: 3.5, note: '45° — easiest manoeuvring, one-way loop recommended' },
};
const WALKWAY = 1.5, ACCESSIBLE_W = 3.5;

export function autoParking(p, opts) {
  const { angle = 90, flow = 'two', side = 'S', target = 30 } = opts;
  const S = STANDARDS[angle] || STANDARDS[90];
  const aisle = flow === 'two' ? S.aisleTwo : S.aisleOne;

  // building bounds
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const w of p.walls) {
    minX = Math.min(minX, w.x1, w.x2); maxX = Math.max(maxX, w.x1, w.x2);
    minY = Math.min(minY, w.y1, w.y2); maxY = Math.max(maxY, w.y1, w.y2);
  }
  if (!isFinite(minX)) { minX = -5; maxX = 5; minY = -4; maxY = 4; }

  // local frame: u = along the field, v = away from the building
  let x0, y0, W;
  if (side === 'S') { x0 = minX - 5; W = Math.max(25, maxX - minX + 10); y0 = maxY + WALKWAY; }
  else if (side === 'N') { x0 = minX - 5; W = Math.max(25, maxX - minX + 10); y0 = minY - WALKWAY; }
  else { x0 = side === 'E' ? maxX + WALKWAY : minX - WALKWAY; y0 = minY - 5; W = Math.max(25, maxY - minY + 10); }
  const map = side === 'S' ? (u, v) => [x0 + u, y0 + v]
    : side === 'N' ? (u, v) => [x0 + u, y0 - v]
    : side === 'E' ? (u, v) => [x0 + v, y0 + u]
    : (u, v) => [x0 - v, y0 + u];

  const moduleDepth = 2 * S.depth + aisle;
  const baysPerRow = Math.max(2, Math.floor((W - 1) / S.along));
  const modules = Math.max(1, Math.ceil(target / (2 * baysPerRow)));

  const bays = [], arrows = [], aisles = [];
  let accessibleLeft = Math.min(2, target);
  let placed = 0;

  for (let m = 0; m < modules && placed < target; m++) {
    const vAisle = m * moduleDepth + S.depth;           // aisle starts after the near row
    // aisle centreline + direction: two-way = both lanes; one-way = alternating loop
    const a1 = map(0, vAisle + aisle / 2), a2 = map(W, vAisle + aisle / 2);
    const dir = flow === 'two' ? 0 : (m % 2 === 0 ? 1 : -1);
    aisles.push({ pts: [a1, a2], dir });

    // traffic arrows along the aisle (every ~5 bays)
    for (let u = 4; u < W - 2; u += S.along * 5) {
      if (flow === 'two') {
        arrows.push({ u, v: vAisle + aisle * 0.28, du: 1, dv: 0 });
        arrows.push({ u, v: vAisle + aisle * 0.72, du: -1, dv: 0 });
      } else {
        arrows.push({ u: dir === 1 ? u : W - u, v: vAisle + aisle / 2, du: dir, dv: 0 });
      }
    }

    // two rows of bays per module (near + far side of the aisle)
    for (const rowSide of [0, 1]) {
      const vBay = rowSide === 0 ? vAisle - S.depth : vAisle + aisle;
      for (let b = 0; b < baysPerRow && placed < target; b++) {
        const accessible = rowSide === 0 && m === 0 && accessibleLeft > 0;
        if (accessible) accessibleLeft--;
        const u = 0.5 + b * S.along;
        // bay polygon (angled bays are parallelograms)
        const skew = angle === 90 ? 0 : S.depth / Math.tan(angle * Math.PI / 180);
        const sk = rowSide === 0 ? skew : -skew; // parallelogram markings for angled bays
        const poly = [
          map(u, vBay),
          map(u + S.along, vBay),
          map(u + S.along - sk, vBay + S.depth),
          map(u - sk, vBay + S.depth),
        ];
        bays.push({ poly, accessible, u, v: vBay });
        placed++;
      }
    }
  }

  const depth = modules * moduleDepth;
  // entry / exit at opposite ends of the first/last aisle
  const inV = S.depth + aisle / 2;
  const outV = (modules - 1) * moduleDepth + S.depth + aisle / 2;
  const entry = map(-3, flow === 'two' ? inV : inV);
  const exit = flow === 'two' ? map(W + 3, inV) : map(modules % 2 === 0 ? -3 : W + 3, outV);

  return {
    side, angle, flow, target, bays, aisles,
    arrows: arrows.map(a => {
      const [x, y] = map(a.u, a.v);
      const [x2, y2] = map(a.u + a.du * 1.6, a.v + a.dv * 1.6);
      return { x, y, x2, y2 };
    }),
    entry: { x: entry[0], y: entry[1] }, exit: { x: exit[0], y: exit[1] },
    field: { W, depth, baysPerRow, modules, aisle, total: placed },
    visible: true,
    note: `${placed} bays · ${S.note} · aisle ${aisle} m · ${baysPerRow} bays/row × ${modules * 2} rows`,
  };
}

export function parkingStats(pk) {
  if (!pk) return '';
  const area = pk.field.W * pk.field.depth;
  return `## Parking (commercial)

| Item | Value |
|---|---|
| Layout | ${pk.angle}° bays, ${pk.flow === 'two' ? 'two-way aisles' : 'one-way loop circulation'} |
| Total bays | ${pk.field.total} (incl. ${pk.bays.filter(b => b.accessible).length} accessible near the entrance) |
| Bay size | 2.5 × 5.0 m (accessible 3.5 m wide) |
| Aisle width | ${pk.field.aisle} m |
| Field size | ${pk.field.W.toFixed(1)} × ${pk.field.depth.toFixed(1)} m (${area.toFixed(0)} m²) |
| Efficiency | ${(area / pk.field.total).toFixed(1)} m² per bay (good commercial range: 25–30) |
| Traffic flow | ${pk.flow === 'two' ? 'Two-way aisles with separated lanes; enter left, exit right' : 'One-way loop — alternating aisle directions eliminate head-on conflict and reversing into through-traffic'} |

Guidance:
- Keep the main pedestrian route (${WALKWAY} m walkway) between parking and the entrance free of reversing bays.
- Accessible bays (3.5 m) must be on the shortest step-free route to the entrance, max 1:50 cross-fall.
- Angle parking (60°/45°) with a one-way loop reduces manoeuvring conflict on busy retail sites.
- Provide lighting to the whole field and clear IN / OUT signage at the site boundary.
`;
}
