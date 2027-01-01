// Explicit local document control. File bytes remain external; no document parser or approval.
import {SECTORS} from './precedent-catalog.js';
import {validLineage} from './ifc-identity.js';
import {issueSources,validateIssueRegister,fingerprintIssueSource,hashIssueEvidence,ISSUE_DISCIPLINES} from './architectural-issues.js';
import {sourceSnapshot,validateVisualScene,sceneSourceStatus,WALL_FINISHES,FLOOR_FINISHES} from './visual-scene.js';
import {csvCell} from './ifc-schedule.js';
export const DOCUMENT_LIMITS=Object.freeze({documents:90,revisions:16,links:300,history:16,bytes:5*1024*1024,fileBytes:32*1024*1024});
export const DOCUMENT_KINDS=Object.freeze(['Drawing','Specification','Material schedule','Specialist deliverable','Model exchange','Report']);
const sectors=new Set(SECTORS.map(s=>s.id)),sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),key=x=>x.normalize('NFKC').toLowerCase().replace(/\s+/g,' ');
const need=(pass,name)=>{if(!pass)throw Error('Invalid '+name);};
function str(x,max,label){need(typeof x==='string'&&x.length>0&&x.length<=max&&x.trim()===x&&!/[\u0000-\u001f\u007f\ufffe\uffff\uD800-\uDFFF]/u.test(x),label);return x;}
function choice(x,values,label){need(values.includes(x),label);return x;}
function id(x,label='ID'){need(Number.isSafeInteger(x)&&x>=1&&x<1e9,label);return x;}
function at(x){need(typeof x==='string'&&!Number.isNaN(Date.parse(x))&&new Date(x).toISOString()===x,'timestamp');return x;}
const person=x=>str(x,100,'named actor'),note=x=>str(x,600,'reason / review note');
const shortCode=(x,label)=>str(x,48,label);
function fileMeta(x){need(plain(x)&&sha(x.sha256)&&Number.isInteger(x.bytes)&&x.bytes>0&&x.bytes<=DOCUMENT_LIMITS.fileBytes,'file fingerprint');const name=str(x.name,160,'filename');need(!/[\\/]/.test(name)&&name!=='.'&&name!=='..','filename basename');return {name,bytes:x.bytes,sha256:x.sha256};}
function exact(a,b){return a.bytes===b.bytes&&a.sha256===b.sha256;}
function target(x){need(plain(x)&&sha(x.sha256),'target fingerprint');const k=str(x.key,450,'target key');need(/^source:.+|^issue:[1-9][0-9]{0,8}$|^materials:(concept|scene)$/.test(k),'target key');return {key:k,title:str(x.title,300,'target title'),sha256:x.sha256};}
export const blankDocuments=()=>({version:1,lineage:null,nextDocument:1,nextLink:1,documents:[],links:[]});
export function validateDocuments(raw){
 if(raw==null)return blankDocuments();
 need(plain(raw)&&raw.version===1&&(raw.lineage===null||validLineage(raw.lineage))&&Number.isSafeInteger(raw.nextDocument)&&raw.nextDocument>=1&&raw.nextDocument<=1e9&&Number.isSafeInteger(raw.nextLink)&&raw.nextLink>=1&&raw.nextLink<=1e9&&Array.isArray(raw.documents)&&raw.documents.length<=DOCUMENT_LIMITS.documents&&Array.isArray(raw.links)&&raw.links.length<=DOCUMENT_LIMITS.links,'document register');
 need(new TextEncoder().encode(JSON.stringify(raw)).length<=DOCUMENT_LIMITS.bytes,'document register storage budget');
 const docIDs=new Set(),codes=new Set(),linkIDs=new Set(),pairs=new Set();
 const documents=raw.documents.map(d=>{
  need(plain(d)&&sectors.has(d.sector)&&!docIDs.has(d.id)&&id(d.id)<raw.nextDocument,'document identity');docIDs.add(d.id);
  const code=shortCode(d.code,'document code');need(!codes.has(key(code)),'duplicate document code');codes.add(key(code));
  need(Array.isArray(d.revisions)&&d.revisions.length>0&&d.revisions.length<=DOCUMENT_LIMITS.revisions,'revision history');
  const revCodes=new Set(),hashes=new Set();
  const revisions=d.revisions.map((r,n)=>{
   need(plain(r)&&r.id===n+1&&(!n||r.at>=d.revisions[n-1].at),'ordered revision history');
   const code=shortCode(r.code,'revision code'),file=fileMeta(r.file);need(!revCodes.has(key(code))&&!hashes.has(file.sha256),'duplicate revision code or file bytes');revCodes.add(key(code));hashes.add(file.sha256);
   return {id:r.id,code,actor:person(r.actor),note:note(r.note),at:at(r.at),file};
  });
  return {id:d.id,sector:d.sector,code,title:str(d.title,180,'document title'),kind:choice(d.kind,DOCUMENT_KINDS,'document kind'),discipline:choice(d.discipline,ISSUE_DISCIPLINES,'discipline'),owner:person(d.owner),revisions};
 });
 const docMap=new Map(documents.map(d=>[d.id,d]));
 const links=raw.links.map(l=>{
  need(plain(l)&&!linkIDs.has(l.id)&&id(l.id)<raw.nextLink&&docMap.has(l.documentId),'document link identity');linkIDs.add(l.id);
  const d=docMap.get(l.documentId);need(Array.isArray(l.history)&&l.history.length>0&&l.history.length<=DOCUMENT_LIMITS.history,'link history');
  const h=l.history.map((e,n)=>{
   need(plain(e)&&(!n||e.at>=l.history[n-1].at)&&Number.isInteger(e.revision)&&d.revisions[e.revision-1]&&e.revision>=1,'link revision reference');
   const rev=d.revisions[e.revision-1],t=target(e.target),action=choice(e.action,['link','review','retire'],'link action'),locator=str(e.locator,240,'sheet / detail / clause / row locator');
   need(e.at>=rev.at&&e.fileSHA256===rev.file.sha256,'exact registered revision fingerprint');
   if(n===0)need(action==='link','first link event');
   else {const prev=l.history[n-1];need(action!=='link'&&t.key===prev.target.key&&e.revision>=prev.revision,'link history continuity');
    if(action==='retire')need(prev.action!=='retire'&&e.revision===prev.revision&&same(t,prev.target)&&locator===prev.locator,'retirement continuity');
   }
   return {action,at:at(e.at),actor:person(e.actor),note:note(e.note),revision:e.revision,fileSHA256:e.fileSHA256,target:t,locator};
  });
  const pair=JSON.stringify([l.documentId,h[0].target.key]);need(!pairs.has(pair),'duplicate document target link');pairs.add(pair);
  return {id:l.id,documentId:l.documentId,history:h};
 });
 need(!documents.length||validLineage(raw.lineage),'register lineage');
 return {version:1,lineage:raw.lineage,nextDocument:raw.nextDocument,nextLink:raw.nextLink,documents,links};
}
// Use existing scoped source identities and hashes, never create synthetic requirement IDs.
// A material target covers concept visual assignments, not a specified product, quantity or performance.
export function documentSources(p){
 const sources=issueSources(p),issues=validateIssueRegister(p.architecturalIssues),materials=[];
 try{
  const shell=sourceSnapshot(p); // current geometry and default finish scope
  if(WALL_FINISHES.includes(p.matWalls)&&FLOOR_FINISHES.includes(p.matFloor))materials.push({key:'materials:concept',title:'Concept wall / floor finish selections',binding:{shell,wall:p.matWalls,floor:p.matFloor}});
  if(sceneSourceStatus(p,p.visualScene)==='current'){
   const v=validateVisualScene(p,p.visualScene);
   materials.push({key:'materials:scene',title:'Visual scene finish assignments',binding:{shell,wallFinishes:v.wallFinishes.slice().sort((a,b)=>a.wallId-b.wallId),floor:v.floor,ceiling:v.ceiling,frames:v.frames,glazing:v.glazing}});
  }
 }catch{}
 const targets=[...sources.candidates.map(c=>({key:'source:'+c.key,title:c.title,kind:c.kind,state:c.status})),
  ...issues.issues.filter(i=>issues.lineage===sources.lineage&&i.sector===sources.sector).map(i=>({key:'issue:'+i.id,title:'AI-'+i.id+' — '+i.title,kind:'issue',state:i.status})),
  ...materials.map(m=>({key:m.key,title:m.title,kind:'visual material scope',state:'concept only'}))];
 return {lineage:sources.lineage,sector:sources.sector,sources,issues,materials,targets};
}
async function digest(x){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');}
async function resolve(ctx,k){
 if(k.startsWith('source:')){
  const c=ctx.sources.candidates.find(c=>'source:'+c.key===k);
  if(c)return {state:'current',target:target({key:k,title:c.title,sha256:await fingerprintIssueSource(ctx.sources,c)})};
  const unavailable=k.startsWith('source:space:')&&['stale','blocked'].includes(ctx.sources.coverage.occurrence)||k.startsWith('source:revision:')&&ctx.sources.coverage.revision!=='current';
  return {state:unavailable?'unavailable':'missing'};
 }
 if(k.startsWith('issue:')){
  const i=ctx.issues.issues.find(i=>'issue:'+i.id===k);
  if(!i)return {state:'missing'};
  if(ctx.issues.lineage!==ctx.lineage||i.sector!==ctx.sector)return {state:'unavailable'};
  const c=ctx.sources.candidates.find(c=>c.key===i.source.key);
  if(!c||await fingerprintIssueSource(ctx.sources,c)!==i.source.sha256)return {state:'unavailable'};
  return {state:'current',target:target({key:k,title:'AI-'+i.id+' — '+i.title,sha256:await digest([ctx.lineage,ctx.sector,i])})};
 }
 const m=ctx.materials.find(m=>m.key===k);
 return m?{state:'current',target:target({key:k,title:m.title,sha256:await digest([ctx.lineage,ctx.sector,m.key,m.binding])})}:{state:'unavailable'};
}
const scope=(ctx,r,d)=>r.lineage!==ctx.lineage?'foreign':d.sector!==ctx.sector?'inactive-sector':'current';
function active(ctx,r,d){need(d,'document');if(scope(ctx,r,d)!=='current')throw Error('Document is from a foreign lineage or inactive sector.');}
function appendRevision(d,fields,file,now){need(d.revisions.length<DOCUMENT_LIMITS.revisions,'revision count limit');d.revisions.push({id:d.revisions.length+1,code:shortCode(fields.revision,'revision code'),actor:person(fields.actor),note:note(fields.note),at:now.toISOString(),file});}
export async function registerDocument(p,raw,fields,blob,now=new Date()){
 const r=validateDocuments(raw),ctx=documentSources(p);
 if(r.lineage&&r.lineage!==ctx.lineage)throw Error('Foreign document register. Save its original before clearing it.');
 need(r.documents.length<DOCUMENT_LIMITS.documents&&r.nextDocument<1e9,'document limit');
 const d={id:r.nextDocument++,sector:ctx.sector,code:shortCode(fields.code,'document code'),title:str(fields.title,180,'document title'),kind:choice(fields.kind,DOCUMENT_KINDS,'document type'),discipline:choice(fields.discipline,ISSUE_DISCIPLINES,'discipline'),owner:person(fields.owner),revisions:[]};
 appendRevision(d,fields,await hashIssueEvidence(blob,fields.filename),now);
 r.lineage=ctx.lineage;r.documents.push(d);return validateDocuments(r);
}
export async function addDocumentRevision(p,raw,documentId,fields,blob,now=new Date()){
 const r=validateDocuments(raw),ctx=documentSources(p),d=r.documents.find(d=>d.id===documentId);active(ctx,r,d);
 appendRevision(d,fields,await hashIssueEvidence(blob,fields.filename),now);return validateDocuments(r);
}
async function eventFor(ctx,d,targetKey,fields,blob,action,now){
 const resolved=await resolve(ctx,targetKey);if(resolved.state!=='current')throw Error('Target missing or unavailable; resolve its source before linking.');
 const rev=d.revisions.at(-1),actual=await hashIssueEvidence(blob,fields.filename??rev.file.name);
 if(!exact(actual,rev.file))throw Error('Reselected file bytes do not match latest registered revision.');
 return {action,at:now.toISOString(),actor:person(fields.actor),note:note(fields.note),revision:rev.id,fileSHA256:rev.file.sha256,target:resolved.target,locator:str(fields.locator,240,'sheet / detail / clause / row locator')};
}
export async function linkDocument(p,raw,fields,blob,now=new Date()){
 const r=validateDocuments(raw),ctx=documentSources(p),d=r.documents.find(d=>d.id===fields.documentId);active(ctx,r,d);
 need(r.links.length<DOCUMENT_LIMITS.links&&r.nextLink<1e9,'link count limit');
 const h=await eventFor(ctx,d,fields.targetKey,fields,blob,'link',now);r.links.push({id:r.nextLink++,documentId:d.id,history:[h]});return validateDocuments(r);
}
export async function reviewDocumentLink(p,raw,linkId,fields,blob,now=new Date()){
 const r=validateDocuments(raw),ctx=documentSources(p),l=r.links.find(l=>l.id===linkId);need(l,'link');const d=r.documents.find(d=>d.id===l.documentId);active(ctx,r,d);
 need(l.history.length<DOCUMENT_LIMITS.history,'link history limit');
 l.history.push(await eventFor(ctx,d,l.history[0].target.key,fields,blob,'review',now));return validateDocuments(r);
}
export function retireDocumentLink(p,raw,linkId,fields,now=new Date()){
 const r=validateDocuments(raw),ctx=documentSources(p),l=r.links.find(l=>l.id===linkId);need(l,'link');const d=r.documents.find(d=>d.id===l.documentId);active(ctx,r,d);
 need(l.history.length<DOCUMENT_LIMITS.history&&l.history.at(-1).action!=='retire','retirement state / history limit');
 const prev=l.history.at(-1);l.history.push({...prev,action:'retire',actor:person(fields.actor),note:note(fields.note),at:now.toISOString()});return validateDocuments(r);
}
export async function buildDocumentReport(p,raw=p.documentCoordination){
 const r=validateDocuments(raw),ctx=documentSources(p),documents=r.documents.map(d=>({...d,state:scope(ctx,r,d),currentRevision:d.revisions.at(-1)}));
 const map=new Map(documents.map(d=>[d.id,d])),memo=new Map();
 const links=await Promise.all(r.links.map(async l=>{
  const d=map.get(l.documentId),h=l.history.at(-1),revision=d.revisions[h.revision-1],revisionState=h.revision===d.currentRevision.id?'latest':'superseded';
  let targetState=d.state,liveTarget=null;
  if(d.state==='current'){
   if(!memo.has(h.target.key))memo.set(h.target.key,resolve(ctx,h.target.key));
   const t=await memo.get(h.target.key);liveTarget=t.target??null;targetState=t.state==='current'?(t.target.sha256===h.target.sha256?'current':'changed'):t.state;
  }
  const effectiveStatus=d.state!=='current'?d.state:h.action==='retire'?'retired':revisionState==='latest'&&targetState==='current'?'current':'review-required';
  return {...l,documentCode:d.code,documentTitle:d.title,documentKind:d.kind,sector:d.sector,documentState:d.state,revision,latestRevision:d.currentRevision.code,revisionState,targetState,effectiveStatus,recorded:h,liveTarget};
 }));
 const counts=Object.fromEntries(['current','review-required','retired','foreign','inactive-sector'].map(s=>[s,links.filter(l=>l.effectiveStatus===s).length]));
 const unlinked=documents.filter(d=>d.state==='current'&&!links.some(l=>l.documentId===d.id&&l.effectiveStatus==='current')).map(d=>d.id);
 const unlinkedIssues=ctx.targets.filter(t=>t.kind==='issue'&&!links.some(l=>l.effectiveStatus==='current'&&l.recorded.target.key===t.key)).map(t=>({key:t.key,title:t.title,state:t.state}));
 return {format:'archistudio-document-coordination',version:1,lineage:ctx.lineage,sector:ctx.sector,registerLineage:r.lineage,documents,links,counts,unlinked,unlinkedIssues,limits:'Manual local references and matching file fingerprints only; no file content parsing, digital signatures, document approval, measured quantities, statutory compliance, automatic issue closure or exhaustive deliverable coverage. Latest means last registered, not approved. Evidence originals remain separate.'};
}
export function documentRegisterCSV(r){
 const rows=[['Document ID','Code','Title','Type','Discipline','Owner','Sector','Document state','Latest revision','Latest filename','Latest bytes','Latest SHA-256','Link ID','Effective status','Linked revision','Revision state','Linked SHA-256','Target key','Target title','Target SHA-256','Target state','Locator','Named actor','Action','Note','Timestamp']];
 for(const d of r.documents){const found=r.links.filter(l=>l.documentId===d.id);for(const l of found.length?found:[null]){
  const h=l?.recorded,v=d.currentRevision;rows.push([d.id,d.code,d.title,d.kind,d.discipline,d.owner,d.sector,d.state,v.code,v.file.name,v.file.bytes,v.file.sha256,l?.id,l?.effectiveStatus,l?.revision.code,l?.revisionState,h?.fileSHA256,h?.target.key,h?.target.title,h?.target.sha256,l?.targetState,h?.locator,h?.actor,h?.action,h?.note,h?.at]);
 }}
 return rows.map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
