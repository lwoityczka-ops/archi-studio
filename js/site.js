// site.js — address geocoding, real elevation sampling (Mapzen/AWS terrain tiles),
// 3D terrain mesh and contour lines (marching squares). No API keys required.
import * as THREE from 'three';

/* ---------- address -> GPS (OpenStreetMap Nominatim) ---------- */
export async function geocodeAddress(address, countryCode = null) {
  let url = 'https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(address);
  if (countryCode && !new RegExp(countryCode === 'za' ? 'south africa' : countryCode === 'us' ? 'united states|usa' : 'australia', 'i').test(address)) {
    url += '&countrycodes=' + countryCode; // regional bias (South Africa by default)
  }
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('Address lookup failed (HTTP ' + res.status + ')');
  const data = await res.json();
  if (!data.length) throw new Error('Address not found — try a more specific address');
  return { lat: +data[0].lat, lon: +data[0].lon, label: data[0].display_name };
}

/* ---------- elevation grid from Terrarium terrain tiles ---------- */
const ZOOM = 15;
const TILE = 256;
const TILE_URL = (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;

function lonLatToGlobalPixel(lon, lat) {
  const n = Math.pow(2, ZOOM);
  const φ = lat * Math.PI / 180;
  return {
    px: (lon + 180) / 360 * n * TILE,
    py: (1 - Math.log(Math.tan(φ) + 1 / Math.cos(φ)) / Math.PI) / 2 * n * TILE,
  };
}

function loadTile(tx, ty) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = TILE;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0);
      resolve({ tx, ty, data: g.getImageData(0, 0, TILE, TILE).data });
    };
    img.onerror = () => reject(new Error('Elevation tile unavailable'));
    img.src = TILE_URL(ZOOM, tx, ty);
  });
}

function decodeElev(d, i) { return d[i] * 256 + d[i + 1] + d[i + 2] / 256 - 32768; }

/**
 * Sample an n×n elevation grid centred on (lat,lon), covering sizeMeters × sizeMeters.
 * Rows run north -> south, columns west -> east. Values in metres above sea level.
 */
export async function elevationGrid(lat, lon, sizeMeters, n = 64) {
  const centre = lonLatToGlobalPixel(lon, lat);
  const metersPerPixel = 40075016.68557849 * Math.cos(lat * Math.PI / 180) / (Math.pow(2, ZOOM) * TILE);

  // pre-compute sample pixel positions and find the tiles we need
  const samples = [];
  const tilesNeeded = new Set();
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const east = (c / (n - 1) - 0.5) * sizeMeters;
      const south = (r / (n - 1) - 0.5) * sizeMeters;
      const px = centre.px + east / metersPerPixel;
      const py = centre.py + south / metersPerPixel;
      samples.push({ px, py });
      tilesNeeded.add(`${Math.floor(px / TILE)},${Math.floor(py / TILE)}`);
      // bilinear sampling may touch the next tile too
      tilesNeeded.add(`${Math.floor((px + 1) / TILE)},${Math.floor((py + 1) / TILE)}`);
    }
  }

  const tiles = new Map();
  const jobs = [...tilesNeeded].map(key => {
    const [tx, ty] = key.split(',').map(Number);
    return loadTile(tx, ty).then(t => tiles.set(key, t)).catch(() => { /* tolerate gaps */ });
  });
  await Promise.all(jobs);
  if (!tiles.size) throw new Error('Could not download elevation data — check your internet connection');

  function sampleAt(px, py) {
    const x0 = Math.floor(px), y0 = Math.floor(py);
    const fx = px - x0, fy = py - y0;
    let sum = 0, wsum = 0;
    for (const [dx, dy, w] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) {
      const t = tiles.get(`${Math.floor((x0 + dx) / TILE)},${Math.floor((y0 + dy) / TILE)}`);
      if (!t) continue;
      const lx = ((x0 + dx) % TILE + TILE) % TILE, ly = ((y0 + dy) % TILE + TILE) % TILE;
      sum += decodeElev(t.data, (ly * TILE + lx) * 4) * w;
      wsum += w;
    }
    return wsum > 0 ? sum / wsum : NaN;
  }

  const values = new Array(n * n);
  let min = Infinity, max = -Infinity, last = 0;
  for (let i = 0; i < samples.length; i++) {
    let v = sampleAt(samples[i].px, samples[i].py);
    if (!isFinite(v)) v = last; // fill gaps with previous value
    last = v;
    values[i] = Math.round(v * 100) / 100;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return { n, values, min, max };
}

/* ---------- 3D terrain + contours ---------- */
export function buildSiteObject(site, showContours = true) {
  const { n, values, min, max, size } = site;
  const group = new THREE.Group();

  // terrain mesh (PlaneGeometry after rotateX(-PI/2): row 0 = north, matching the grid)
  const geo = new THREE.PlaneGeometry(size, size, n - 1, n - 1);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  // building floor (y=0) sits at the site centre elevation
  const base = values[Math.floor(n / 2) * n + Math.floor(n / 2)];
  for (let i = 0; i < pos.count; i++) pos.setY(i, values[i] - base);
  geo.computeVertexNormals();

  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    color: 0x7d9b6a, roughness: 1, metalness: 0,
  }));
  terrain.receiveShadow = true;
  group.add(terrain);

  // site centre pin (the entered address / GPS point)
  const pin = new THREE.Mesh(
    new THREE.ConeGeometry(0.6, 2.4, 12),
    new THREE.MeshStandardMaterial({ color: 0xe03e3e, roughness: 0.5 })
  );
  pin.position.set(0, 3.4, 0);
  pin.rotation.x = Math.PI;
  group.add(pin);

  // contours via marching squares
  if (showContours && max - min >= 0.5) {
    const relief = max - min;
    let interval = site.interval || 1;
    while (relief / interval > 60) interval *= 2; // keep line count sane
    const verts = [];
    const cell = size / (n - 1);
    const startLevel = Math.ceil(min / interval) * interval;

    for (let level = startLevel; level <= max; level += interval) {
      const h = level - base + 0.12; // slight lift avoids z-fighting
      for (let r = 0; r < n - 1; r++) {
        for (let c = 0; c < n - 1; c++) {
          const v = [values[r * n + c], values[r * n + c + 1], values[(r + 1) * n + c + 1], values[(r + 1) * n + c]];
          // corners NW, NE, SE, SW; terrain row 0 = north = -z, so row r has z = -size/2 + r*cell
          const C = [
            { x: c * cell - size / 2,       z: -size / 2 + r * cell },       // NW
            { x: (c + 1) * cell - size / 2, z: -size / 2 + r * cell },       // NE
            { x: (c + 1) * cell - size / 2, z: -size / 2 + (r + 1) * cell }, // SE
            { x: c * cell - size / 2,       z: -size / 2 + (r + 1) * cell }, // SW
          ];
          const pts = [];
          for (let k = 0; k < 4; k++) {
            const k2 = (k + 1) % 4;
            const a = v[k], b = v[k2];
            if ((a < level && b >= level) || (b < level && a >= level)) {
              const t = (level - a) / (b - a);
              pts.push({ x: C[k].x + (C[k2].x - C[k].x) * t, z: C[k].z + (C[k2].z - C[k].z) * t });
            }
          }
          if (pts.length >= 2) {
            verts.push(pts[0].x, h, pts[0].z, pts[1].x, h, pts[1].z);
            if (pts.length === 4) verts.push(pts[2].x, h, pts[2].z, pts[3].x, h, pts[3].z);
          }
        }
      }
    }
    if (verts.length) {
      const cg = new THREE.BufferGeometry();
      cg.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      const lines = new THREE.LineSegments(cg, new THREE.LineBasicMaterial({ color: 0x3d2f1e }));
      lines.name = 'contours';
      group.add(lines);
    }
  }
  return group;
}
