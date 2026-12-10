import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { autoParking } from '../js/parking.js';
import {
  auditProject, evaluateParking, runParkingStudy, researchCandidate,
  buildExperimentCSV, buildResearchJSON, buildResearchReport, buildKimiHandoff,
} from '../js/research.js';

const project = {
  projectName: 'Synthetic Research Test', region: 'ZA', matWalls: 'white', matFloor: 'oak',
  northDeg: 0, northConfirmed: false,
  walls: [
    { id: 1, x1: 0, y1: 0, x2: 16, y2: 0 }, { id: 2, x1: 16, y1: 0, x2: 16, y2: 10 },
    { id: 3, x1: 16, y1: 10, x2: 0, y2: 10 }, { id: 4, x1: 0, y1: 10, x2: 0, y2: 0 },
    { id: 5, x1: 8, y1: 0, x2: 8, y2: 10 },
  ],
  doors: [{ id: 6, wallId: 1, t: 0.5, width: 1 }],
  windows: [{ id: 7, wallId: 3, t: 0.5, width: 1.5 }],
  rooms: [{ id: 8, x: 4, y: 5, name: 'Office', area: 80 }, { id: 9, x: 12, y: 5, name: 'Boardroom', area: 80 }],
  planImage: { w: 1000, h: 700 }, imgMetersPerPixel: null,
  importMeta: { kind: 'image', name: 'synthetic.png' },
  site: { address: 'Synthetic site address', lat: -34.123456, lon: 18.654321, n: 8, values: new Array(64).fill(100), showContours: false },
  elevations: [], services: { electrical: { items: [] }, drainage: { items: [] } }, parking: null,
};

let audit = auditProject(project);
assert.equal(audit.items.find(i => i.id === 'scale').status, 'action');
assert.equal(audit.items.find(i => i.id === 'north').status, 'review');
assert.equal(audit.items.find(i => i.id === 'geometry').status, 'confirmed');
assert.equal(audit.items.find(i => i.id === 'site').status, 'confirmed');
project.imgMetersPerPixel = 0.02;
project.northConfirmed = true;
audit = auditProject(project);
assert.equal(audit.items.find(i => i.id === 'scale').status, 'confirmed');
assert.equal(audit.items.find(i => i.id === 'north').status, 'confirmed');
assert.equal(audit.counts.confirmed + audit.counts.action + audit.counts.review, audit.total);

const before = JSON.stringify(project);
const evaluated = evaluateParking(project, { angle: 90, flow: 'two', side: 'S', target: 30 });
assert.equal(evaluated.metrics.total, 30);
assert.ok(evaluated.metrics.areaPerBay > 0);
assert.ok(evaluated.score > 0 && evaluated.score <= 100);
assert.equal(JSON.stringify(project), before, 'Evaluation must not mutate the project');

const studyOptions = { target: 30, iterations: 3, priority: 'balanced', seed: 42 };
const run = runParkingStudy(project, studyOptions);
assert.equal(run.history.length, 13, 'Baseline plus 3 × 4 options');
assert.equal(run.iterations, 3);
assert.equal(run.history[0].decision, 'baseline');
assert.ok(run.history.every(r => Number.isFinite(r.score) && r.metrics.total > 0));
assert.ok(run.history.every((r, i) => r.id === `E${String(i).padStart(3, '0')}`));
assert.equal(researchCandidate(run, run.bestId).score, Math.max(...run.history.map(r => r.score)));
assert.equal(run.selectedId, run.bestId);
assert.equal(JSON.stringify(project), before, 'Study must not apply parking or mutate project');
const repeat = runParkingStudy(project, studyOptions);
assert.deepEqual(repeat.history, run.history, 'Same seed must reproduce the same experiment ledger');
const otherSeed = runParkingStudy(project, { ...studyOptions, seed: 43 });
assert.notDeepEqual(otherSeed.history.map(r => r.params), run.history.map(r => r.params));

project.parking = autoParking(project, { angle: 60, flow: 'one', side: 'E', target: 12 });
const currentBaseline = runParkingStudy(project, { target: 30, iterations: 1, seed: 42 });
assert.deepEqual(currentBaseline.history[0].params, { angle: 60, flow: 'one', side: 'E', target: 12 });
assert.equal(currentBaseline.history.length, 5);
project.parking = null;

const csv = buildExperimentCSV(run);
assert.equal(csv.trim().split('\r\n').length, 14);
assert.ok(csv.includes('Decision'));
const notes = [{ id: 1, role: 'Client decision', text: 'Retain the eastern entrance.' }];
const json = buildResearchJSON(project, audit, run, notes);
assert.equal(json.selectedOption.experiment, run.bestId);
assert.equal(json.selectedOption.layout.field.total, 30);
assert.equal(json.knowledge, notes);
assert.ok(!JSON.stringify(json).includes('Synthetic site address'));
assert.ok(!JSON.stringify(json).includes('-34.123456'));
const report = buildResearchReport(project, audit, run, notes);
assert.ok(report.includes('Bounded parking evolution'));
assert.ok(report.includes('evo-design/evo'));
assert.ok(report.includes('Client decision'));
const handoff = buildKimiHandoff(project, audit, run, notes);
for (const role of ['Researcher', 'Architectural Designer', 'BIM Interop Specialist', 'Reviewer']) assert.ok(handoff.includes(role));
assert.ok(!handoff.includes('Synthetic site address'));
assert.ok(handoff.includes('intentionally omitted'));
const privateHandoff = buildKimiHandoff(project, audit, run, notes, { includeSite: true });
assert.ok(privateHandoff.includes('Synthetic site address'));
assert.ok(privateHandoff.includes('-34.1234560'));

for (const priority of ['balanced', 'capacity', 'efficiency', 'circulation']) {
  const shortRun = runParkingStudy(project, { target: 20, iterations: 1, priority, seed: 9 });
  assert.equal(shortRun.history.length, 5);
  assert.ok(shortRun.history.every(r => r.score >= 0 && r.score <= 100));
}
assert.equal(runParkingStudy(project, { iterations: 99 }).history.length, 49, 'Iteration bound must cap at 12');
const improvingRun = [1, 2, 3].map(seed => runParkingStudy(project, { target: 24, iterations: 3, seed })).find(r => r.history.some(x => x.decision === 'keep'));
assert.ok(improvingRun, 'At least one deterministic test seed must exercise the keep path');
assert.ok(improvingRun.history.some(x => x.decision === 'discard'), 'Ledger must exercise the discard path');

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
assert.equal(new Set(ids).size, ids.length, 'HTML element IDs must be unique');
for (const id of ['researchDlg', 'btnResearch', 'btnResearchRun', 'researchExperimentRows', 'researchHandoffOutput', 'btnResearchReport', 'btnResearchCSV', 'btnResearchJSON'])
  assert.ok(ids.includes(id), `Missing research UI element #${id}`);

console.log('Research tests passed: audit, deterministic bounded evolution, privacy, exports, UI IDs and Kimi handoffs.');
