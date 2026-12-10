// layoutgen.js — Sketch-to-Plan: turn a written room schedule (hand-drawn dimensions)
// into a dimensionally accurate CAD layout: walls, doors, windows and named rooms.

/**
 * Parse lines like:
 *   Room 1: 4 x 5
 *   Boardroom 6x8
 *   Passage: 1.5 x 10
 * Accepts ':', ',', or whitespace separators, 'x', '×', '*' and decimal commas.
 */
export function parseSchedule(text) {
  const rooms = [];
  const errors = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) continue;
    const m = line.match(/^(.+?)[:,\s]+(\d+(?:[.,]\d+)?)\s*[x×*]\s*(\d+(?:[.,]\d+)?)\s*(?:m)?$/i);
    if (!m) { errors.push(line); continue; }
    const name = m[1].trim().replace(/:$/, '');
    const w = parseFloat(m[2].replace(',', '.')), l = parseFloat(m[3].replace(',', '.'));
    if (!name || !(w > 0.3 && w < 100 && l > 0.3 && l < 100)) { errors.push(line); continue; }
    rooms.push({ name, w, l });
  }
  return { rooms, errors };
}

/**
 * Generate a double-loaded corridor layout:
 * rooms on both sides of a central passage, every room with a passage door
 * and an exterior window. Walls are shared/deduplicated. Units: metres.
 */
export function generateLayout(rooms, startId = 1) {
  let id = startId;
  const uid = () => id++;
  const walls = [], doors = [], windows = [], roomPts = [];
  const wallKeys = new Set();
  const addWall = (x1, y1, x2, y2) => {
    const key = [x1, y1, x2, y2].map(v => v.toFixed(3)).join(',');
    const keyR = [x2, y2, x1, y1].map(v => v.toFixed(3)).join(',');
    if (wallKeys.has(key) || wallKeys.has(keyR)) return null;
    wallKeys.add(key);
    const w = { id: uid(), x1, y1, x2, y2 };
    walls.push(w);
    return w;
  };

  const PASSAGE = 1.5;
  // greedy balance: next room goes to the row with the smaller total width
  const rows = { N: { cursor: 0, rooms: [] }, S: { cursor: 0, rooms: [] } };
  for (const r of rooms) {
    if (/passage|corridor|hallway/i.test(r.name)) continue; // the passage itself is generated
    const row = rows.N.cursor <= rows.S.cursor ? rows.N : rows.S;
    row.rooms.push({ ...r, x: row.cursor });
    row.cursor += r.w;
  }

  for (const [side, row] of Object.entries(rows)) {
    for (const r of row.rooms) {
      const x1 = r.x, x2 = r.x + r.w;
      // passage side: N row rooms sit above the passage (negative y), S row below it
      const yNear = side === 'N' ? 0 : PASSAGE;
      const yFar = side === 'N' ? -r.l : PASSAGE + r.l;
      const near = addWall(x1, yNear, x2, yNear);            // passage wall
      const far = addWall(x1, yFar, x2, yFar);               // exterior wall
      addWall(x1, yNear, x1, yFar);                          // partitions
      addWall(x2, yNear, x2, yFar);
      if (near) doors.push({ id: uid(), wallId: near.id, t: 0.5, width: 0.9, height: 2.1 });
      if (far) windows.push({ id: uid(), wallId: far.id, t: 0.5, width: Math.min(1.5, r.w * 0.5), sill: 0.9, height: 1.2 });
      roomPts.push({ id: uid(), x: (x1 + x2) / 2, y: (yNear + yFar) / 2, name: r.name, area: r.w * r.l });
    }
  }

  // passage end caps + main entrance door on the west end
  const endX = Math.max(rows.N.cursor, rows.S.cursor);
  if (endX > 0) {
    addWall(0, 0, 0, PASSAGE);
    const east = addWall(endX, 0, endX, PASSAGE);
    if (east) doors.push({ id: uid(), wallId: east.id, t: 0.5, width: 1.0, height: 2.1 });
    roomPts.push({ id: uid(), x: endX / 2, y: PASSAGE / 2, name: 'Passage', area: endX * PASSAGE });
  }

  const totalArea = roomPts.reduce((s, r) => s + r.area, 0);
  return { walls, doors, windows, rooms: roomPts, totalArea, nextId: id };
}
