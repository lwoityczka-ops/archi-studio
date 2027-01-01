import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync,readdirSync,existsSync } from 'node:fs';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { loadBelt, resolveBelt, validateBelt } from './archistudio-skill-belt.mjs';

const root=new URL('../',import.meta.url);
const read=rel=>readFileSync(new URL(rel,root),'utf8');
const manifest=loadBelt(root);
const ids=selection=>selection.map(lane=>lane.id);
const pkg=JSON.parse(read('package.json'));

test('belt covers every current application JS module and its lane contracts',()=>{
  assert.deepEqual(validateBelt(manifest,root),[]);
  const modules=readdirSync(new URL('js/',root)).filter(n=>n.endsWith('.js')).map(n=>'js/'+n).sort();
  const catalogued=[...new Set(manifest.lanes.flatMap(l=>l.files.filter(n=>n.startsWith('js/'))))].sort();
  assert.deepEqual(catalogued,modules);
  assert.ok(manifest.lanes.length>=12,'missing engineering lanes');
  assert.ok(manifest.lanes.every(l=>l.current&&l.boundary&&l.acceptance.length>=3&&l.future.length>=1));
});
test('cross-cutting topics choose domain and production/safety validation lanes',()=>{
  for(const [topic,expected] of [
    ['photorealistic rendering',['rendering','production']],
    ['textured GLB',['rendering','production']],
    ['GPU performance validation',['rendering','production']],
    ['scene studio',['rendering','production']],
    ['cinematic walkthrough',['media-ai','production']],
    ['north and terrain',['site-solar','production']],
    ['parking optimisation',['parking','research','production']],
    ['native cad curves',['cad-authoring','production']],
    ['clash coordination',['coordination','bim-exchange','production']],
    ['video package',['media-ai','rendering','production']],
    ['scaled pdf',['documentation','cad-authoring','production']],
    ['voice brief',['concept-planning','production']],
    ['schematic electrical and drainage',['building-services','production']],
    ['published quantities',['bim-intelligence','production']],
    ['raster revision',['revision-review','production']]
  ]) for (const id of expected) assert.ok(ids(resolveBelt(manifest,{topic})).includes(id),`${topic} missing ${id}`);
});
test('module routing reuses existing project skills and no guessed route',()=>{
  const selection=resolveBelt(manifest,{module:'js/ifc-clash-geometry.js'});
  assert.ok(ids(selection).includes('coordination'));
  assert.ok(ids(selection).includes('bim-exchange'));
  assert.ok(selection.some(l=>l.skills.includes('openbim-exchange')));
  assert.deepEqual(resolveBelt(manifest,{module:'js/nonexistent.js'}),[]);
  assert.deepEqual(resolveBelt(manifest,{topic:'unrecognized'}),[]);
});
test('validation rejects uncovered modules, unknown dependencies and missing paths',()=>{
  const copy=structuredClone(manifest);
  copy.lanes.forEach(l=>l.files=l.files.filter(f=>f!=='js/solar.js'));
  copy.lanes[0].requires.push('not-a-lane');
  copy.lanes[0].files.push('js/not-real.js');
  const issues=validateBelt(copy,root).join('\n');
  assert.match(issues,/uncovered: js\/solar.js/);
  assert.match(issues,/unknown lane: not-a-lane/);
  assert.match(issues,/missing file: js\/not-real.js/);
});
test('lane chapters, source evidence, linked skill files and test commands exist',()=>{
  for (const l of manifest.lanes) {
    assert.ok(existsSync(new URL(l.chapter,root)),l.chapter);
    for(const s of l.skills) assert.ok(existsSync(new URL('.agents/skills/'+s+'/SKILL.md',root)),s);
    for(const cmd of l.tests) assert.ok(Object.hasOwn(pkg.scripts,cmd),cmd);
  }
  const source=read('docs/archistudio-skill-belt/research-notes.md');
  const fingerprint=createHash('sha256').update(source).digest('hex');
  assert.ok(read('.agents/skills/archistudio-skill-belt/sources.md').includes(fingerprint));
});
test('CLI lists route and refuses unknown input visibly',()=>{
  const good=spawnSync(process.execPath,['scripts/archistudio-skill-belt.mjs','--topic','photorealistic rendering'],{cwd:root,encoding:'utf8'});
  assert.equal(good.status,0,good.stderr);assert.match(good.stdout,/rendering/);assert.match(good.stdout,/production/);
  const bad=spawnSync(process.execPath,['scripts/archistudio-skill-belt.mjs','--topic','unrecognized'],{cwd:root,encoding:'utf8'});
  assert.notEqual(bad.status,0);assert.match(bad.stderr,/No matching/);
});
test('every static named button and select has a functional route',()=>{
  const html=read('index.html');
  const controls=[...html.matchAll(/<(?:button|select)\b[^>]*\bid\s*=\s*"([^"]+)"/gi)].map(m=>m[1]).sort();
  const mapped=manifest.features.flatMap(f=>f.controls).sort();
  assert.deepEqual(mapped,controls);
  for(const [control,expected] of [
    ['btnShotHQ','rendering'],['btnExportTexturedGLB','documentation'],['btnVisualSceneOpen','rendering'],['btnVisualSceneExport','documentation'],['ifcLighting','rendering'],['ifcFinish','rendering'],
    ['btnPrecedentOpen','research'],['btnPrecedentCSV','bim-intelligence'],['btnAutoElec','building-services'],['btnFlatSite','site-solar'],['btnIFCClashRun','coordination'],
    ['btnVideoSRT','media-ai'],['sheetPlanScale','documentation'],['btnMic','concept-planning']
  ]) assert.ok(ids(resolveBelt(manifest,{control})).includes(expected),control);
  assert.deepEqual(resolveBelt(manifest,{control:'unknown-control'}),[]);
});
test('repository instructions route future contributors to the belt',()=>{
  const instructions=read('AGENTS.md');
  assert.match(instructions,/\.agents\/skills\/archistudio-skill-belt\/SKILL\.md/);
  assert.match(instructions,/npm run skill:belt/);
  assert.match(instructions,/npm test/);
  assert.match(instructions,/Spec Kit/);
  assert.match(instructions,/no new dependency/i);
});

test('manifest corruption fails closed for cycles, unsafe paths and inconsistent references',()=>{
  const copy=structuredClone(manifest);
  const lane=copy.lanes[0];
  lane.requires.push(lane.id);
  lane.files.push('https:outside.js');
  lane.sources.push('S99');
  copy.features[1].controls.push(copy.features[0].controls[0]);
  const issues=validateBelt(copy,root).join('\n');
  assert.match(issues,/cycle in requirements/);
  assert.match(issues,/missing file: https:outside.js/);
  assert.match(issues,/unknown source: S99/);
  assert.match(issues,/duplicate control/);
  copy.lanes[0]=null;
  assert.deepEqual(validateBelt(copy,root),['invalid belt schema']);
});

test('room programme routes every new concept, research and BIM evidence lane',()=>{
 const selection=resolveBelt(manifest,{control:'btnProgrammeOpen'});
 for(const id of ['concept-planning','research','bim-intelligence','production'])assert.ok(ids(selection).includes(id),id);
 assert.ok(selection.some(l=>l.skills.includes('architectural-room-programme')));
 assert.ok(ids(resolveBelt(manifest,{topic:'adjacency diagram'})).includes('concept-planning'));
});

test('space reconciliation routes planning and BIM exchange/intelligence lanes',()=>{
 const selection=resolveBelt(manifest,{control:'btnSpaceReconOpen'});
 for(const id of ['concept-planning','bim-intelligence','bim-exchange','production'])assert.ok(ids(selection).includes(id),id);
 assert.ok(selection.some(l=>l.skills.includes('bim-space-reconciliation')));
 assert.ok(ids(resolveBelt(manifest,{topic:'space reconciliation'})).includes('bim-intelligence'));
});

test('room data sheets route multidisciplinary planning, services, evidence and documentation lanes',()=>{
 const selection=resolveBelt(manifest,{control:'btnRoomDataOpen'});
 for(const id of ['concept-planning','building-services','bim-intelligence','documentation','research','production'])assert.ok(ids(selection).includes(id),id);
 assert.ok(selection.some(l=>l.skills.includes('intelligent-room-data-sheets')));
 assert.ok(ids(resolveBelt(manifest,{topic:'room data sheets'})).includes('concept-planning'));
});

test('multidisciplinary issue register routes all responsible specialist lanes',()=>{
 const selection=ids(resolveBelt(manifest,{module:'js/architectural-issues.js'}));
 for(const id of ['concept-planning','building-services','bim-intelligence','revision-review','coordination','documentation','research','production'])assert.ok(selection.includes(id),id);
 assert.ok(ids(resolveBelt(manifest,{control:'btnArchIssuesOpen'})).includes('coordination'));
});

test('document coordination routes drawing, BIM, specification, discipline and QA workflows',()=>{
 const selection=ids(resolveBelt(manifest,{module:'js/document-coordination.js'}));
 for(const id of ['cad-authoring','concept-planning','building-services','bim-intelligence','revision-review','coordination','documentation','research','production'])assert.ok(selection.includes(id),id);
 assert.ok(ids(resolveBelt(manifest,{control:'btnDocumentCoordOpen'})).includes('documentation'));
});
