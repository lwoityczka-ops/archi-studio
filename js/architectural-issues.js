// Local administrative issue management, never a professional approval or source mutation.
import {SECTORS} from './precedent-catalog.js';
import {briefRows} from './precedent-intelligence.js';
import {normalizeProgramme} from './room-programme.js';
import {createProgrammeRows} from './space-reconciliation.js';
import {roomDataWorkspace,sheetReport} from './room-data-sheets.js';
import {validateSpaces,spaceSchedule,spaceStatus} from './bim-space-authoring.js';
import {buildCoordinationReport} from './space-coordination.js';
import {validLineage,stableIFCGuid} from './ifc-identity.js';
import {csvCell} from './ifc-schedule.js';
export const ISSUE_LIMITS=Object.freeze({issues:120,history:32,bytes:4*1024*1024,evidenceBytes:32*1024*1024});
export const ISSUE_DISCIPLINES=Object.freeze(['Architecture','Client','Structural','Civil','Mechanical','Electrical','Plumbing','Fire & life safety','Accessibility','Landscape','Interiors','ICT / security','Cost / procurement','Sustainability','Operations','Other']);
const kinds=['project','brief','room','sheet','requirement','occurrence','revision'];
const statuses=['open','in-progress','submitted','closed'];
const priorities=['low','normal','high','critical'];
const actions=['create','start','submit','close','reopen','rebind','reassign'];
const sectors=new Set(SECTORS.map(s=>s.id));
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const nameKey=x=>x.normalize('NFKC').toLowerCase().replace(/\s+/g,' ');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const bytes=x=>new TextEncoder().encode(JSON.stringify(x)).length;
function need(ok,label){if(!ok)throw Error('Invalid '+label);}
function str(x,max,label,empty=false){need(typeof x==='string'&&x.length<=max&&x.trim()===x&&(empty||x.length>0)&&!/[\u0000-\u001f\u007f\ufffe\uffff]/u.test(x)&&!/[\uD800-\uDFFF]/u.test(x),label);return x;}
const enumOf=(v,values,label)=>(need(values.includes(v),label),v);
const dateOK=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!Number.isNaN(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
export function localIssueDate(now=new Date()){return String(now.getFullYear()).padStart(4,'0')+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');}
const timestamp=x=>typeof x==='string'&&!Number.isNaN(Date.parse(x))&&new Date(x).toISOString()===x;
const evidence=x=>{need(plain(x)&&sha(x.sha256)&&Number.isInteger(x.bytes)&&x.bytes>0&&x.bytes<=ISSUE_LIMITS.evidenceBytes,'evidence fingerprint');const name=str(x.name,160,'evidence file name');need(!/[\\/]/.test(name)&&name!=='.'&&name!=='..','evidence basename');return {name,bytes:x.bytes,sha256:x.sha256};};
const sameEvidence=(a,b)=>a&&b&&a.sha256===b.sha256&&a.bytes===b.bytes;
const person=x=>str(x,100,'named actor');
function source(x){need(plain(x)&&sha(x.sha256),'source fingerprint');const kind=enumOf(x.kind,kinds,'source kind'),key=str(x.key,420,'source key');need(kind==='project'?key==='project':key.startsWith(({requirement:'req',occurrence:'space'}[kind]??kind)+':'),'source key kind');return {key,kind,title:str(x.title,300,'source title'),sha256:x.sha256};}
const resolution=x=>{need(plain(x),'resolution');return {actor:person(x.actor),note:str(x.note,600,'evidence note'),evidence:evidence(x.evidence)};};
export const blankIssues=()=>({version:1,lineage:null,next:1,issues:[]});
function event(x){need(plain(x)&&timestamp(x.at),'history event');return {action:enumOf(x.action,actions,'history action'),at:x.at,actor:person(x.actor),note:str(x.note,600,'history note'),status:enumOf(x.status,statuses,'history status'),owner:person(x.owner),source:source(x.source),evidence:x.evidence===null?null:evidence(x.evidence)};}
const actionStatus={create:'open',start:'in-progress',submit:'submitted',close:'closed',reopen:'open',rebind:'open',reassign:'open'};
export function validateIssueRegister(raw){
 if(raw===undefined||raw===null)return blankIssues();
 need(plain(raw)&&raw.version===1&&Array.isArray(raw.issues)&&raw.issues.length<=ISSUE_LIMITS.issues&&Number.isSafeInteger(raw.next)&&raw.next>=1&&raw.next<=1e9&&(raw.lineage===null||validLineage(raw.lineage)),'issue register');
 need(bytes(raw)<=ISSUE_LIMITS.bytes,'issue register storage budget');
 const ids=new Set(),unique=new Set();
 const issues=raw.issues.map(x=>{
  need(plain(x)&&Number.isSafeInteger(x.id)&&x.id>0&&x.id<raw.next&&!ids.has(x.id)&&sectors.has(x.sector),'issue identity');ids.add(x.id);
  const s=source(x.source),title=str(x.title,160,'issue title'),discipline=enumOf(x.discipline,ISSUE_DISCIPLINES,'discipline'),owner=person(x.owner),status=enumOf(x.status,statuses,'issue status');
  const dupe=JSON.stringify([x.sector,s.key,discipline,s.key==='project'?nameKey(title):'']);need(!unique.has(dupe),'duplicate issue source and discipline');unique.add(dupe);
  need(x.due===null||dateOK(x.due),'due date');
  need(Array.isArray(x.history)&&x.history.length>=1&&x.history.length<=ISSUE_LIMITS.history,'issue history');
  const history=x.history.map(event),last=history.at(-1);
  need(history[0].action==='create'&&history.every((h,i)=>actionStatus[h.action]===h.status&&(!i||h.at>=history[i-1].at)&&(['submit','close'].includes(h.action)===!!h.evidence))&&last.status===status&&same(last.source,s)&&last.owner===owner,'history consistency');
  for(let n=1;n<history.length;n++){
   const a=history[n-1],b=history[n];
   need(b.action!=='create'&&(b.action==='rebind'||same(b.source,a.source))&&(b.action==='reassign'||b.owner===a.owner),'history source or ownership transition');
   if(b.action==='start')need(a.status==='open'&&nameKey(b.actor)===nameKey(b.owner),'history start');
   if(b.action==='submit')need(['open','in-progress'].includes(a.status)&&nameKey(b.actor)===nameKey(b.owner),'history submission');
   if(b.action==='close')need(a.action==='submit'&&nameKey(b.actor)!==nameKey(b.owner)&&sameEvidence(a.evidence,b.evidence),'history reviewer');
  }
  const submitted=x.resolution===null?null:resolution(x.resolution),review=x.review===null?null:resolution(x.review);
  need(!!submitted===['submitted','closed'].includes(status)&&!!review===(status==='closed'),'resolution state');
  if(submitted){need(nameKey(submitted.actor)===nameKey(owner),'submitter ownership');const h=history[status==='closed'?history.length-2:history.length-1];need(h?.action==='submit'&&h.actor===submitted.actor&&h.note===submitted.note&&same(h.evidence,submitted.evidence)&&same(h.source,s),'submission history');}
  if(review)need(nameKey(review.actor)!==nameKey(owner)&&sameEvidence(review.evidence,submitted.evidence)&&last.actor===review.actor&&last.note===review.note&&same(last.evidence,review.evidence),'reviewer evidence');
  return {id:x.id,sector:x.sector,title,discipline,priority:enumOf(x.priority,priorities,'priority'),owner,due:x.due,source:s,status,resolution:submitted,review,history};
 });
 need(issues.length===0||validLineage(raw.lineage),'register lineage');
 return {version:1,lineage:raw.lineage,next:raw.next,issues};
}
export function issueSources(p){
 const sector=normalizeProgramme(p.roomProgramme).sector,lineage=p.ifcLineage;
 need(validLineage(lineage),'project lineage');
 const candidates=[],coverage={occurrence:'empty',revision:'unavailable',sheets:'current'};
 const add=(key,kind,title,status,actionable,binding,extra={})=>candidates.push({key,kind,title:String(title).slice(0,300),status,actionable,binding,...extra});
 add('project','project','Project-wide coordination','manual',false,{name:String(p.projectName??'').slice(0,120)});
 for(const r of briefRows(p.clientBrief,sector))add('brief:'+r.id,'brief',r.title,r.decision.status,['open','required'].includes(r.decision.status),r);
 const rooms=createProgrammeRows(p.roomProgramme,sector,p.clientBrief).rooms,sheets=roomDataWorkspace(p.roomDataSheets,sector).sheets;
 const roomBindings={};
 for(const r of rooms){
  add('room:'+r.id,'room',r.name,'programme',r.count===null||r.plannedArea===null||!r.sourceReviewed,r);
  const sh=sheets.find(s=>s.id===r.id);
  if(!sh){add('sheet:'+r.id,'sheet',r.name+' — missing room data sheet','missing',true,r);continue;}
  const d=sheetReport(p.roomDataSheets,p.roomProgramme,p.clientBrief,sector,r.id);
  roomBindings[r.id]={room:r,snapshot:d.snapshot,sourceStatus:d.sourceStatus,sourceReviewed:d.sourceReviewed,revision:d.revision};
  add('sheet:'+r.id,'sheet',r.name+' — room data sheet',d.sourceStatus,d.sourceStatus!=='current'||!d.sourceReviewed,{...roomBindings[r.id],bimEvidence:d.bimEvidence});
  for(const item of d.items.filter(i=>i.active))add('req:'+r.id+':'+item.id,'requirement',r.name+' — '+item.title,item.effectiveStatus,['open','required','review-required'].includes(item.effectiveStatus),item,{roomId:r.id,discipline:item.discipline});
 }
 let shell=null,coord=null;
 try{coord=buildCoordinationReport(p);}catch{}
 const st=spaceStatus(p,p.bimSpaces);
 coverage.occurrence=st;
 if(['current','review'].includes(st)){
  shell=validateSpaces(p,p.bimSpaces).source;
  for(const r of spaceSchedule(p,p.bimSpaces)){
   const guid=stableIFCGuid(lineage,10,r.id),mapping=coord?.spaces.find(s=>s.guid===guid)??null;
   add('space:'+guid,'occurrence',r.code+' — '+r.name,mapping?.decision??(r.reviewed?'reviewed':'unreviewed'),!r.reviewed||!mapping||['unreviewed','stale'].includes(mapping.decision),{space:r,mapping,revision:coord?.revisionLabel??null,scopeReady:coord?.scopeReady??null,scopeNote:coord?.scopeNote??null,room: mapping?.roomId?rooms.find(x=>x.id===mapping.roomId)??null:null});
  }
 }
 if(coord?.revision){coverage.revision='current';for(const r of coord.revision.spaces)add('revision:space:'+r.guid,'revision',(r.after??r.before).name+' — '+r.kind,r.kind,true,{baseline:coord.revision.label,revision:coord.revisionLabel,scope:coord.scopeReady,change:r});
  for(const r of coord.revision.rooms)add('revision:room:'+r.id,'revision',(r.after??r.before).name+' — '+r.kind,r.kind,true,{baseline:coord.revision.label,revision:coord.revisionLabel,scope:coord.scopeReady,change:r});}
 return {sector,lineage,coverage,shell,roomBindings,candidates};
}
async function digest(data){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('');}
export async function fingerprintIssueSource(s,c){return digest(new TextEncoder().encode(JSON.stringify([s.lineage,s.sector,c.key,c.binding,c.roomId?s.roomBindings[c.roomId]:null,['occurrence','revision'].includes(c.kind)?s.shell:null])));}
async function bind(s,c){return source({key:c.key,kind:c.kind,title:c.title,sha256:await fingerprintIssueSource(s,c)});}
async function sourceState(s,reg,i){
 if(reg.lineage!==s.lineage)return 'foreign';
 if(i.sector!==s.sector)return 'inactive-sector';
 const c=s.candidates.find(c=>c.key===i.source.key);
 if(!c)return i.source.kind==='occurrence'&&['stale','blocked'].includes(s.coverage.occurrence)||i.source.kind==='revision'&&s.coverage.revision!=='current'?'unavailable':'missing';
 return await fingerprintIssueSource(s,c)===i.source.sha256?'current':'changed';
}
function append(i,action,actor,note,now,ev=null){if(i.history.length>=ISSUE_LIMITS.history)throw Error('Issue history limit reached; retain this record and create a separately scoped follow-up issue.');i.history.push({action,at:now.toISOString(),actor,note,status:i.status,owner:i.owner,source:{...i.source},evidence:ev});}
export async function hashIssueEvidence(blob,name){
 need(blob instanceof Blob&&blob.size>0&&blob.size<=ISSUE_LIMITS.evidenceBytes,'nonempty local evidence file up to 32 MiB');
 return evidence({name,bytes:blob.size,sha256:await digest(await blob.arrayBuffer())});
}
export async function createArchitectureIssue(p,raw,key,fields,now=new Date()){
 const reg=validateIssueRegister(raw),s=issueSources(p),c=s.candidates.find(c=>c.key===key);
 if(reg.lineage&&reg.lineage!==s.lineage)throw Error('Foreign project register; save the original before explicitly clearing it.');
 need(c,'current source');need(reg.issues.length<ISSUE_LIMITS.issues&&reg.next<1e9,'issue count limit');
 const i={id:reg.next++,sector:s.sector,title:str(fields.title,160,'issue title'),discipline:enumOf(fields.discipline,ISSUE_DISCIPLINES,'discipline'),priority:enumOf(fields.priority,priorities,'priority'),owner:person(fields.owner),due:fields.due||null,source:await bind(s,c),status:'open',resolution:null,review:null,history:[]};
 append(i,'create',person(fields.actor),'Issue created',now);reg.lineage=s.lineage;reg.issues.push(i);return validateIssueRegister(reg);
}
export async function transitionIssue(p,raw,id,action,details,now=new Date()){
 const reg=validateIssueRegister(raw),s=issueSources(p),i=reg.issues.find(x=>x.id===id);
 need(i,'issue');enumOf(action,actions.slice(1),'action');
 const actor=person(details.actor),note=str(details.note,600,'action reason or evidence note'),state=await sourceState(s,reg,i);
 if(['foreign','inactive-sector'].includes(state))throw Error('Source belongs to another project lineage or programme sector.');
 if(!['rebind','reopen','reassign'].includes(action)&&state!=='current')throw Error('Source changed or unavailable; explicitly rebind for a new review.');
 let ev=null;
 if(action==='start'){need(i.status==='open'&&nameKey(actor)===nameKey(i.owner),'start by assigned owner');i.status='in-progress';}
 else if(action==='submit'){need(['open','in-progress'].includes(i.status)&&nameKey(actor)===nameKey(i.owner),'submission by assigned owner');ev=evidence(details.evidence);i.status='submitted';i.resolution={actor,note,evidence:ev};}
 else if(action==='close'){
  need(i.status==='submitted','submitted issue');if(nameKey(actor)===nameKey(i.owner)||nameKey(actor)===nameKey(i.resolution.actor))throw Error('A separately named reviewer is required.');
  ev=evidence(details.evidence);if(!sameEvidence(ev,i.resolution.evidence))throw Error('Reselected file bytes do not match submitted evidence.');
  i.review={actor,note,evidence:ev};i.status='closed';
 }else{
  if(action==='rebind'){const c=s.candidates.find(c=>c.key===details.key);need(c,'current rebind source');i.source=await bind(s,c);}
  if(action==='reassign')i.owner=person(details.owner);
  i.status='open';i.resolution=null;i.review=null;
 }
 append(i,action,actor,note,now,ev);return validateIssueRegister(reg);
}
export async function buildIssueReport(p,raw=p.architecturalIssues,today=localIssueDate()){
 need(dateOK(today),'report date');const reg=validateIssueRegister(raw),s=issueSources(p);
 const issues=await Promise.all(reg.issues.map(async i=>{const state=await sourceState(s,reg,i),effectiveStatus=state==='current'?i.status:'review-required';return {...i,sourceState:state,effectiveStatus,overdue:effectiveStatus!=='closed'&&i.due!==null&&i.due<today};}));
 const tracked=new Set(issues.filter(i=>i.sourceState==='current').map(i=>i.source.key));
 const untracked=s.candidates.filter(c=>c.actionable&&!tracked.has(c.key)).map(({key,kind,title,status,discipline})=>({key,kind,title,status,discipline:discipline??null}));
 const counts=Object.fromEntries([...statuses,'review-required','overdue'].map(k=>[k,issues.filter(i=>k==='overdue'?i.overdue:i.effectiveStatus===k).length]));
 return {format:'archistudio-architectural-issues',version:1,sector:s.sector,lineage:s.lineage,registerLineage:reg.lineage,today,coverage:s.coverage,counts,issues,untracked,pendingSources:s.candidates.filter(c=>c.actionable).length,limits:'Local named administrative records, not authenticated signatures, independent engineering review, statutory compliance or requirement approval. File hashes identify selected bytes only; evidence files are not stored. Untracked sources are discovery prompts, not an exhaustive risk list.'};
}
export function issueRegisterCSV(r){return [['Issue ID','Sector','Title','Discipline','Priority','Owner','Due','Recorded status','Effective status','Source state','Source key','Source title','Source SHA-256','Overdue','Submitter','Submission note','Evidence filename','Evidence bytes','Evidence SHA-256','Reviewer','Review note','History events'],...r.issues.map(i=>[i.id,i.sector,i.title,i.discipline,i.priority,i.owner,i.due,i.status,i.effectiveStatus,i.sourceState,i.source.key,i.source.title,i.source.sha256,i.overdue?'Yes':'No',i.resolution?.actor,i.resolution?.note,i.resolution?.evidence.name,i.resolution?.evidence.bytes,i.resolution?.evidence.sha256,i.review?.actor,i.review?.note,i.history.length])].map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';}
