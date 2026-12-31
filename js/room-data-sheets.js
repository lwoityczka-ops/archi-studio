import {SECTORS} from './precedent-catalog.js';
import {programmeWorkspace,sourceState} from './room-programme.js';
import {createProgrammeRows} from './space-reconciliation.js';
import {ALL_ROOM_DATA_PROMPTS,promptsForRoom,DISCIPLINES} from './room-data-catalog.js';
import {csvCell} from './ifc-schedule.js';
export const RDS_LIMITS=Object.freeze({sheets:160,perSector:64,revisions:6,custom:20,items:100,bytes:4*1024*1024,evidenceBytes:16*1024*1024});
export const QUANTITY_UNITS=Object.freeze(['nr','m','m²','m³','set','point','kg']);
const sectors=new Set(SECTORS.map(x=>x.id)),known=new Map(ALL_ROOM_DATA_PROMPTS.map(x=>[x.id,x]));
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
const own=(x,k)=>plain(x)&&Object.hasOwn(x,k)?x[k]:undefined;
const clean=(x,n=500)=>typeof x==='string'?x.replace(/[\u0000-\u001f\u007f\ufffe\uffff]/g,' ').trim().slice(0,n):'';
const str=(x,n,label,optional=false)=>{const s=clean(x,n);if(typeof x!=='string'||s!==x||(!optional&&!s))throw Error('Invalid '+label);return s;};
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const number=(x,min,max)=>finite(x)&&x>=min&&x<=max;
const whole=(x,min,max)=>Number.isInteger(x)&&number(x,min,max);
const bytes=x=>new TextEncoder().encode(JSON.stringify(x)).length;
const assertBudget=x=>{if(bytes(x)>RDS_LIMITS.bytes)throw Error('Room data sheet storage budget reached; export and remove unused sheets explicitly.');return x;};
const checkSector=s=>{if(!sectors.has(s))throw Error('Unknown room data sector');return s;};
const roomId=x=>typeof x==='string'&&/^room-[1-9]\d{0,8}$/.test(x);
export const blankRoomData=()=>({version:1,workspaces:{}});
const round=x=>Math.round(x*1e6)/1e6;
const emptyDecision=()=>({status:'open',owner:'',note:'',quantity:null,unit:'',quantityScope:'',quantityBasis:'',drawingRef:'',revision:null});
function normalizeRoom(raw,s){
 if(!plain(raw)||!roomId(raw.id))return null;
 return programmeWorkspace({version:1,sector:s,workspaces:{[s]:{rooms:[raw]}}},s).rooms[0]??null;
}
function normalizeSnapshot(raw,s,id){
 if(!plain(raw)||!plain(raw.linked))return null;
 const room=normalizeRoom(raw.room,s);if(!room||room.id!==id)return null;
 const status=raw.linked.status;
 if(!['manual','unchanged','changed','missing','excluded'].includes(status))return null;
 let current=null;
 if(raw.linked.current!=null){const temp=normalizeRoom({...room,source:raw.linked.current},s);if(!temp?.source||temp.source.id!==room.source?.id)return null;current=temp.source;}
 if(status==='manual'&&(room.source||current)||status!=='manual'&&!room.source)return null;
 if(status==='missing'&&current||['unchanged','changed','excluded'].includes(status)&&!current)return null;
 if(status==='excluded'&&current.decision.status!=='not-needed'||status!=='excluded'&&current?.decision.status==='not-needed')return null;
 if(status==='unchanged'&&JSON.stringify(room.source)!==JSON.stringify(current)||status==='changed'&&JSON.stringify(room.source)===JSON.stringify(current))return null;
 return {room,linked:{status,current}};
}
function capture(programme,brief,s,id){
 const room=programmeWorkspace(programme,s).rooms.find(r=>r.id===id);
 return room?{room,linked:sourceState(room,brief,s)}:null;
}
const sourceReviewed=s=>s.linked.status==='manual'||s.linked.status==='unchanged'&&s.linked.current?.decision.status==='confirmed';
function strictDecision(raw,revision){
 if(!plain(raw)||!['open','required','recorded','excluded'].includes(raw.status))throw Error('Invalid decision status.');
 if(raw.status==='open')return emptyDecision();
 const owner=str(raw.owner,120,'responsible owner'),note=str(raw.note,800,'decision/evidence or exclusion reason'),drawingRef=str(raw.drawingRef??'',160,'drawing reference',true);
 let quantity=null,unit='',quantityScope='',quantityBasis='';
 if(raw.status!=='excluded'&&raw.quantity!==null&&raw.quantity!==undefined){
  if(!number(raw.quantity,0,1e9)||!QUANTITY_UNITS.includes(raw.unit)||['nr','set','point'].includes(raw.unit)&&!Number.isInteger(raw.quantity))throw Error('Invalid explicit quantity or unit.');
  if(!['per-instance','type-total'].includes(raw.quantityScope))throw Error('Choose quantity scope.');
  quantity=raw.quantity;unit=raw.unit;quantityScope=raw.quantityScope;quantityBasis=str(raw.quantityBasis,500,'quantity basis');
 }else if(raw.status==='excluded'&&raw.quantity!=null)throw Error('Excluded item cannot record a quantity.');
 return {status:raw.status,owner,note,quantity,unit,quantityScope,quantityBasis,drawingRef,revision};
}
const definition=x=>({id:x.id,discipline:x.discipline,title:x.title,question:x.question,ownerHint:x.ownerHint});
function readDefinition(x){
 if(!plain(x)||typeof x.id!=='string'||!(known.has(x.id)||/^custom:[1-9]\d{0,8}$/.test(x.id)))return null;
 try{
  const discipline=str(x.discipline,80,'discipline');if(!DISCIPLINES.includes(discipline))return null;
  const d={id:x.id,discipline,title:str(x.title,120,'title'),question:str(x.question,450,'question'),ownerHint:str(x.ownerHint,120,'review owner hint')};
  if(known.has(x.id)&&JSON.stringify(d)!==JSON.stringify(definition(known.get(x.id))))return null;
  return d;
 }catch{return null;}
}
const makeItem=d=>({...definition(d),decision:emptyDecision()});
function normalizeEvidence(raw,revision){
 if(!plain(raw)||!whole(raw.revision,1,revision)||!plain(raw.source)||typeof raw.source.sha256!=='string'||!/^[a-f0-9]{64}$/.test(raw.source.sha256))return null;
 if(!whole(raw.mappedCount,0,2500)||!whole(raw.areaCovered,0,raw.mappedCount)||!(raw.knownNetArea===null?raw.areaCovered===0:number(raw.knownNetArea,0,2.5e12)&&raw.knownNetArea>0&&raw.areaCovered>0))return null;
 if(raw.countDelta!==null&&!whole(raw.countDelta,-1000,2500)||raw.areaDelta!==null&&!number(raw.areaDelta,-1e8,2.5e12))return null;
 const fileName=clean(raw.source.fileName,255),schema=clean(raw.source.schema,30),note=clean(raw.scopeNote,500);
 if(!fileName||!schema||typeof raw.scopeReady!=='boolean')return null;
 return {revision:raw.revision,source:{fileName,sha256:raw.source.sha256,schema},scopeReady:raw.scopeReady,scopeNote:note,mappedCount:raw.mappedCount,areaCovered:raw.areaCovered,knownNetArea:raw.knownNetArea,countDelta:raw.countDelta,areaDelta:raw.areaDelta,areaComparabilityBasis:clean(raw.areaComparabilityBasis,500)};
}
function evidenceConsistent(e,snap){
 if(!e||!snap)return false;
 const r=snap.room,unit=r.mode==='area'?r.area:r.mode==='dimensions'?r.width*r.length:null,planned=r.count===null||unit===null?null:round(r.count*unit);
 if(e.scopeReady&&!e.scopeNote)return false;
 if(e.countDelta!==null&&(!e.scopeReady||!sourceReviewed(snap)||r.scope!=='indoor'||r.count===null||e.countDelta!==e.mappedCount-r.count))return false;
 if(e.areaDelta!==null&&(e.countDelta===null||!e.areaComparabilityBasis||e.areaCovered!==e.mappedCount||e.knownNetArea===null||planned===null||round(e.knownNetArea-planned)!==e.areaDelta))return false;
 return true;
}
function readSheet(raw,s){
 if(!plain(raw)||!roomId(raw.id)||!Array.isArray(raw.revisions)||raw.revisions.length<1||raw.revisions.length>RDS_LIMITS.revisions)return null;
 const revisions=raw.revisions.map(x=>normalizeSnapshot(x,s,raw.id));if(revisions.some(x=>!x))return null;
 const items=[],seen=new Set(),required=promptsForRoom(s,revisions.at(-1).room);let custom=0,next=1;
 for(const x of Array.isArray(raw.items)?raw.items.slice(0,RDS_LIMITS.items):[]){
  const d=readDefinition(x);if(!d||seen.has(d.id))continue;
  if(d.id.startsWith('custom:')){if(custom>=RDS_LIMITS.custom)continue;custom++;next=Math.max(next,Number(d.id.slice(7))+1);}
  let decision=emptyDecision();
  if(whole(x.decision?.revision,1,revisions.length))try{decision=strictDecision(x.decision,x.decision.revision);}catch{}
  items.push({...d,decision});seen.add(d.id);
 }
 for(const d of required)if(!seen.has(d.id))items.push(makeItem(d));
 if(items.length>RDS_LIMITS.items)return null;
 if(whole(raw.nextCustom,next,1e9))next=raw.nextCustom;
 const evidence=normalizeEvidence(raw.bimEvidence,revisions.length);
 return {id:raw.id,revisions,items,nextCustom:next,bimEvidence:evidenceConsistent(evidence,revisions[(evidence?.revision??0)-1])?evidence:null};
}
export function normalizeRoomData(raw){
 const result=blankRoomData();if(!plain(raw)||raw.version!==1)return result;
 try{if(bytes(raw)>RDS_LIMITS.bytes)return result;}catch{return result;}
 let count=0;
 for(const s of sectors){
  const w=own(raw.workspaces,s);if(!plain(w)||!Array.isArray(w.sheets))continue;
  const sheets=[],seen=new Set();
  for(const a of w.sheets.slice(0,RDS_LIMITS.perSector)){if(count>=RDS_LIMITS.sheets)break;const sheet=readSheet(a,s);if(sheet&&!seen.has(sheet.id)){seen.add(sheet.id);sheets.push(sheet);count++;}}
  result.workspaces[s]={sheets};
 }
 return bytes(result)<=RDS_LIMITS.bytes?result:blankRoomData();
}
const workspace=(d,s)=>d.workspaces[checkSector(s)]??(d.workspaces[s]={sheets:[]});
export const roomDataWorkspace=(d,s)=>normalizeRoomData(d).workspaces[checkSector(s)]??{sheets:[]};
function find(d,s,id){const sh=workspace(d,s).sheets.find(x=>x.id===id);if(!sh)throw Error('Create the room data sheet first.');return sh;}
const relation=(sh,live)=>!live?'orphan':JSON.stringify(sh.revisions.at(-1))===JSON.stringify(live)?'current':'changed';
function requireCurrent(sh,live){const status=relation(sh,live);if(status!=='current')throw Error(status==='orphan'?'Room was removed; export or remove orphan sheet.':'Programme or brief changed; explicitly refresh the sheet first.');}
export function createSheet(raw,p,b,s,id){
 const d=normalizeRoomData(raw),w=workspace(d,s),snap=capture(p,b,s,id);
 if(!snap)throw Error('Room is missing or removed.');if(w.sheets.some(x=>x.id===id))throw Error('Sheet already exists.');
 if(w.sheets.length>=RDS_LIMITS.perSector||Object.values(d.workspaces).reduce((n,x)=>n+x.sheets.length,0)>=RDS_LIMITS.sheets)throw Error('Room data sheet limit reached.');
 w.sheets.push({id,revisions:[snap],items:promptsForRoom(s,snap.room).map(makeItem),nextCustom:1,bimEvidence:null});return assertBudget(d);
}
export function refreshSheet(raw,p,b,s,id){
 const d=normalizeRoomData(raw),sh=find(d,s,id),snap=capture(p,b,s,id);
 if(!snap)throw Error('Room missing or removed.');if(relation(sh,snap)==='current')return d;
 if(sh.revisions.length>=RDS_LIMITS.revisions)throw Error('Revision limit reached; export and start a new sheet explicitly.');
 sh.revisions.push(snap);const seen=new Set(sh.items.map(x=>x.id));
 for(const x of promptsForRoom(s,snap.room))if(!seen.has(x.id))sh.items.push(makeItem(x));
 if(sh.items.length>RDS_LIMITS.items)throw Error('Prompt budget exceeded; export and start a new sheet.');
 return assertBudget(d);
}
export function recordItem(raw,p,b,s,id,itemId,input){
 const d=normalizeRoomData(raw),sh=find(d,s,id),snap=capture(p,b,s,id);requireCurrent(sh,snap);
 const item=sh.items.find(x=>x.id===itemId);if(!item)throw Error('Unknown requirement.');
 if(!itemId.startsWith('custom:')&&!promptsForRoom(s,snap.room).some(x=>x.id===itemId))throw Error('Retired prompt is read-only.');
 item.decision=strictDecision(input,sh.revisions.length);return assertBudget(d);
}
export function addCustomItem(raw,p,b,s,id,input){
 const d=normalizeRoomData(raw),sh=find(d,s,id);requireCurrent(sh,capture(p,b,s,id));
 if(sh.items.length>=RDS_LIMITS.items||sh.items.filter(x=>x.id.startsWith('custom:')).length>=RDS_LIMITS.custom||sh.nextCustom>=1e9)throw Error('Custom requirement limit reached.');
 const def=readDefinition({id:'custom:'+sh.nextCustom,...Object.fromEntries(['title','question','discipline','ownerHint'].map(k=>[k,input[k]]))});
 if(!def)throw Error('Invalid custom requirement fields.');sh.nextCustom++;sh.items.push(makeItem(def));return assertBudget(d);
}
export function removeSheet(raw,s,id){const d=normalizeRoomData(raw),w=workspace(d,s);w.sheets=w.sheets.filter(x=>x.id!==id);return d;}
export function linkReconciliationEvidence(raw,p,b,s,id,report){
 const d=normalizeRoomData(raw),sh=find(d,s,id),snap=capture(p,b,s,id);requireCurrent(sh,snap);
 if(!plain(report)||report.format!=='archistudio-ifc-space-reconciliation'||report.version!==1||report.sector!==s||!Array.isArray(report.rows)||report.rows.length>48||bytes(report)>RDS_LIMITS.evidenceBytes)throw Error('Choose a supported, bounded reconciliation report for this sector.');
 const rows=report.rows.filter(r=>r?.id===id);if(rows.length!==1)throw Error('Exactly one matching programme type is required.');
 const row=rows[0],current=createProgrammeRows(p,s,b).rooms.find(r=>r.id===id);
 for(const k of [...Object.keys(snap.room),'plannedArea','sourceState','sourceReviewed'])if(JSON.stringify(row[k])!==JSON.stringify(current[k]))throw Error('Reconciliation programme or brief snapshot differs; regenerate the review.');
 if(!whole(report.total,0,2500)||!whole(report.assigned,0,report.total)||!whole(report.excluded,0,report.total)||!whole(report.unreviewed,0,report.total)||report.assigned+report.excluded+report.unreviewed!==report.total||!plain(report.scopeReview)||typeof report.scopeReview.ready!=='boolean'||typeof report.scopeReview.confirmed!=='boolean'||report.scopeReview.ready!==(report.scopeReview.confirmed&&report.unreviewed===0&&report.total>0))throw Error('Invalid reconciliation scope totals.');
 const ev=normalizeEvidence({revision:sh.revisions.length,source:report.source,scopeReady:report.scopeReview.ready,scopeNote:report.scopeReview.note,mappedCount:row.mappedCount,areaCovered:row.areaCovered,knownNetArea:row.knownNetArea,countDelta:row.countDelta,areaDelta:row.areaDelta,areaComparabilityBasis:row.areaComparabilityBasis},sh.revisions.length);
 if(!evidenceConsistent(ev,snap)||ev.mappedCount>report.assigned)throw Error('Invalid reconciliation evidence values.');
 sh.bimEvidence=ev;return assertBudget(d);
}
export function clearReconciliationEvidence(raw,p,b,s,id){const d=normalizeRoomData(raw),sh=find(d,s,id);requireCurrent(sh,capture(p,b,s,id));sh.bimEvidence=null;return d;}
export const DATA_LIMITATIONS=Object.freeze(['Room-type discovery and coordination only; not a certified room data standard, clinical approval, engineering calculation or bill of quantities.','Recorded status is a user decision with evidence, not professional approval. Review with responsible specialists.','Quantities are explicit planning inputs; line roll-ups are non-additive across packages. Unknown differs from zero.','A linked BIM review is user-supplied summary evidence, not independently verified against source IFC and never changes the programme.']);
export function sheetReport(raw,p,b,s,id){
 const d=normalizeRoomData(raw),sh=find(d,s,id),snap=sh.revisions.at(-1),live=capture(p,b,s,id),sourceStatus=relation(sh,live),activeIds=new Set(promptsForRoom(s,snap.room).map(x=>x.id)),reviewed=sourceStatus==='current'&&sourceReviewed(snap);
 const items=sh.items.map(x=>{
  const a=x.id.startsWith('custom:')||activeIds.has(x.id),q=x.decision,fresh=sourceStatus==='current'&&q.revision===sh.revisions.length&&reviewed;
  const effectiveStatus=!a?'retired':q.status==='open'?'open':fresh?q.status:'review-required';
  const plannedQuantity=effectiveStatus==='recorded'&&q.quantity!==null?(q.quantityScope==='type-total'?q.quantity:snap.room.count===null?null:round(q.quantity*snap.room.count)):null;
  return {...definition(x),...q,active:a,effectiveStatus,plannedQuantity};
 });
 const statusCounts=Object.fromEntries(['open','required','recorded','excluded','review-required','retired'].map(k=>[k,items.filter(x=>x.effectiveStatus===k).length]));
 return {format:'archistudio-room-data-sheet',version:1,sector:s,roomId:id,sourceStatus,sourceReviewed:reviewed,snapshot:snap,current:live,revisions:sh.revisions,revision:sh.revisions.length,items,statusCounts,bimEvidence:sh.bimEvidence?{...sh.bimEvidence,status:sourceStatus==='current'&&sh.bimEvidence.revision===sh.revisions.length?'reference-current':'reference-stale',verification:'User-supplied reconciliation summary; not independently verified against IFC bytes.'}:null,limits:DATA_LIMITATIONS};
}
export function roomDataCSV(r){
 const h=['Sector','Room type ID','Room type','Zone','Scope','Planned count','Count basis','Area method','Area per unit input m²','Width m','Length m','Area basis','Sheet revision','Programme source state','Linked brief state','Requirement ID','Discipline','Requirement','Question','Suggested reviewer','Active','Recorded decision status','Effective status','Decision revision','Responsible reviewer','Evidence / reason','Quantity','Unit','Quantity scope','Quantity basis','Provisional room-type quantity','Drawing / specification reference','BIM evidence SHA-256','BIM reference status'];
 const a=r.snapshot.room;
 return [h,...r.items.map(x=>[r.sector,r.roomId,a.name,a.zone,a.scope,a.count,a.countBasis,a.mode,a.area,a.width,a.length,a.areaBasis,r.revision,r.sourceStatus,r.snapshot.linked.status,x.id,x.discipline,x.title,x.question,x.ownerHint,x.active,x.status,x.effectiveStatus,x.revision,x.owner,x.note,x.quantity,x.unit,x.quantityScope,x.quantityBasis,x.plannedQuantity,x.drawingRef,r.bimEvidence?.source.sha256,r.bimEvidence?.status])].map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
