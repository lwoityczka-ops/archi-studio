// Deterministic, local project skill index. Does not execute skills, sources,
// network requests, external processes, or mutate a project.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const defaultRoot = new URL('../', import.meta.url);
const manifestPath = '.agents/skills/archistudio-skill-belt/routes.json';
const norm = value => String(value ?? '').toLowerCase().trim().replace(/\s+/g, ' ');
const safeRel = value => typeof value==='string' && value.length>0 &&
  !value.startsWith('/') && !/[:%\\\0?#]/.test(value) && !value.split('/').some(part=>part==='..'||part===''||part==='.');
const unique = values => new Set(values).size===values.length;

export function loadBelt(root=defaultRoot){
  return JSON.parse(readFileSync(new URL(manifestPath,root),'utf8'));
}

export function validateBelt(belt,root=defaultRoot){
  const problems=[];
  if(belt?.version!==1||!Array.isArray(belt.lanes)||!Array.isArray(belt.sources)||!Array.isArray(belt.features)) return ['invalid belt schema'];
  if([...belt.lanes,...belt.sources,...belt.features].some(v=>!v||typeof v!=='object'||Array.isArray(v)))return ['invalid belt schema'];
  const laneIds=belt.lanes.map(l=>l?.id);
  const sourceIds=belt.sources.map(s=>s?.id);
  if(!unique(laneIds)||laneIds.some(id=>typeof id!=='string'||!/^[a-z][a-z0-9-]*$/.test(id)))problems.push('invalid or duplicate lane IDs');
  if(!unique(sourceIds)||sourceIds.some(id=>typeof id!=='string'||!/^S\d{2}$/.test(id)))problems.push('invalid or duplicate source IDs');
  if(!laneIds.includes('production')) problems.push('missing production lane');
  const allModules=new Set(), aliases=new Set(), chapters=new Set();
  const scripts=JSON.parse(readFileSync(new URL('package.json',root),'utf8')).scripts;
  for(const lane of belt.lanes){
    if(!lane||!['files','aliases','skills','tests','requires','sources','acceptance','future'].every(k=>Array.isArray(lane[k]))){
      problems.push('invalid lane fields');continue;
    }
    if(!lane.title||!lane.current||!lane.boundary||!lane.decision||lane.acceptance.length<3||lane.future.length<1)problems.push(`incomplete lane: ${lane.id}`);
    if(chapters.has(lane.chapter))problems.push(`duplicate chapter: ${lane.chapter}`);chapters.add(lane.chapter);
    if(!safeRel(lane.chapter)||!lane.chapter.startsWith('.agents/skills/archistudio-skill-belt/chapters/')||!existsSync(new URL(lane.chapter,root)))problems.push(`missing/invalid chapter: ${lane.chapter}`);
    for(const a of lane.aliases){
      const n=norm(a);if(!n||aliases.has(n))problems.push(`invalid or duplicate alias: ${a}`);aliases.add(n);
    }
    for(const f of lane.files){
      if(!safeRel(f)||!existsSync(new URL(f,root)))problems.push(`missing file: ${f}`);
      else if(f.startsWith('js/'))allModules.add(f);
    }
    for(const id of lane.requires){if(!laneIds.includes(id))problems.push(`unknown lane: ${id}`);}
    for(const id of lane.sources){if(!sourceIds.includes(id))problems.push(`unknown source: ${id}`);}
    for(const id of lane.skills){
      if(typeof id!=='string'||!/^[a-z][a-z0-9-]*$/.test(id)||!existsSync(new URL('.agents/skills/'+id+'/SKILL.md',root)))problems.push(`missing skill: ${id}`);
    }
    for(const cmd of lane.tests)if(!Object.hasOwn(scripts,cmd))problems.push(`missing test script: ${cmd}`);
  }
  for(const source of belt.sources){
    if(!source.title||!source.application||typeof source.url!=='string'||!source.url.startsWith('https://'))problems.push(`invalid source: ${source.id}`);
  }
  for(const f of readdirSync(new URL('js/',root)).filter(f=>f.endsWith('.js'))){
    const path='js/'+f;if(!allModules.has(path))problems.push(`uncovered: ${path}`);
  }
  const controls=[...readFileSync(new URL('index.html',root),'utf8').matchAll(/<(?:button|select)\b[^>]*\bid\s*=\s*["']([^"']+)["']/gi)].map(m=>m[1]);
  const seenControls=new Set(),featureIds=new Set();
  for(const f of belt.features){
    if(!f?.id||featureIds.has(f.id)||!f.title||!Array.isArray(f.controls)||!f.controls.length||!Array.isArray(f.lanes)||!f.lanes.length){
      problems.push('invalid or duplicate feature');continue;
    }
    featureIds.add(f.id);
    for(const id of f.lanes)if(!laneIds.includes(id))problems.push('unknown lane: '+id);
    for(const c of f.controls){
      if(seenControls.has(c))problems.push('duplicate control: '+c);seenControls.add(c);
      if(!controls.includes(c))problems.push('unknown control: '+c);
    }
  }
  for(const c of controls)if(!seenControls.has(c))problems.push('uncovered control: '+c);
  // Reject cycles explicitly so a route cannot hide a recursive requirement.
  const byId=new Map(belt.lanes.map(l=>[l.id,l]));
  const done=new Set(), visiting=new Set();
  function visit(id){
    if(visiting.has(id)){problems.push(`cycle in requirements: ${id}`);return;}
    if(done.has(id)||!byId.has(id))return;
    visiting.add(id);for(const next of Array.isArray(byId.get(id).requires)?byId.get(id).requires:[])visit(next);
    visiting.delete(id);done.add(id);
  }
  for(const id of laneIds)visit(id);
  return problems;
}

/** Exact curated topic alias or module path. Unknown inputs are never guessed. */
export function resolveBelt(belt,{topic,module,control}={}){
  if([topic,module,control].filter(v=>v!==undefined).length!==1)return [];
  const direct=topic!==undefined
    ?belt.lanes.filter(l=>norm(l.id)===norm(topic)||l.aliases.some(a=>norm(a)===norm(topic)))
    :module!==undefined
      ?belt.lanes.filter(l=>l.files.includes(module))
      :belt.lanes.filter(l=>belt.features.some(f=>f.controls.includes(control)&&f.lanes.includes(l.id)));
  if(!direct.length)return [];
  const found=new Set(),byId=new Map(belt.lanes.map(l=>[l.id,l]));
  function add(id){
    if(found.has(id)||!byId.has(id))return;
    found.add(id);for(const required of byId.get(id).requires)add(required);
  }
  direct.forEach(l=>add(l.id));add('production');
  return belt.lanes.filter(l=>found.has(l.id));
}

function main(args){
  const belt=loadBelt(),issues=validateBelt(belt);
  if(issues.length){console.error(issues.join('\n'));return 1;}
  if(args.length===1&&args[0]==='--list'){
    for(const l of belt.lanes)console.log(`${l.id}: ${l.title}\n  topics: ${l.aliases.join(', ')}`);
    console.log(`\n${belt.lanes.length} lanes, ${belt.sources.length} source references, ${belt.features.length} feature groups`);return 0;
  }
  if(!args.length||args.length%2){console.error('Use --list or one or more --topic "alias" / --module js/file.js / --control controlId.');return 2;}
  const chosen=new Set();
  for(let i=0;i<args.length;i+=2){
    const opt=args[i],value=args[i+1];
    if(!['--topic','--module','--control'].includes(opt)){console.error('Invalid route option: '+opt);return 2;}
    const selected=resolveBelt(belt,opt==='--topic'?{topic:value}:opt==='--module'?{module:value}:{control:value});
    if(!selected.length){console.error('No matching skill-belt route: '+value+'; use --list or audit a new capability.');return 2;}
    selected.forEach(l=>chosen.add(l.id));
  }
  for(const l of belt.lanes.filter(l=>chosen.has(l.id))){
    console.log(`\n${l.id}: ${l.title}\n  read: ${l.chapter}\n  specialists: ${l.skills.join(', ')}\n  current: ${l.current}\n  boundary: ${l.boundary}\n  test hooks: ${l.tests.join(', ')}`);
  }
  return 0;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)process.exitCode=main(process.argv.slice(2));
