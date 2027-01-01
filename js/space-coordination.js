// Coordination of explicit authored concept spaces, never a physical enclosure or compliance proof.
import {validateSpaces,spaceSchedule} from './bim-space-authoring.js';
import {stableIFCGuid,validLineage,validGlobalId,MAX_LOCAL_IFC_ID} from './ifc-identity.js';
import {createProgrammeRows} from './space-reconciliation.js';
import {normalizeProgramme} from './room-programme.js';
import {roomDataWorkspace,sheetReport} from './room-data-sheets.js';
import {briefRows} from './precedent-intelligence.js';
import {SECTORS} from './precedent-catalog.js';
import {csvCell} from './ifc-schedule.js';
const sectors=new Set(SECTORS.map(s=>s.id)),own=(o,k)=>Object.hasOwn(o??{},k);
const serial=JSON.stringify,round=n=>Number(n.toFixed(6)),max=4*1024*1024;
const roomID=x=>typeof x==='string'&&/^room-[1-9]\d{0,8}$/.test(x);
const spaceID=x=>Number.isInteger(x)&&x>0&&x<=MAX_LOCAL_IFC_ID;
const text=(x,n,allowBlank=false)=>typeof x==='string'&&x.length<=n&&(allowBlank||!!x.trim())&&!/[\x00-\x1f\x7f\uD800-\uDFFF\uFFFE\uFFFF]/u.test(x);
const num=x=>x===null||typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<=1e12;
const pick=(o,ks)=>Object.fromEntries(ks.map(k=>[k,o[k]]));
const required=(x,n,label)=>{if(!text(x,n))throw Error(label+' is required (maximum '+n+' characters).');return x.trim();};
const scales=['fit','50','100','200'];
export const blankCoordination=()=>({version:1,sector:null,lineage:null,source:null,mappings:[],areaBases:[],scope:null,baseline:null,scale:'100',revision:'P01'});
function unique(rows,key,limit,validate){
 if(!Array.isArray(rows)||rows.length>limit)throw Error('Invalid coordination list or budget.');
 const seen=new Set();return rows.map(r=>{if(!r||!validate(r))throw Error('Invalid coordination record.');if(seen.has(r[key]))throw Error('Duplicate coordination record.');seen.add(r[key]);return {...r};});
}
const baseSpaceFields=['id','guid','code','name','x','y','width','length','height','footprintArea','netFloorArea','reviewed','decision','roomId'];
const baseRoomFields=['id','name','scope','plannedCount','plannedArea','sourceReviewed','mappedCount','knownNetArea','areaCovered','countDelta','areaDelta','areaBasis','dataSheet'];
function baselineRead(b){
 if(b===null)return null;
 if(!b||!text(b.label,32)||!validLineage(b.lineage)||!sectors.has(b.sector)||typeof b.scopeReady!=='boolean')throw Error('Invalid comparison baseline.');
 const spaces=unique(b.spaces,'guid',200,r=>spaceID(r.id)&&validGlobalId(r.guid)&&r.guid===stableIFCGuid(b.lineage,10,r.id)&&text(r.code,32)&&text(r.name,100)&&['unreviewed','stale','assign','exclude'].includes(r.decision)&&(r.roomId===null||roomID(r.roomId))&&typeof r.reviewed==='boolean'&&['x','y','width','length','height','footprintArea','netFloorArea'].every(k=>num(r[k]))).map(r=>pick(r,baseSpaceFields));
 const rooms=unique(b.rooms,'id',48,r=>roomID(r.id)&&text(r.name,100)&&['indoor','external'].includes(r.scope)&&typeof r.sourceReviewed==='boolean'&&['plannedCount','plannedArea','mappedCount','knownNetArea','areaCovered','countDelta','areaDelta'].every(k=>num(r[k]))&&text(r.areaBasis,500,true)&&r.dataSheet&&text(r.dataSheet.state,40)&&['open','required','reviewRequired','recorded','excluded'].every(k=>num(r.dataSheet[k]))).map(r=>({...pick(r,baseRoomFields),dataSheet:pick(r.dataSheet,['state','open','required','reviewRequired','recorded','excluded'])}));
 return {label:b.label,lineage:b.lineage,sector:b.sector,scopeReady:b.scopeReady,spaces,rooms};
}
export function validateCoordination(raw){
 if(!raw||raw.version!==1||!scales.includes(raw.scale)||!text(raw.revision,16)||!(raw.sector===null||sectors.has(raw.sector))||!(raw.lineage===null||validLineage(raw.lineage))||!(raw.source===null||typeof raw.source==='string'&&raw.source.length<=2e6))throw Error('Invalid saved coordination workspace.');
 const mappings=unique(raw.mappings,'spaceId',200,r=>spaceID(r.spaceId)&&text(r.spaceSignature,2000)&&['assign','exclude'].includes(r.kind)&&(r.kind==='assign'?roomID(r.roomId)&&text(r.roomSignature,12000)&&r.reason==='':r.roomId===null&&r.roomSignature===null&&text(r.reason,500))).map(r=>pick(r,['spaceId','spaceSignature','kind','roomId','roomSignature','reason']));
 const areaBases=unique(raw.areaBases,'roomId',48,r=>roomID(r.roomId)&&text(r.basis,500)&&text(r.signature,350000)).map(r=>pick(r,['roomId','basis','signature']));
 const scope=raw.scope===null?null:raw.scope&&text(raw.scope.note,500)&&text(raw.scope.signature,1200000)?pick(raw.scope,['note','signature']):null;
 if(raw.scope!==null&&!scope)throw Error('Invalid scope evidence.');
 const baseline=baselineRead(raw.baseline);
 if(raw.sector===null&&(raw.lineage!==null||raw.source!==null||mappings.length||areaBases.length||scope||baseline)||raw.sector!==null&&(!raw.lineage||!raw.source)||baseline&&(baseline.lineage!==raw.lineage||baseline.sector!==raw.sector))throw Error('Coordination identity or baseline differs.');
 const s={version:1,sector:raw.sector,lineage:raw.lineage,source:raw.source,mappings,areaBases,scope,baseline,scale:raw.scale,revision:raw.revision};
 if(serial(s).length>max)throw Error('Coordination workspace exceeds the 4 Mi-character budget.');
 return s;
}
const currentSector=p=>normalizeProgramme(p.roomProgramme).sector;
const spaceSig=r=>serial(pick(r,['id','code','name','x','y','width','length','height','reviewed','netArea']));
const roomSig=r=>serial(r);
export function initCoordination(p,raw,sector=currentSector(p)){
 const old=validateCoordination(raw??blankCoordination()),s=validateSpaces(p,p.bimSpaces);
 if(sector!==currentSector(p)||!sectors.has(sector))throw Error('Choose the active Room Programme sector.');
 const related=old.lineage===p.ifcLineage&&old.sector===sector;
 return validateCoordination({...blankCoordination(),sector,lineage:p.ifcLineage,source:s.source,baseline:related?old.baseline:null,scale:old.scale,revision:old.revision});
}
function live(p,raw){
 const w=validateCoordination(raw??blankCoordination()),s=validateSpaces(p,p.bimSpaces);
 if(!w.sector||w.lineage!==p.ifcLineage||w.source!==s.source||w.sector!==currentSector(p))throw Error('Coordination source or programme sector changed; explicitly rebind the workspace.');
 const rooms=createProgrammeRows(p.roomProgramme,w.sector,p.clientBrief).rooms;
 const spaces=spaceSchedule(p,s);
 return {w,rooms,spaces};
}
export function recordMapping(p,raw,id,decision){
 const {w,rooms,spaces}=live(p,raw);
 if(!spaceID(id))throw Error('Invalid occurrence ID.');
 const s=spaces.find(r=>r.id===id);w.mappings=w.mappings.filter(r=>r.spaceId!==id);
 if(decision?.kind==='unreviewed')return validateCoordination(w);
 if(!s||!s.reviewed)throw Error('Review a current authored footprint and height first.');
 let m={spaceId:id,spaceSignature:spaceSig(s),kind:decision?.kind,roomId:null,roomSignature:null,reason:''};
 if(m.kind==='assign'){
  const r=rooms.find(r=>r.id===decision.roomId&&r.scope==='indoor');if(!r)throw Error('Choose an indoor room type.');
  m.roomId=r.id;m.roomSignature=roomSig(r);
 }else if(m.kind==='exclude')m.reason=required(decision.reason,500,'Exclusion reason');
 else throw Error('Choose an assignment or reasoned exclusion.');
 w.mappings.push(m);return validateCoordination(w);
}
function decisions(l){
 const {w,spaces,rooms}=l;
 return spaces.map(s=>{
  const m=w.mappings.find(r=>r.spaceId===s.id),r=rooms.find(r=>r.id===m?.roomId);
  const fresh=!!m&&s.reviewed&&m.spaceSignature===spaceSig(s)&&(m.kind==='exclude'||r?.scope==='indoor'&&m.roomSignature===roomSig(r));
  return {...s,tag:'S-'+s.id,guid:stableIFCGuid(w.lineage,10,s.id),decision:!m?'unreviewed':fresh?m.kind:'stale',roomId:m?.roomId??null,roomName:r?.name??null,reason:m?.reason??''};
 });
}
const orphanIDs=l=>l.w.mappings.filter(m=>!l.spaces.some(s=>s.id===m.spaceId)).map(m=>m.spaceId);
const scopeSig=(l,d)=>serial({rooms:l.rooms,spaces:d.map(s=>[spaceSig(s),s.decision,s.roomId,s.reason]),orphans:orphanIDs(l)});
const areaSig=(r,mapped)=>serial({room:r,spaces:mapped.map(s=>[spaceSig(s),s.roomId])});
function allReviewed(l,d){return d.length>0&&d.every(s=>s.reviewed&&['assign','exclude'].includes(s.decision))&&!orphanIDs(l).length;}
export function confirmScope(p,raw,note){
 const l=live(p,raw),d=decisions(l);if(!allReviewed(l,d))throw Error('Review every current occurrence or reasoned exclusion and clear deleted mappings first.');
 l.w.scope={note:required(note,500,'Scope review note'),signature:scopeSig(l,d)};return validateCoordination(l.w);
}
export function confirmAreaBasis(p,raw,id,basis){
 const l=live(p,raw),r=l.rooms.find(r=>r.id===id&&r.scope==='indoor');if(!r||!r.sourceReviewed||r.plannedArea===null)throw Error('Review a current indoor planned area first.');
 const mapped=decisions(l).filter(s=>s.decision==='assign'&&s.roomId===id);
 if(!mapped.length||mapped.some(s=>s.netFloorArea===null))throw Error('Complete author-confirmed net area coverage is required for this room type.');
 l.w.areaBases=l.w.areaBases.filter(b=>b.roomId!==id);l.w.areaBases.push({roomId:id,basis:required(basis,500,'Comparable area basis'),signature:areaSig(r,mapped)});
 return validateCoordination(l.w);
}
export function setCoordinationDrawing(raw,scale,revision){
 return validateCoordination({...validateCoordination(raw),scale,revision:required(revision,16,'Drawing revision')});
}
function dataSheet(p,w,id,sheets){
 const sh=sheets.find(s=>s.id===id);
 if(!sh)return {summary:{state:'missing',open:null,required:null,reviewRequired:null,recorded:null,excluded:null},pendingRequirements:null};
 const d=sheetReport(p.roomDataSheets,p.roomProgramme,p.clientBrief,w.sector,id),c=d.statusCounts;
 return {summary:{state:d.sourceStatus!=='current'?d.sourceStatus:!d.sourceReviewed?'review':c.open||c.required||c['review-required']?'review':'recorded',open:c.open,required:c.required,reviewRequired:c['review-required'],recorded:c.recorded,excluded:c.excluded},pendingRequirements:d.items.filter(x=>['open','required','review-required'].includes(x.effectiveStatus)).map(x=>pick(x,['id','discipline','title','effectiveStatus','drawingRef']))};
}
const compactSpace=r=>pick(r,baseSpaceFields);
const compactRoom=r=>pick(r,baseRoomFields);
function compare(before,after,key){
 const a=new Map(before.map(r=>[r[key],r])),b=new Map(after.map(r=>[r[key],r])),diff=[];
 for(const id of new Set([...a.keys(),...b.keys()])){
  const x=a.get(id),y=b.get(id);if(serial(x)===serial(y))continue;
  diff.push({[key]:id,kind:!x?'added':!y?'removed':'changed',before:x??null,after:y??null,fields:!x||!y?[]:Object.keys(y).filter(k=>serial(x[k])!==serial(y[k]))});
 }return diff;
}
export function buildCoordinationReport(p,raw=p.spaceCoordination){
 const l=live(p,raw),{w,rooms}=l,d=decisions(l),orphanMappings=orphanIDs(l);
 const scopeReady=allReviewed(l,d)&&w.scope?.signature===scopeSig(l,d);
 const sheets=roomDataWorkspace(p.roomDataSheets,w.sector).sheets;
 const rows=rooms.map(r=>{
  const mapped=d.filter(s=>s.decision==='assign'&&s.roomId===r.id),covered=mapped.filter(s=>s.netFloorArea!==null),knownNetArea=covered.length?round(covered.reduce((a,s)=>a+s.netFloorArea,0)):null;
  const basis=w.areaBases.find(b=>b.roomId===r.id),areaBasis=basis&&basis.signature===areaSig(r,mapped)?basis.basis:'';
  const countReady=r.scope==='indoor'&&scopeReady&&r.sourceReviewed&&r.count!==null;
  const countDelta=countReady?mapped.length-r.count:null,areaDelta=countReady&&r.plannedArea!==null&&!!areaBasis&&mapped.length>0&&covered.length===mapped.length?round(knownNetArea-r.plannedArea):null;
  const reasons=[];
  if(r.scope!=='indoor')reasons.push('External scope not compared');
  if(!scopeReady)reasons.push('Complete current scope review');
  if(!r.sourceReviewed)reasons.push('Linked brief needs review');
  if(r.count===null)reasons.push('Planned count unknown');
  if(r.plannedArea===null)reasons.push('Planned area unknown');
  if(!mapped.length||covered.length!==mapped.length)reasons.push('Net area coverage incomplete');
  if(!areaBasis)reasons.push('Comparable area basis unconfirmed');
  const {summary:sheet,pendingRequirements}=dataSheet(p,w,r.id,sheets);if(sheet.state!=='recorded')reasons.push('Room data sheet '+sheet.state);
  return {id:r.id,name:r.name,scope:r.scope,sourceReviewed:r.sourceReviewed,plannedCount:r.count,plannedArea:r.plannedArea,mappedCount:mapped.length,areaCovered:covered.length,knownNetArea,countDelta,areaDelta,areaBasis,dataSheet:sheet,pendingRequirements,reasons};
 });
 const briefs=briefRows(p.clientBrief,w.sector),briefOpenItems=briefs.filter(r=>['open','required'].includes(r.decision.status)).map(r=>({id:r.id,title:r.title,status:r.decision.status})),briefOpen=briefOpenItems.length;
 const baseline=w.baseline,revision=baseline?{label:baseline.label,scopeWasReady:baseline.scopeReady,spaces:compare(baseline.spaces,d.map(compactSpace),'guid'),rooms:compare(baseline.rooms,rows.map(compactRoom),'id')}:null;
 return {format:'archistudio-space-coordination',version:1,sector:w.sector,revisionLabel:w.revision,scale:w.scale,scopeReady:!!scopeReady,scopeNote:w.scope?.note??'',orphanMappings,briefOpen,briefOpenItems,spaces:d,rows,revision,limits:'Current authored concept occurrences and explicit reviewed programme targets only. Unconfirmed quantities and deltas are unknown. No physical room completeness, statutory measurement, room data compliance or professional approval.'};
}
export function captureBaseline(p,raw,label){
 const w=validateCoordination(raw),r=buildCoordinationReport(p,w);w.baseline={label:required(label,32,'Baseline label'),lineage:w.lineage,sector:w.sector,scopeReady:r.scopeReady,spaces:r.spaces.map(compactSpace),rooms:r.rows.map(compactRoom)};return validateCoordination(w);
}
export function coordinationCSV(r){
 const h=['Drawing tag','GlobalId','Occurrence code','Name','Decision','Programme type','Room type ID','Footprint m² (geometric)','Confirmed concept net m²','Reviewed footprint','Exclusion reason','Sector','Revision'];
 return [h,...r.spaces.map(s=>[s.tag,s.guid,s.code,s.name,s.decision,s.roomName,s.roomId,s.footprintArea,s.netFloorArea,s.reviewed,s.reason,r.sector,r.revisionLabel])].map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
export function programmeCoordinationCSV(r){
 return [['Room type ID','Room type','Scope','Planned count','Mapped count','Count delta','Planned area m²','Known confirmed net subtotal m²','Area coverage count','Area delta m²','Comparable basis','Room data sheet status','Open','Required','Review required','Recorded','Excluded','Reasons'],...r.rows.map(s=>[s.id,s.name,s.scope,s.plannedCount,s.mappedCount,s.countDelta,s.plannedArea,s.knownNetArea,s.areaCovered,s.areaDelta,s.areaBasis,s.dataSheet.state,s.dataSheet.open,s.dataSheet.required,s.dataSheet.reviewRequired,s.dataSheet.recorded,s.dataSheet.excluded,s.reasons.join(' | ')])].map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
}

export function coordinationRequirementsCSV(r){
 const rows=[['Register source','Room type ID','Room type','Requirement ID','Discipline','Requirement / discovery prompt','Review status','User-entered drawing reference (unverified)']];
 for(const item of r.briefOpenItems)rows.push(['Client brief','','',item.id,'',item.title,item.status,'']);
 for(const room of r.rows){
  if(room.pendingRequirements===null)rows.push(['Room data sheet',room.id,room.name,'','','No room data sheet captured; individual requirement coverage unknown','missing','']);
  else {
   if(room.dataSheet.state!=='recorded'&&!room.pendingRequirements.length)rows.push(['Room data sheet',room.id,room.name,'','','Review current sheet scope and linked requirements',room.dataSheet.state,'']);
   for(const x of room.pendingRequirements)rows.push(['Room data sheet',room.id,room.name,x.id,x.discipline,x.title,x.effectiveStatus,x.drawingRef]);
  }
 }
 return rows.map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
