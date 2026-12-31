import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { test } from 'node:test';
import { bulgeArc, arcPoint, paperMillimetres, chordCount, localMetres } from '../.agents/skills/precision-vector-drawing/examples/reference-geometry.mjs';

const close = (actual, expected, tolerance = 1e-9) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≠ ${expected}`);
const nearPoint = (actual, expected) => {
  close(actual[0], expected[0]); close(actual[1], expected[1]);
};

test('positive and negative semicircular bulges preserve endpoints and sweep', () => {
  for (const b of [1, -1]) {
    const arc = bulgeArc([0, 0], [4, 0], b);
    nearPoint(arc.center, [2, 0]); close(arc.radius, 2);
    close(arc.sweep, b * Math.PI);
    nearPoint(arcPoint(arc, 0), [0, 0]); nearPoint(arcPoint(arc, 1), [4, 0]);
    nearPoint(arcPoint(arc, .5), [2, -2*b]);
  }
});
test('major arc preserves >180° sweep and off-chord cardinal extrema', () => {
  const arc = bulgeArc([0, 0], [4, 0], 2);
  assert.ok(arc.sweep > Math.PI);
  nearPoint(arc.center, [2, -1.5]); close(arc.radius, 2.5);
  nearPoint(arcPoint(arc, 0), [0, 0]); nearPoint(arcPoint(arc, 1), [4, 0]);
  nearPoint(arcPoint(arc, .5), [2, -4]);
});
test('zero bulge, degenerate chord, and invalid or ill-conditioned inputs', () => {
  assert.equal(bulgeArc([0, 0], [4, 0], 0), null);
  for (const args of [
    [[0, 0], [0, 0], 1], [[0, 0], [4, 0], NaN], [[0, 0], [4, 0], 1e-14],
    [[Infinity, 0], [4, 0], 1], [[0, 0], [4, 0], 1e100]
  ]) assert.throws(() => bulgeArc(...args));
});
test('paper scale uses metres and physical mm, not viewport resolution', () => {
  close(paperMillimetres(5, 100), 50);
  close(paperMillimetres(10, 50), 200);
  close(paperMillimetres(10, 200), 50);
  assert.throws(() => paperMillimetres(10, 0));
  assert.throws(() => paperMillimetres(-1, 100));
  assert.throws(() => paperMillimetres(Infinity, 100));
});
test('tessellation meets declared sagitta bound and fails on budget overflow', () => {
  const radius = 10, sweep = Math.PI * 2, epsilon = .001;
  const count = chordCount(radius, sweep, epsilon, 1000);
  assert.ok(radius * (1 - Math.cos(sweep / count / 2)) <= epsilon + 1e-12);
  assert.throws(() => chordCount(radius, sweep, epsilon, 3), /budget/);
  assert.throws(() => chordCount(radius, sweep, 0, 1000));
});
test('source-local origin preserves small distances and confirms units', () => {
  nearPoint(localMetres([1e9+4, -1e9+500], [1e9, -1e9], 'mm'), [.004, .5]);
  nearPoint(localMetres([10, 20], [0, 0], 'ft'), [3.048, 6.096]);
  assert.throws(() => localMetres([1,2], [0,0], 'unitless'));
});
test('skill discovery, supporting sections, source register and scope are present', () => {
  const base=new URL('../.agents/skills/precision-vector-drawing/', import.meta.url);
  const body=readFileSync(new URL('SKILL.md',base),'utf8');
  assert.match(body,/^---\nname: precision-vector-drawing\ndescription: Use when /);
  assert.ok(Buffer.byteLength(body)<20000);
  for(const rel of ['chapters/ch01-coordinate-systems.md','chapters/ch02-curves-and-topology.md','chapters/ch03-drawings-and-exchange.md','glossary.md','patterns.md','cheatsheet.md','sources.md','examples/reference-geometry.mjs']){
    assert.ok(existsSync(new URL(rel,base)),rel);
    assert.ok(body.includes(rel),`unindexed: ${rel}`);
  }
  const sources=readFileSync(new URL('sources.md',base),'utf8');
  assert.match(sources,/263b0dfa0409ebd077659d126eb2e7769aa338c5/);
  assert.match(sources,/No commercial book was downloaded/);
  assert.match(body,/not an implemented CAD engine/);
});

test('pinned original note fingerprint matches source register', async () => {
  const { createHash } = await import('node:crypto');
  const notes=readFileSync(new URL('../docs/precision-drawing/research-notes.md',import.meta.url));
  const actual=createHash('sha256').update(notes).digest('hex');
  const register=readFileSync(new URL('../.agents/skills/precision-vector-drawing/sources.md',import.meta.url),'utf8');
  assert.ok(register.includes(actual), 'research input changed without provenance update');
});
test('current DXF and sheet integration boundaries remain true', async () => {
  const { parseDXF } = await import('../js/importers.js');
  const { snapshotPlan,planPlacement } = await import('../js/sheet-model.js');
  const dxf = [
    '0','SECTION','2','ENTITIES','0','LWPOLYLINE','8','TEST','70','1',
    '10','0','20','0','10','4','20','0','10','4','20','4','42','-1','0','ENDSEC','0','EOF'
  ].join('\n');
  const preview=parseDXF(dxf);
  assert.equal(preview.stats.unitAssumed,true);
  assert.equal(preview.stats.curvedFlattened,1);
  assert.ok(preview.warnings.some(w=>/flattened/.test(w)));
  const plan=snapshotPlan({walls:[{id:1,x1:0,y1:0,x2:5,y2:0}],wallThickness:.2,doors:[],windows:[],rooms:[],importMeta:{unitAssumed:true}});
  const box={x:0,y:0,w:150,h:100};
  assert.throws(()=>planPlacement(plan,box,'100'),/assumed/);
  assert.match(planPlacement(plan,box,'fit').scaleLabel,/NTS/);
  const confirmed={...plan,provisional:false};
  assert.equal(planPlacement(confirmed,box,'100').factor*5,50);
});
test('planar OCS reflection maps arc samples and reverses projected sweep', async () => {
  const { planarOcsToWorldXY } = await import('../.agents/skills/precision-vector-drawing/examples/reference-geometry.mjs');
  const arc=bulgeArc([0,0],[4,0],-1);
  nearPoint(planarOcsToWorldXY(arcPoint(arc,0),[0,0,-1]),[0,0]);
  nearPoint(planarOcsToWorldXY(arcPoint(arc,.5),[0,0,-1]),[-2,2]);
  nearPoint(planarOcsToWorldXY(arcPoint(arc,1),[0,0,-1]),[-4,0]);
  nearPoint(planarOcsToWorldXY([4,3],[0,0,1]),[4,3]);
  assert.throws(()=>planarOcsToWorldXY([4,3],[0,1,0]),/plane/i);
});
