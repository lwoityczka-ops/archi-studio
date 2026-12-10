// research.js — local evidence audits, bounded parking experiments and reusable Kimi handoffs.
// Method inspiration only: autoresearch, CORAL, ShinkaEvolve and Hyperagent public skills.
// No third-party runtime, autonomous agents, network calls or copied third-party code.

import { autoParking } from './parking.js';
import { regionOf } from './regions.js';

const clamp = (n, min = 0, max = 1) => Math.max(min, Math.min(max, n));
const round = (n, places = 3) => Number(n.toFixed(places));
const clean = value => String(value ?? '').replace(/[<>]/g, '').trim();
const csvCell = value => {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
};

export const RESEARCH_LIMITATIONS = [
  'Concept-screening scores compare generated options; they do not prove optimality, approval or code compliance.',
  'Parking side is not scored for site fit because cadastral boundaries, levels, access and fire requirements are not validated.',
  'A registered architect, engineer, town planner and relevant authority must review project-specific decisions.',
  'Kimi handoffs are editable instructions, not an autonomous multi-agent runtime or a live Archicad/Revit/IFC integration.',
];

function auditItem(id, domain, status, title, evidence, next) {
  return { id, domain, status, title, evidence, next };
}

/** Audit only facts present in the current project; never infer confirmed dimensions or north. */
export function auditProject(project) {
  const walls = project.walls || [], rooms = project.rooms || [];
  const doors = project.doors || [], windows = project.windows || [];
  const items = [];
  const source = project.importMeta;
  items.push(auditItem('source', 'Source', source ? 'confirmed' : 'review',
    source ? 'Project source recorded' : 'Editable concept model — no imported source recorded',
    source ? `${source.kind || 'source'}: ${clean(source.name) || 'source name unavailable'}` : 'Geometry was drawn or generated in ArchiStudio.',
    source ? 'Retain the original source separately; ArchiStudio stores a working copy.' : 'Attach the source brief or drawing to the project record before technical development.'));

  if (source?.kind === 'dxf') {
    items.push(auditItem('scale', 'Dimensions', source.unitAssumed ? 'action' : 'confirmed',
      source.unitAssumed ? 'DXF units were assumed' : 'DXF source units converted to metres',
      `${source.unitLabel || 'Units recorded'}${source.unitAssumed ? '; no reliable $INSUNITS value was available' : '; unit conversion is recorded in import metadata'}.`,
      source.unitAssumed ? 'Confirm one real dimension and re-import with a manual unit override.' : 'Spot-check one known dimension before issuing technical output.'));
  } else if (project.planImage) {
    items.push(auditItem('scale', 'Dimensions', project.imgMetersPerPixel ? 'confirmed' : 'action',
      project.imgMetersPerPixel ? 'Raster/PDF scale calibrated' : 'Raster/PDF scale remains provisional',
      project.imgMetersPerPixel ? `${Number(project.imgMetersPerPixel).toPrecision(4)} m per source pixel, supplied by a known-distance calibration.` : 'The display width fallback is not a verified measurement.',
      project.imgMetersPerPixel ? 'Keep the calibration record and verify critical dimensions independently.' : 'Use Model → Calibrate on one real dimension before dimensional claims.'));
  } else {
    items.push(auditItem('scale', 'Dimensions', 'review', 'Concept dimensions require confirmation',
      'No calibrated imported underlay is present. Model coordinates are editable metric concept geometry.',
      'Confirm room and wall dimensions against the brief or surveyed source before technical claims.'));
  }

  const wallLength = walls.reduce((sum, w) => sum + Math.hypot(w.x2 - w.x1, w.y2 - w.y1), 0);
  items.push(auditItem('geometry', 'Model', walls.length && wallLength > 0 ? 'confirmed' : 'action',
    walls.length ? 'Model scope is measurable' : 'No model geometry yet',
    `${walls.length} walls · ${round(wallLength, 1)} m total modelled length.`,
    walls.length ? 'Review the model against the source before rendering or export.' : 'Import, trace or generate a layout before running design experiments.'));

  const namedRooms = rooms.filter(r => clean(r.name));
  const roomArea = namedRooms.reduce((sum, r) => sum + (Number(r.area) || 0), 0);
  items.push(auditItem('rooms', 'Model', namedRooms.length ? 'confirmed' : 'action',
    namedRooms.length ? 'Named-space schedule available' : 'No named-space schedule',
    `${namedRooms.length} named spaces${roomArea ? ` · ${round(roomArea, 1)} m² from generated room records` : ''}.`,
    namedRooms.length ? 'Check names, areas, adjacency and missing spaces with the client.' : 'Add room labels or a dimensioned brief to support architectural review.'));

  items.push(auditItem('openings', 'Model', !doors.length ? 'action' : !windows.length ? 'review' : 'confirmed',
    'Door and window review',
    `${doors.length} doors · ${windows.length} windows in the editable model.`,
    !doors.length ? 'Add entrances and room access before a walkthrough or planning review.' : !windows.length ? 'Confirm whether omitted windows are intentional; review daylight and ventilation separately.' : 'Check opening sizes, positions, accessibility and egress with the project team.'));

  const validSite = project.site && Number.isFinite(Number(project.site.lat)) && Number.isFinite(Number(project.site.lon)) && Array.isArray(project.site.values) && project.site.values.length > 0;
  items.push(auditItem('site', 'Site', validSite ? 'confirmed' : 'action',
    validSite ? 'Site and elevation data present' : 'Site context not established',
    validSite ? `Elevation grid: ${project.site.n || '?'} × ${project.site.n || '?'} samples · ${project.site.showContours === false ? 'flat/contours off' : 'contours enabled'}.` : 'No validated site grid is attached to this project.',
    validSite ? 'Verify the location, survey datum and boundary before site-design reliance.' : 'Enter an address/GPS and build a site, or use the known-elevation flat-site fallback.'));

  items.push(auditItem('north', 'Orientation', project.northConfirmed ? 'confirmed' : 'review',
    project.northConfirmed ? 'North confirmed by the user' : 'North is not independently confirmed',
    `Current setting: ${Number(project.northDeg) || 0}° clockwise from the top of the plan.`,
    project.northConfirmed ? 'Recheck if the plan orientation changes.' : 'Confirm this setting against the source drawing, survey or on-site information before relying on solar statements.'));

  items.push(auditItem('elevations', 'Presentation', project.elevations?.length ? 'confirmed' : 'review',
    project.elevations?.length ? 'Elevation references imported' : 'No elevation references imported',
    `${project.elevations?.length || 0} elevation/section reference planes.`,
    project.elevations?.length ? 'Check scale and side assignment before facade decisions.' : 'Optional: import N/S/E/W elevations or sections to improve facade and massing review.'));

  const electrical = project.services?.electrical?.items?.length || 0;
  const drainage = project.services?.drainage?.items?.length || 0;
  items.push(auditItem('services', 'Coordination', electrical || drainage ? 'review' : 'review', 'Schematic services coordination',
    `${electrical} electrical symbols · ${drainage} drainage points.`,
    electrical || drainage ? 'Review generated routes and quantities with the relevant engineers; schematic presence is not approval.' : 'Add electrical/drainage concepts if required, then obtain professional coordination and sign-off.'));

  const parking = project.parking;
  items.push(auditItem('parking', 'Commercial', parking?.bays?.length ? 'review' : 'review',
    parking?.bays?.length ? 'Parking concept requires site checks' : 'Parking not currently modelled',
    parking?.bays?.length ? `${parking.field?.total || parking.bays.length} bays · ${parking.angle}° · ${parking.flow === 'two' ? 'two-way' : 'one-way'} · ${parking.side} side.` : 'No current parking layout. Generate one only if the brief requires it.',
    'Validate plot boundary, access, counts, accessible routes, levels, fire access and local parking requirements.'));

  const counts = {
    confirmed: items.filter(i => i.status === 'confirmed').length,
    action: items.filter(i => i.status === 'action').length,
    review: items.filter(i => i.status === 'review').length,
  };
  return { items, counts, total: items.length };
}

export const SCORE_PRIORITIES = {
  balanced: { fit: 0.35, efficiency: 0.35, circulation: 0.30, label: 'Balanced concept screening' },
  capacity: { fit: 0.60, efficiency: 0.20, circulation: 0.20, label: 'Target-count priority' },
  efficiency: { fit: 0.25, efficiency: 0.55, circulation: 0.20, label: 'Area-efficiency priority' },
  circulation: { fit: 0.25, efficiency: 0.20, circulation: 0.55, label: 'Circulation priority' },
};

function circulationIndex(angle, flow) {
  if (flow === 'one') return angle === 90 ? 0.72 : 0.96;
  return angle === 90 ? 0.90 : 0.76;
}

/** Generate and measure an actual option; side is deliberately excluded from the score. */
export function evaluateParking(project, params, priority = 'balanced') {
  const weights = SCORE_PRIORITIES[priority] || SCORE_PRIORITIES.balanced;
  const layout = autoParking(project, params);
  const total = layout.field.total;
  const target = Math.max(1, Number(params.target) || 30);
  const area = layout.field.W * layout.field.depth;
  const areaPerBay = total ? area / total : Infinity;
  const targetFit = total ? clamp(Math.min(total / target, target / total)) : 0;
  const landEfficiency = Number.isFinite(areaPerBay) ? clamp(34 / areaPerBay) : 0;
  const circulation = circulationIndex(layout.angle, layout.flow);
  const score = 100 * (weights.fit * targetFit + weights.efficiency * landEfficiency + weights.circulation * circulation);
  return {
    score: round(score),
    metrics: {
      total, target, area: round(area, 1), areaPerBay: round(areaPerBay, 2),
      targetFit: round(targetFit), landEfficiency: round(landEfficiency), circulation: round(circulation),
      accessible: layout.bays.filter(b => b.accessible).length,
      aisle: layout.field.aisle, modules: layout.field.modules,
    },
    layout,
  };
}

function mulberry32(seed) {
  return function () {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const pick = (rng, values) => values[Math.floor(rng() * values.length)];
const pickOther = (rng, values, current) => pick(rng, values.filter(v => v !== current));
const keyOf = p => `${p.angle}|${p.flow}|${p.side}|${p.target}`;
export const paramsLabel = p => `${p.angle}° · ${p.flow === 'two' ? 'two-way' : 'one-way'} · ${p.side} · target ${p.target}`;

function candidateFrom(champion, rng, strategy) {
  const candidate = { ...champion };
  const mutate = field => {
    if (field === 'angle') candidate.angle = pickOther(rng, [90, 60, 45], candidate.angle);
    else if (field === 'flow') candidate.flow = candidate.flow === 'two' ? 'one' : 'two';
    else candidate.side = pickOther(rng, ['N', 'S', 'E', 'W'], candidate.side);
  };
  if (strategy === 'mixed') {
    mutate(pick(rng, ['angle', 'flow', 'side']));
    mutate(pick(rng, ['angle', 'flow', 'side']));
  } else mutate(strategy);
  return candidate;
}

/**
 * Autoresearch-style bounded keep/discard loop with ShinkaEvolve-style variation/archive ideas.
 * Four sequential mutations per iteration; no model mutation and no claim of global optimality.
 */
export function runParkingStudy(project, options = {}) {
  const target = Math.round(clamp(Number(options.target) || 30, 4, 500));
  const iterations = Math.round(clamp(Number(options.iterations) || 6, 1, 12));
  const priority = SCORE_PRIORITIES[options.priority] ? options.priority : 'balanced';
  const seed = Math.round(clamp(Number(options.seed) || 20261210, 1, 999999999));
  const current = project.parking;
  const baseline = {
    angle: [90, 60, 45].includes(Number(current?.angle)) ? Number(current.angle) : 90,
    flow: current?.flow === 'one' ? 'one' : 'two',
    side: ['N', 'S', 'E', 'W'].includes(current?.side) ? current.side : 'S',
    target: current ? Math.round(clamp(Number(current.target) || current.field?.total || target, 4, 500)) : target,
  };
  const weights = SCORE_PRIORITIES[priority];
  const baselineResult = evaluateParking(project, baseline, priority);
  const history = [{
    id: 'E000', iteration: 0, strategy: 'baseline', params: baseline,
    score: baselineResult.score, metrics: baselineResult.metrics,
    decision: 'baseline', reason: 'Measured starting point; not applied or changed.',
  }];
  let best = history[0], serial = 0;
  const seen = new Set([keyOf(baseline)]);
  const rng = mulberry32(seed);
  const strategies = ['angle', 'flow', 'side', 'mixed'];

  for (let iteration = 1; iteration <= iterations; iteration++) {
    for (const strategy of strategies) {
      const params = candidateFrom(best.params, rng, strategy);
      const result = evaluateParking(project, params, priority);
      const duplicate = seen.has(keyOf(params));
      const improvement = round(result.score - best.score);
      let decision = 'discard', reason;
      if (duplicate) reason = 'Duplicate configuration; retained in the audit trail but not reconsidered.';
      else if (result.score > best.score) {
        decision = 'keep';
        reason = `New champion: +${improvement.toFixed(3)} screening points over ${best.id}.`;
      } else reason = `${improvement <= 0 ? 'No improvement' : 'Below champion'}: ${improvement.toFixed(3)} points versus ${best.id}.`;
      const row = {
        id: `E${String(++serial).padStart(3, '0')}`, iteration, strategy, params,
        score: result.score, metrics: result.metrics, decision, reason,
      };
      history.push(row);
      seen.add(keyOf(params));
      if (decision === 'keep') best = row;
    }
  }

  return {
    schema: 'archistudio-parking-study/v1', createdAt: new Date().toISOString(),
    target, iterations, priority, seed, weights,
    metricRule: '100 × (fit weight × target-fit + efficiency weight × min(1, 34 / m²-per-bay) + circulation weight × circulation index)',
    sideRule: 'N/S/E/W side is varied but not scored; site access, boundaries, levels and pedestrian/fire checks remain manual.',
    history, bestId: best.id, selectedId: best.id, applied: null,
  };
}

export function researchCandidate(run, id) {
  return run?.history?.find(row => row.id === (id || run.selectedId || run.bestId)) || null;
}

export function buildExperimentCSV(run) {
  if (!run) return '';
  const header = ['Experiment', 'Iteration', 'Strategy', 'Angle', 'Flow', 'Side', 'Target', 'Generated bays', 'Accessible bays', 'Field area m2', 'm2 per bay', 'Target fit', 'Area efficiency index', 'Circulation index', 'Score', 'Decision', 'Reason'];
  const rows = run.history.map(r => [r.id, r.iteration, r.strategy, r.params.angle, r.params.flow, r.params.side, r.params.target,
    r.metrics.total, r.metrics.accessible, r.metrics.area, r.metrics.areaPerBay, r.metrics.targetFit,
    r.metrics.landEfficiency, r.metrics.circulation, r.score, r.decision, r.reason]);
  return '﻿' + [header, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

export function buildResearchJSON(project, audit, run, notes = []) {
  const selected = researchCandidate(run);
  return {
    schema: 'archistudio-research/v1', generatedAt: new Date().toISOString(),
    projectName: clean(project.projectName) || 'Architectural Project', region: project.region || 'ZA',
    audit, study: run || null,
    selectedOption: selected ? {
      experiment: selected.id, params: selected.params, score: selected.score, metrics: selected.metrics,
      layout: autoParking(project, selected.params), status: 'schematic concept — professional and authority review required',
    } : null,
    knowledge: notes,
    privacy: 'This research export intentionally omits the source underlay, exact address and GPS coordinates.',
    limitations: RESEARCH_LIMITATIONS,
  };
}

function auditMarkdown(audit) {
  return audit.items.map(i => `| ${i.domain} | ${i.status.toUpperCase()} | ${i.title} | ${i.evidence} | ${i.next} |`).join('\n');
}
function experimentMarkdown(run) {
  if (!run) return 'No bounded parking study has been run.';
  return `Metric: ${run.metricRule}\n\n${run.sideRule}\n\n| ID | Iteration | Configuration | Bays | m²/bay | Score | Decision | Reason |\n|---|---:|---|---:|---:|---:|---|---|\n${run.history.map(r => `| ${r.id}${r.id === run.bestId ? ' ★' : ''} | ${r.iteration} | ${paramsLabel(r.params)} | ${r.metrics.total} | ${r.metrics.areaPerBay} | ${r.score.toFixed(3)} | ${r.decision.toUpperCase()} | ${r.reason} |`).join('\n')}`;
}

export function buildResearchReport(project, audit, run, notes = []) {
  const best = researchCandidate(run, run?.bestId);
  return `# Research & Evolution Report — ${clean(project.projectName) || 'Architectural Project'}

Generated: ${new Date().toISOString()}
Region: ${regionOf(project).name}

This is a local concept-design audit and option-screening record. It is not a statutory, engineering, BIM-compliance or optimality certificate.

## Evidence and assumption audit

Confirmed ${audit.counts.confirmed} · Action ${audit.counts.action} · Review ${audit.counts.review} · Total ${audit.total}

| Domain | Status | Check | Evidence | Next action |
|---|---|---|---|---|
${auditMarkdown(audit)}

## Bounded parking evolution

${best ? `Champion: **${best.id}** — ${paramsLabel(best.params)} · score ${best.score.toFixed(3)} · ${best.metrics.total} generated bays · ${best.metrics.areaPerBay} m²/bay. The champion is a screening result, not an approved layout.\n\n` : ''}${experimentMarkdown(run)}

## Shared project knowledge

${notes.length ? notes.map((n, i) => `${i + 1}. **${clean(n.role)}:** ${clean(n.text)}`).join('\n') : 'No user decisions, constraints or lessons have been added.'}

## Limitations

${RESEARCH_LIMITATIONS.map(x => `- ${x}`).join('\n')}

## Method inspiration

- karpathy/autoresearch — bounded experiments, one declared metric and keep/discard history.
- Human-Agent-Society/CORAL — shared knowledge and graded role packets, adapted here as a handoff rather than an agent runtime.
- SakanaAI/ShinkaEvolve — candidate variation, evaluation and an elite archive, adapted to deterministic local parking options.
- alex-hyperagent/hyperagent-public-skills — reusable role instructions and one-source consistency. Ideas only; repository licence unspecified.
- evo-design/evo — excluded: it is a biological genome model, not an architectural design-evolution framework.
`;
}

export const RESEARCH_ROLE_PACKETS = [
  {
    role: 'Researcher', grade: 'Evidence traceability',
    task: 'Resolve open evidence gaps, distinguish user facts from assumptions and identify the next smallest useful investigation.',
    deliverable: 'A sourced evidence register with unresolved items, privacy constraints and explicit stop conditions.',
    integration: 'Return findings to the shared project record; do not silently change geometry.',
  },
  {
    role: 'Architectural Designer', grade: 'Brief fit and spatial quality',
    task: 'Review actual rooms, openings, orientation and the selected option; propose only improvements that can be measured against the brief.',
    deliverable: 'A ranked concept recommendation with trade-offs, affected views and geometry-preserving presentation instructions.',
    integration: 'Apply changes only after user approval; keep all 2D, 3D, render and video outputs on the same source revision.',
  },
  {
    role: 'BIM Interop Specialist', grade: 'Verified exchange scope',
    task: 'Assess the next interoperability step using the actual project schema and available export/import evidence.',
    deliverable: 'An implementation spike with supported entities, unit/layer handling, failure cases and a round-trip test plan.',
    integration: 'Do not claim live Archicad/Revit MCP, native IFC or DWG until implemented and tested. Keep client files out of public repositories.',
  },
  {
    role: 'Reviewer', grade: 'Error detection and disclosure',
    task: 'Challenge dimensions, north, site assumptions, scores, professional-review limits and exported claims.',
    deliverable: 'A severity-ranked review with evidence, required corrections and a clear accepted/residual-risk decision.',
    integration: 'Block delivery of unsupported claims; record accepted concept limitations in the shared knowledge ledger.',
  },
];

/** A reusable, editable Kimi brief. Exact site details are opt-in. */
export function buildKimiHandoff(project, audit, run, notes = [], options = {}) {
  const best = researchCandidate(run, run?.bestId);
  const open = audit.items.filter(i => i.status !== 'confirmed');
  const site = project.site;
  const privateSite = options.includeSite && site
    ? `${clean(site.address) || 'Address not supplied'}; ${Number(site.lat).toFixed(7)}, ${Number(site.lon).toFixed(7)}`
    : site ? 'A site is attached, but exact address/GPS are intentionally omitted from this handoff.' : 'No site attached.';
  return `# KIMI ARCHITECTURAL RESEARCH HANDOFF — ${clean(project.projectName) || 'Architectural Project'}

You are continuing one architecture project from one shared source of truth. Work locally and preserve the original source files. Do not upload private plans, addresses, GPS, renders or exports without explicit user consent. Do not modify third-party repositories.

## Program / objective

Improve the current ArchiStudio project through bounded, evidence-led iterations. First resolve evidence gaps, then evaluate one measurable design slice at a time. Keep the current project unchanged until the user approves a specific recommendation.

- Region: ${regionOf(project).name}; retain worldwide region switching and South Africa-first defaults.
- Model inventory: ${(project.walls || []).length} walls · ${(project.doors || []).length} doors · ${(project.windows || []).length} windows · ${(project.rooms || []).length} named spaces.
- Materials: ${clean(project.matWalls)} walls / ${clean(project.matFloor)} floor.
- Site disclosure: ${privateSite}
- North: ${Number(project.northDeg) || 0}° clockwise from plan top; ${project.northConfirmed ? 'user confirmed' : 'NOT independently confirmed'}.
- Current parking experiment: ${best ? `${best.id}, ${paramsLabel(best.params)}, score ${best.score.toFixed(3)}, ${best.metrics.areaPerBay} m²/bay` : 'none run'}.

## Open evidence and assumptions

${open.length ? open.map(i => `- [${i.status.toUpperCase()}] ${i.title}: ${i.evidence} Next: ${i.next}`).join('\n') : '- No open audit items in the current automated checks; still perform professional review.'}

## Experiment contract

${run ? `- Declared metric: ${run.metricRule}\n- Weights: fit ${run.weights.fit}, area efficiency ${run.weights.efficiency}, circulation ${run.weights.circulation}.\n- Bounds: ${run.iterations} iterations × 4 sequential mutations; seed ${run.seed}; target ${run.target} bays.\n- Keep only a candidate that beats the current champion's score. Preserve every discard and duplicate in the ledger.\n- ${run.sideRule}` : '- No parking experiment supplied. Define one metric and a small bounded test before generating alternatives.'}

Never call a screening champion “optimal” or “code compliant”. Do not use the biological genome repository evo-design/evo for architectural evolution.

## Shared decisions, constraints and lessons

${notes.length ? notes.map(n => `- **${clean(n.role)}:** ${clean(n.text)}`).join('\n') : '- No user ledger entries yet. Ask for missing decisions rather than inventing them.'}

## Graded role packets — execute only when requested

${RESEARCH_ROLE_PACKETS.map((r, i) => `### ${i + 1}. ${r.role} — grade: ${r.grade}\n\nTask: ${r.task}\nDeliverable: ${r.deliverable}\nIntegration point: ${r.integration}`).join('\n\n')}

## Required response format

1. Restate the verified source revision and the single slice being investigated.
2. Separate confirmed facts, derived values, assumptions and missing inputs.
3. Declare the metric, bounds and keep/discard rule before any new experiment.
4. Return an experiment/decision ledger and the exact files or UI integration points affected.
5. Identify professional reviews and privacy checks still required.
6. Stop after the bounded slice; request user approval before applying model changes or expanding scope.
`;
}
