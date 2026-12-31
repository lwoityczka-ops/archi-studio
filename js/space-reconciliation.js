// Explicit user review; never constructs, measures or changes physical room geometry.
import {programmeWorkspace,sourceState} from './room-programme.js';
import {csvCell} from './ifc-schedule.js';
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const trimmed=(x,n=500)=>typeof x==='string'?x.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,n):'';
const key=x=>typeof x==='string'?x.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase():'';
const round=x=>Math.round(x*1e6)/1e6;
export const REVIEW_LIMITS=Object.freeze([
 'Published IFC occurrence net floor area, not independently measured area, GFA, BOQ or regulatory compliance.',
 'Each IFC space is an occurrence, not evidence of a distinct physically constructed room. Review overlap, scope, omissions and source quality.',
 'Counts and variances are planning comparisons of this explicitly reviewed source, not proof of missing physical rooms.',
 'Only a single positive canonical NetFloorArea with normalized m² is eligible; gross, type, duplicate, shared, unresolved and unsupported evidence is not substituted.',
 'External programme types and extra area allowances are not reconciled. No native PLN/RVT, geometry changes or clinical/accessibility assessment.'
]);
export function createProgrammeRows(raw,sector,brief){
 const w=programmeWorkspace(raw,sector);
 return {sector,rooms:w.rooms.map(r=>{
  const state=sourceState(r,brief,sector),reviewed=!r.source||(state.status==='unchanged'&&state.current?.decision.status==='confirmed');
  const unit=r.mode==='area'?r.area:r.mode==='dimensions'?r.width*r.length:null;
  return {...r,plannedArea:r.count===null||unit===null?null:round(r.count*unit),sourceState:state,sourceReviewed:reviewed};
 })};
}
export function suggestRoomType(space,programme){
 if(space.blockers.length)return null;
 const keys=new Set([key(space.name),key(space.longName)].filter(Boolean));
 const found=programme.rooms.filter(r=>r.scope==='indoor'&&keys.has(key(r.name)));
 return found.length===1?found[0].id:null;
}
function checkedDecision(space,programme,d){
 if(!d||d.kind==='unreviewed')return null;
 if(d.kind==='exclude'){const reason=trimmed(d.reason);if(!reason)throw Error('An exclusion reason is required.');return {kind:'exclude',reason};}
 if(d.kind!=='assign')throw Error('Invalid review decision.');
 if(space.blockers.length)throw Error('Assignment blocked: '+space.blockers.join('; '));
 if(!programme.rooms.some(r=>r.id===d.roomId&&r.scope==='indoor'))throw Error('Choose an indoor programme type.');
 return {kind:'assign',roomId:d.roomId};
}
export function recordAssignment(old,inventory,programme,spaceId,decision){
 if(!(old instanceof Map))throw Error('Invalid session mapping.');
 const space=inventory.spaces.find(s=>s.id===spaceId);if(!space)throw Error('Space is not in the selected source.');
 const d=checkedDecision(space,programme,decision),result=new Map(old);
 if(d)result.set(spaceId,d);else result.delete(spaceId);
 return result;
}
export function buildSpaceReconciliation(inventory,programme,decisions,review,source){
 if(!(decisions instanceof Map)||!inventory||!Array.isArray(inventory.spaces)||inventory.spaces.length>2500||!programme||!Array.isArray(programme.rooms)||programme.rooms.length>48)throw Error('Invalid bounded reconciliation inputs.');
 if(typeof source?.sha256!=='string'||!/^[a-f0-9]{64}$/.test(source.sha256)||!trimmed(source.fileName,255))throw Error('Verified source SHA-256 and filename required.');
 const ids=new Set(inventory.spaces.map(s=>s.id));if(ids.size!==inventory.spaces.length||[...decisions.keys()].some(id=>!ids.has(id)))throw Error('Mapping does not match the selected source.');
 const groups=new Map(programme.rooms.map(r=>[r.id,[]]));
 let excluded=0,unreviewed=0,assigned=0;
 const spaces=inventory.spaces.map(s=>{
  const decision=checkedDecision(s,programme,decisions.get(s.id));
  if(!decision)unreviewed++;else if(decision.kind==='exclude')excluded++;else{assigned++;groups.get(decision.roomId).push(s);}
  return {...s,suggestion:suggestRoomType(s,programme),decision:decision??{kind:'unreviewed'}};
 });
 const scopeNote=trimmed(review?.scopeNote),scopeConfirmed=review?.scopeConfirmed===true&&!!scopeNote;
 const ready=scopeConfirmed&&unreviewed===0&&spaces.length>0;
 const rows=programme.rooms.map(r=>{
  const mapped=groups.get(r.id),published=mapped.filter(s=>s.netArea.status==='published'&&finite(s.netArea.value)&&s.netArea.value>0);
  const subtotal=published.length?round(published.reduce((sum,s)=>sum+s.netArea.value,0)):null;
  const methods=[...new Set(published.map(s=>s.netArea.quantity.method))];
  const areaBasis=trimmed(Object.hasOwn(review?.areaBases??{},r.id)?review.areaBases[r.id]:'');
  const reasons=[];
  if(r.scope!=='indoor')reasons.push('External scope — not compared');
  if(!ready)reasons.push('Review complete source scope and all space decisions');
  if(!r.sourceReviewed)reasons.push('Linked client requirement not current and confirmed');
  if(r.count===null)reasons.push('Planned count unknown');
  const countReady=r.scope==='indoor'&&ready&&r.sourceReviewed&&r.count!==null;
  const countDelta=countReady?mapped.length-r.count:null;
  if(r.plannedArea===null)reasons.push('Planned area unknown');
  if(!areaBasis)reasons.push('Area comparability basis not recorded');
  if(!mapped.length)reasons.push('No mapped space area');
  else if(published.length!==mapped.length)reasons.push('Incomplete positive published net area coverage');
  if(methods.length>1)reasons.push('Mixed published methods of measurement');
  const areaReady=countReady&&r.plannedArea!==null&&!!areaBasis&&mapped.length>0&&published.length===mapped.length&&methods.length===1&&subtotal!==null;
  const areaDelta=areaReady?round(subtotal-r.plannedArea):null;
  return {...r,mappedCount:mapped.length,areaCovered:published.length,knownNetArea:subtotal,methods,areaComparabilityBasis:areaBasis,countDelta,areaDelta,
   countStatus:r.scope!=='indoor'?'Not compared':countDelta===null?'Pending / unknown':countDelta<0?'Fewer assigned occurrences':countDelta>0?'More assigned occurrences':'Count matches',
   areaStatus:r.scope!=='indoor'?'Not compared':areaDelta===null?'Pending / unknown':areaDelta<0?'Below planned total':areaDelta>0?'Above planned total':'Area totals match',reviewReasons:[...new Set(reasons)]};
 });
 return {format:'archistudio-ifc-space-reconciliation',version:1,source:{fileName:trimmed(source.fileName,255),sha256:source.sha256,schema:inventory.schema,records:inventory.records,scope:inventory.scope},sector:programme.sector,scopeReview:{confirmed:scopeConfirmed,note:scopeNote,ready},total:spaces.length,assigned,excluded,unreviewed,rows,spaces,limits:REVIEW_LIMITS};
}
const csv=rows=>rows.map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n';
export function spaceSummaryCSV(report){
 const h=['Source file','SHA-256','Sector','Room type ID','Room type','Scope','Planned count','Count basis','Planned total area m²','Planned area basis','Brief source status','Linked requirement current and confirmed','Mapped count','Count delta (mapped minus planned)','Count status','Published net area coverage count','Known published subtotal m²','Area delta (published minus planned) m²','Area status','Area comparison basis','Published methods','Source scope confirmed','Source scope note','Review reasons'];
 return csv([h,...report.rows.map(r=>[report.source.fileName,report.source.sha256,report.sector,r.id,r.name,r.scope,r.count,r.countBasis,r.plannedArea,r.areaBasis,r.sourceState.status,r.sourceReviewed,r.mappedCount,r.countDelta,r.countStatus,r.areaCovered,r.knownNetArea,r.areaDelta,r.areaStatus,r.areaComparabilityBasis,r.methods.join(' | '),report.scopeReview.confirmed,report.scopeReview.note,r.reviewReasons.join(' | ')])]);
}
export function spaceEvidenceCSV(report){
 const names=new Map(report.rows.map(r=>[r.id,r.name])),h=['Source file','SHA-256','Space STEP ID','GlobalId','Name','LongName','Storey STEP ID','Storey','Represented','Decision','Room type ID','Room type','Exclusion reason','Assignment blockers','Warnings','Net area status','Selected net area m²','Quantity origin','Set STEP ID','Quantity set','Quantity STEP ID','Quantity name','Quantity kind','Method','Raw value','Source unit','Unit source','Unit STEP ID','Normalized value','Normalized unit','Unsupported quantity count'];
 const lines=[h];for(const s of report.spaces){
  for(const q of s.areaEvidence.length?s.areaEvidence:[null])lines.push([report.source.fileName,report.source.sha256,s.id,s.guid,s.name,s.longName,s.storeyId,s.storeyName,s.represented,s.decision.kind,s.decision.roomId,names.get(s.decision.roomId),s.decision.reason,s.blockers.join(' | '),s.warnings.join(' | '),s.netArea.status,s.netArea.value,q?.origin,q?.setId,q?.setName,q?.id,q?.name,q?.kind,q?.method,q?.raw,q?.sourceUnit,q?.unitSource,q?.unitId,q?.normalized,q?.normalizedUnit,s.unsupportedQuantities]);
 }return csv(lines);
}
