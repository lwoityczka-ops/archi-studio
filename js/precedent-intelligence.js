// Local precedent catalogue, brief and additive review protocol. No external fetch or model mutation.
import {SECTORS, PRECEDENTS, COMMON_ITEMS, sectorItems, CATALOG_REVIEWED} from './precedent-catalog.js';
export const PACK_FORMAT='archistudio-precedent-candidates';
export const MAX_PACK_BYTES=512*1024, MAX_PACK_RECORDS=40, MAX_LOCAL_RECORDS=120;
export const MAX_SELECTED=12, MAX_CUSTOM=40;
export const UNITS=['—','nr','m','m²','m³','kg','kW','kWh','L','set'];
export const STATUSES=['open','required','confirmed','not-needed'];
const statusName={open:'Discuss',required:'Required — resolve',confirmed:'Client decision recorded','not-needed':'Excluded — reason recorded'};
const sectorIds=new Set(SECTORS.map(s=>s.id));
const awardHosts=['aia.org','architecture.com','riba.org','worldarchitecturefestival.com','saia.org.za','the.akdn','scup.org','architizer.com','miesarch.com','eumiesawards.com'];
const detailHosts=['gabrielfaganarchitects.com','quintadeadorigo.com','stu-d-o.com','expo.landscape.cn','mjma.ca','wam.studio','worldbuildingsdirectory.com','heartlandwholehealth.org','infrastructure.nsw.gov.au','kpf.com'];
const plainObject=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
const own=(o,k)=>plainObject(o)&&Object.hasOwn(o,k)?o[k]:undefined;
const safeText=(v,max=1000)=>typeof v==='string'?v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').trim().slice(0,max):'';
function str(v,max,label,optional=false){
 if(typeof v!=='string'||v.length>max||v!==safeText(v,max)||(!optional&&!v))throw Error('Invalid '+label);
 return v;
}
function slug(v,label){
 if(typeof v!=='string'||! /^[a-z0-9][a-z0-9-]{1,79}$/.test(v))throw Error('Invalid '+label);
 return v;
}
function sectorId(s){if(!sectorIds.has(s))throw Error('Unknown sector');return s;}
function unit(u){if(!UNITS.includes(u))throw Error('Unknown measurement unit');return u;}
function date(v){
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||Number.isNaN(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)throw Error('Invalid review date');
 return v;
}
function allowedURL(raw,kind){
 str(raw,600,'source URL');let u;
 try{u=new URL(raw);}catch{throw Error('Invalid source URL');}
 const domains=kind==='award'?awardHosts:[...awardHosts,...detailHosts];
 if(u.protocol!=='https:'||u.username||u.password||u.port||u.pathname==='/'||!domains.some(h=>u.hostname===h||u.hostname==='www.'+h||(['architecture.com','saia.org.za'].includes(h)&&u.hostname.endsWith('.'+h))))throw Error('Source URL is not an approved HTTPS evidence domain');
 return raw;
}
function strictRecord(p){
 if(!plainObject(p))throw Error('Invalid precedent record');
 const id=slug(p.id,'precedent id'),sector=sectorId(p.sector),year=p.year;
 if(!Number.isInteger(year)||year<1900||year>2100)throw Error('Invalid award year');
 if(!Array.isArray(p.sources)||p.sources.length<1||p.sources.length>4)throw Error('One to four sources required');
 const sources=p.sources.map(s=>{
  if(!plainObject(s)||!['award','project'].includes(s.kind))throw Error('Invalid source type');
  return {kind:s.kind,label:str(s.label,150,'source label'),url:allowedURL(s.url,s.kind)};
 });
 if(!sources.some(s=>s.kind==='award'))throw Error('Official award source required');
 if(!Array.isArray(p.lessons)||p.lessons.length<2||p.lessons.length>6)throw Error('Two to six lessons required');
 const ids=new Set();
 const lessons=p.lessons.map(l=>{
  if(!plainObject(l))throw Error('Invalid lesson');
  const id=slug(l.id,'lesson id');if(ids.has(id))throw Error('Duplicate lesson');ids.add(id);
  return {id,title:str(l.title,150,'lesson title'),question:str(l.question,400,'lesson question'),scope:str(l.scope,240,'lesson measurement scope'),unit:unit(l.unit),owner:str(l.owner,120,'lesson owner')};
 });
 return {id,sector,title:str(p.title,200,'project title'),place:str(p.place,160,'project location'),architect:str(p.architect??'',180,'architect',true),award:str(p.award,180,'award'),year,observation:str(p.observation,700,'documented observation'),sources,lessons,reviewed:date(p.reviewed)};
}
const dedupKey=p=>p.title.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'').trim()+'|'+p.place.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
export function candidatePack(records){return {format:PACK_FORMAT,version:1,records};}
export function validateCandidatePack(pack,existing=[]){
 if(!plainObject(pack)||pack.format!==PACK_FORMAT||pack.version!==1||!Array.isArray(pack.records)||pack.records.length<1||pack.records.length>MAX_PACK_RECORDS)throw Error('Invalid candidate pack schema or record limit');
 if(JSON.stringify(pack).length>MAX_PACK_BYTES)throw Error('Candidate pack exceeds size limit');
 const ids=new Set(existing.map(p=>p.id)), keys=new Set(existing.map(dedupKey));
 return pack.records.map(raw=>{
  const p=strictRecord(raw),key=dedupKey(p);
  if(ids.has(p.id)||keys.has(key))throw Error('Duplicate precedent: '+p.title);
  ids.add(p.id);keys.add(key);return p;
 });
}
export function mergeCandidatePack(existing,pack){
 return [...existing,...validateCandidatePack(pack,existing)];
}
export function filterPrecedents(records,sector,query=''){
 const q=safeText(query,200).toLowerCase();
 return records.filter(p=>(!sector||p.sector===sector)&&(!q||[p.title,p.place,p.architect,p.award,p.year,p.observation].join(' ').toLowerCase().includes(q))).sort((a,b)=>b.year-a.year||a.title.localeCompare(b.title));
}
const emptyDecision=()=>({status:'open',note:'',quantity:null,basis:''});
function normalizeDecision(raw,u){
 const d=emptyDecision();
 if(!plainObject(raw))return d;
 d.note=safeText(raw.note,1000);d.basis=safeText(raw.basis,500);
 if(STATUSES.includes(raw.status))d.status=raw.status;
 if(['confirmed','not-needed'].includes(d.status)&&!d.note)d.status='open';
 if(d.status!=='not-needed'&&u!=='—'&&typeof raw.quantity==='number'&&Number.isFinite(raw.quantity)&&raw.quantity>=0&&raw.quantity<=1e9&&d.basis)d.quantity=raw.quantity;
 if(d.quantity===null)d.basis='';
 return d;
}
const emptyWorkspace=()=>({selected:[],custom:[],decisions:{}});
function customItem(raw,id){
 if(!plainObject(raw))throw Error('Invalid custom requirement');
 return {id:slug(id,'custom id'),group:'Client additions',title:str(raw.title,150,'custom title'),question:str(raw.question,400,'custom question'),scope:str(raw.scope??raw.title,240,'custom scope'),unit:unit(raw.unit),owner:str(raw.owner,120,'custom owner'),priority:'review'};
}
const baseRows=sector=>[...COMMON_ITEMS.map(i=>({...i,id:'common:'+i.id})),...sectorItems(sector).map(i=>({...i,id:'sector:'+sector+':'+i.id}))].map(i=>({...i,origin:'template',sources:[]}));
function workspaceRows(w,sector){
 const rows=baseRows(sector);
 for(const p of w.selected)for(const l of p.lessons)rows.push({...l,id:'case:'+p.id+':'+l.id,group:'Precedent lessons',priority:'review',origin:'precedent',precedentId:p.id,precedentTitle:p.title,sources:p.sources});
 for(const i of w.custom)rows.push({...i,id:'custom:'+i.id,origin:'custom',sources:[]});
 return rows;
}
/** Old, partial or malformed project state is normalized without carrying other project data. */
export function normalizeBrief(raw){
 const result={version:1,sector:sectorIds.has(raw?.sector)?raw.sector:'healthcare',workspaces:{}};
 if(!plainObject(raw)||raw.version!==1)return result;
 for(const sector of sectorIds){
  const old=own(raw.workspaces,sector);
  if(!plainObject(old))continue;
  const w=emptyWorkspace(),ids=new Set(),keys=new Set();
  for(const x of (Array.isArray(old.selected)?old.selected.slice(0,MAX_SELECTED):[])){
   try{const p=strictRecord(x),key=dedupKey(p);if(p.sector===sector&&!ids.has(p.id)&&!keys.has(key)){w.selected.push(p);ids.add(p.id);keys.add(key);}}catch{/* invalid input omitted */}
  }
  ids.clear();
  for(const x of (Array.isArray(old.custom)?old.custom.slice(0,MAX_CUSTOM):[])){
   try{const i=customItem(x,x.id);if(!ids.has(i.id)){w.custom.push(i);ids.add(i.id);}}catch{/* invalid input omitted */}
  }
  for(const r of workspaceRows(w,sector)){
   const v=own(old.decisions,r.id);
   if(v!==undefined)w.decisions[r.id]=normalizeDecision(v,r.unit);
  }
  result.workspaces[sector]=w;
 }
 return result;
}
function editWorkspace(raw,sector){
 sectorId(sector);const b=normalizeBrief(raw);
 const w=b.workspaces[sector]??(b.workspaces[sector]=emptyWorkspace());b.sector=sector;
 return {b,w};
}
export function choosePrecedent(raw,sector,record,selected){
 const {b,w}=editWorkspace(raw,sector);const p=strictRecord(record);
 if(p.sector!==sector)throw Error('Precedent belongs to another sector');
 if(selected){
  if(w.selected.some(x=>x.id===p.id))return b;
  if(w.selected.length>=MAX_SELECTED)throw Error('Selected precedent limit reached');
  if(w.selected.some(x=>dedupKey(x)===dedupKey(p)))throw Error('Duplicate selected project');
  w.selected.push(p);
 }else{
  w.selected=w.selected.filter(x=>x.id!==p.id);
  for(const l of p.lessons)delete w.decisions['case:'+p.id+':'+l.id];
 }
 return b;
}
export function briefRows(raw,sector){
 sectorId(sector);const b=normalizeBrief(raw),w=b.workspaces[sector]??emptyWorkspace();
 return workspaceRows(w,sector).map(r=>({...r,decision:normalizeDecision(own(w.decisions,r.id),r.unit)}));
}
export function updateDecision(raw,sector,id,change){
 const {b,w}=editWorkspace(raw,sector),r=workspaceRows(w,sector).find(r=>r.id===id);
 if(!r||!plainObject(change))throw Error('Unknown brief item');
 const merged={...normalizeDecision(own(w.decisions,id),r.unit),...change};
 if(!STATUSES.includes(merged.status))throw Error('Unknown decision status');
 const note=safeText(merged.note,1000),basis=safeText(merged.basis,500);
 if(['confirmed','not-needed'].includes(merged.status)&&!note)throw Error('Record the client decision or exclusion reason first');
 if(merged.status==='not-needed'){merged.quantity=null;merged.basis='';}
 if(merged.quantity!==null&&(r.unit==='—'||typeof merged.quantity!=='number'||!Number.isFinite(merged.quantity)||merged.quantity<0||merged.quantity>1e9||!basis))throw Error('Quantity requires a valid number, measurement unit and explicit basis');
 w.decisions[id]=normalizeDecision(merged,r.unit);return b;
}
export function addCustomItem(raw,sector,fields){
 const {b,w}=editWorkspace(raw,sector);
 if(w.custom.length>=MAX_CUSTOM)throw Error('Custom requirement limit reached');
 let n=1;while(w.custom.some(i=>i.id==='item-'+n))n++;
 const clean={title:safeText(fields?.title,150),question:safeText(fields?.question,400),scope:safeText(fields?.scope||fields?.title,240),unit:fields?.unit,owner:safeText(fields?.owner,120)};
 w.custom.push(customItem(clean,'item-'+n));return b;
}
export function briefSummary(rows){
 const counts={total:rows.length,open:0,required:0,confirmed:0,excluded:0,unresolved:0,criticalOpen:0,quantities:0};
 for(const r of rows){
  const s=r.decision.status;
  counts[s==='not-needed'?'excluded':s]++;
  if(s==='open'||s==='required'){counts.unresolved++;if(r.priority==='critical')counts.criticalOpen++;}
  if(r.decision.quantity!==null)counts.quantities++;
 }
 return counts;
}
export const BRIEF_LIMITS=[
 'Award recognition is historical evidence, not proof of suitability, measured performance or legal compliance.',
 'These original prompts are a starter scope register, not exhaustive healthcare/code/authority guidance or a certified quantity takeoff or cost estimate.',
 'Confirmed means a client briefing decision was recorded; no statutory, design, engineering or clinical approval is inferred.',
 'Quantities are manually entered targets, allowances or references with a stated basis; verify units, source revisions, measurements and cost separately with the appropriate professionals.',
 'No private model geometry, site or contact fields are included automatically. Review free text for confidential information before sharing.'
];
export const GUIDANCE_LINKS=[
 {label:'South Africa — National Department of Health, health facility infrastructure and IUSS guides',url:'https://www.health.gov.za/hifm/',sector:'healthcare'},
 {label:'South Africa — National Building Regulations and Building Standards Act (check current applicability)',url:'https://www.gov.za/documents/national-building-regulations-and-building-standards-act-16-apr-2015-1302',sector:'all'}
];
export function buildBriefExport(raw,sector){
 const b=normalizeBrief(raw),rows=briefRows(b,sector),w=b.workspaces[sector]??emptyWorkspace();
 return {format:'archistudio-client-brief',version:1,catalogReviewed:CATALOG_REVIEWED,sector,sectorLabel:SECTORS.find(s=>s.id===sector).label,summary:briefSummary(rows),selectedPrecedents:w.selected,items:rows,guidance:GUIDANCE_LINKS.filter(g=>g.sector==='all'||g.sector===sector),limitations:BRIEF_LIMITS};
}
const csvCell=value=>{
 let s=String(value??'');
 // Spreadsheet formula prefix including whitespace and control characters.
 if(/^[\s\uFEFF]*[=+@\-]/u.test(s)||/^[\t\r\n]/.test(s))s="'"+s;
 return '"'+s.replace(/"/g,'""')+'"';
};
export function buildBriefCSV(raw,sector){
 const data=buildBriefExport(raw,sector);
 const header=['Item ID','Group','Priority','Requirement','Client discovery question','Scope / measurement item','Unit','Status','Decision / exclusion reason','Provisional quantity','Quantity basis','Review owner','Origin','Precedent','Source URLs','Boundary'];
 return [header,...data.items.map(r=>[r.id,r.group,r.priority,r.title,r.question,r.scope,r.unit,r.decision.status,r.decision.note,r.decision.quantity,r.decision.basis,r.owner,r.origin,r.precedentTitle??'',r.sources.map(s=>s.url).join(' | '),'Briefing only; not certified BOQ or compliance'])].map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
export const decisionLabel=s=>statusName[s]??statusName.open;
export function buildBriefText(raw,sector){
 const data=buildBriefExport(raw,sector),out=[
  'ARCHISTUDIO | CLIENT BRIEF & SCOPE REGISTER',
  data.sectorLabel.toUpperCase(),
  'Seed catalogue reviewed: '+data.catalogReviewed,
  data.summary.total+' briefing items · '+data.summary.unresolved+' unresolved · '+data.summary.criticalOpen+' critical unresolved · '+data.summary.confirmed+' recorded decisions · '+data.summary.excluded+' exclusions',
  '', 'IMPORTANT', ...data.limitations.map(x=>'• '+x),'','SELECTED PRECEDENTS'
 ];
 if(!data.selectedPrecedents.length)out.push('No precedent selected. The sector and common briefing prompts still apply.');
 for(const p of data.selectedPrecedents){
  out.push('',p.title+' — '+p.place,p.award+' ('+p.year+')',p.observation);
  for(const source of p.sources)out.push('Source: '+source.label+' — '+source.url);
 }
 let group='';
 for(const [i,r] of data.items.entries()){
  if(group!==r.group){group=r.group;out.push('','=== '+group.toUpperCase()+' ===');}
  out.push('',(i+1)+'. '+r.title+' ['+decisionLabel(r.decision.status)+(r.priority==='critical'?' | CRITICAL':'')+']',
   'Discuss: '+r.question,'Scope: '+r.scope+' | Unit: '+r.unit,'Owner: '+r.owner,
   'Decision: '+(r.decision.note||'Not recorded'),
   'Quantity: '+(r.decision.quantity===null?'Not entered':r.decision.quantity+' '+r.unit+' — '+r.decision.basis));
  if(r.precedentTitle)out.push('Precedent: '+r.precedentTitle);
 }
 out.push('','REFERENCE STARTING POINTS',...data.guidance.map(x=>x.label+' — '+x.url),'','END OF REGISTER');
 return out.join('\n')+'\n';
}
