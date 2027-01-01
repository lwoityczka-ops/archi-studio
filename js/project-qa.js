import {validateDocuments,documentSources,buildDocumentReport} from './document-coordination.js';
import {validateIssueRegister,issueSources,buildIssueReport,localIssueDate} from './architectural-issues.js';
import {buildCoordinationReport,validateCoordination} from './space-coordination.js';
import {prepareCoordinationDrawing} from './space-coordination-pdf.js';
import {spaceStatus,spaceSchedule,validateSpaces} from './bim-space-authoring.js';
// Read-only scoped evidence, not an issue approval or a model equivalence proof.
import {validateShellProject} from './concept-shell.js';
import {validateIFCProject} from './bim.js';
import {validLineage} from './ifc-identity.js';
import {sourceSnapshot,sceneSourceStatus,validateVisualScene} from './visual-scene.js';
import {sequenceStatus,validateSequence} from './cinematic-walkthrough.js';
import {technicalStatus} from './technical-drawings.js';
import {snapshotPlan,tidy} from './sheet-model.js';
import {prepareSheets} from './sheet-pdf.js';
import {normalizeBrief,briefRows,briefSummary} from './precedent-intelligence.js';
import {normalizeProgramme} from './room-programme.js';
import {createProgrammeRows} from './space-reconciliation.js';
import {roomDataWorkspace,sheetReport} from './room-data-sheets.js';
export const QA_KINDS=Object.freeze({ifc:'Concept IFC',ifcSpaces:'IFC with authored spaces',coordinationPDF:'Coordinated space drawing PDF',issuesPDF:'Architectural issue register PDF',documentsPDF:'Drawing and specification register PDF',textured:'Textured shell GLB',scene:'Scene GLB',cinematic:'Cinematic GLB',sheets:'Presentation PDF',spaces:'IFC space-review JSON'});
export const QA_MAX_FILE=64*1024*1024;
const MAX_BINDING=16*1024*1024;
const assumed=p=>!!((p.planImage&&!(Number.isFinite(p.imgMetersPerPixel)&&p.imgMetersPerPixel>0))||p.importMeta?.unitAssumed);
const known=k=>Object.hasOwn(QA_KINDS,k);
const hashText=async s=>hashBytes(new TextEncoder().encode(s));
async function hashBytes(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');}
const hashSyntax=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const pick=(o,keys)=>Object.fromEntries(keys.map(k=>[k,o[k]]));
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const rows=(p,s)=>createProgrammeRows(p.roomProgramme,s,p.clientBrief);
function identity(p){if(!validLineage(p.ifcLineage))throw Error('Valid project lineage required.');return {lineage:p.ifcLineage,name:String(p.projectName??'').slice(0,120)};}
function sheetBinding(s){
 if(!s?.config||s.foreign)throw Error('Capture a current project sheet assembly first.');
 // Capture object URLs are unique session identities for immutable Blob content, not exported.
 return {config:s.config,plan:s.plan,planBinding:s.planBinding,technical:s.technical,views:s.views.map(v=>pick(v,['width','height','title','source','detail','finishes','url'])),schedule:s.schedule};
}
export function qaBinding(p,kind,context=null){
 const project=identity(p);let inputs;
 if(kind==='documentsPDF'){
  inputs={register:validateDocuments(p.documentCoordination),sources:documentSources(p)};
 }else if(kind==='issuesPDF'){
  inputs={register:validateIssueRegister(p.architecturalIssues),sources:issueSources(p),today:context?.today??localIssueDate()};
 }else if(kind==='coordinationPDF'){
  inputs={drawing:prepareCoordinationDrawing(p),workspace:validateCoordination(p.spaceCoordination)};
 }else if(kind==='ifcSpaces'){
  inputs={base:qaBinding(p,'ifc'),spaces:validateSpaces(p,p.bimSpaces,{requireReview:true})};
 }else if(kind==='ifc'){
  validateIFCProject(p);if(assumed(p))throw Error('Provisional units.');
  inputs={wallHeight:p.wallHeight,wallThickness:p.wallThickness,matWalls:String(p.matWalls||'Unspecified').slice(0,60),northConfirmed:!!p.northConfirmed,northDeg:p.northConfirmed?p.northDeg:null,
   walls:p.walls.map(w=>pick(w,['id','x1','y1','x2','y2'])),doors:p.doors.map(o=>pick(o,['id','wallId','t','width','height'])),windows:p.windows.map(o=>pick(o,['id','wallId','t','width','sill','height']))};
 }else if(kind==='spaces'){
  const sector=context?.sector,sourceSHA256=context?.source?.sha256??context?.sourceSHA256;if(!hashSyntax(sourceSHA256))throw Error('Space evidence source hash missing.');
  inputs={programme:rows(p,sector),sourceSHA256};
 }else if(kind==='sheets'){
  inputs={assembly:sheetBinding(context),currentPlan:context.plan?snapshotPlan(p):null,currentShell:context.technical.length?sourceSnapshot(p):null,provisional:assumed(p)};
 }else if(['textured','scene','cinematic'].includes(kind)){
  inputs={source:sourceSnapshot(p),provisional:assumed(p),matWalls:p.matWalls,matFloor:p.matFloor};
  if(kind!=='textured')inputs.scene=validateVisualScene(p,p.visualScene);
  if(kind==='cinematic')inputs.sequence=validateSequence(p,p.visualScene,p.cinematicSequence);
 }else throw Error('Unsupported QA evidence type.');
 const binding=JSON.stringify({kind,project,inputs});
 if(binding.length>MAX_BINDING)throw Error('QA source snapshot exceeds budget.');
 return binding;
}
export function createQARegistry(){
 let epoch=0;const latest=new Map(),receipts=new Map();
 function begin(kind,makeBinding,meta={}){
  if(!known(kind))return async()=>{};
  const generation=epoch,token=Symbol();latest.set(kind,token);
  let binding;try{binding=makeBinding();}catch{return async()=>{};}
  const source=kind==='spaces'?{sourceSHA256:meta.sourceSHA256,sector:meta.sector,total:meta.total,unreviewed:meta.unreviewed,ready:meta.ready===true,differences:meta.differences??null,pending:meta.pending??null}:null;
  return async(blob,name)=>{
   if(epoch!==generation||latest.get(kind)!==token)return;
   const live=()=>epoch===generation&&latest.get(kind)===token;
   try{
    if(!(blob instanceof Blob)||blob.size<1||blob.size>QA_MAX_FILE)throw Error('Evidence exceeds 64 MiB or is empty.');
    receipts.set(kind,{kind,binding,state:'pending'});
    const [sha256,inputSHA256]=await Promise.all([blob.arrayBuffer().then(hashBytes),hashText(binding)]);
    if(live())receipts.set(kind,{kind,binding,state:'recorded',sha256,inputSHA256,bytes:blob.size,name:tidy(name,160),source,verified:false});
   }catch(e){if(live())receipts.set(kind,{kind,binding,state:'unavailable',reason:'Local hashing failed or evidence exceeded the budget.'});}
  };
 }
 return {begin,reset(){epoch++;latest.clear();receipts.clear();},
  entries(){return [...receipts.values()].map(x=>({...x,source:x.source?{...x.source}:null}));},
  async verifyFile(blob){
   if(!(blob instanceof Blob)||blob.size<1||blob.size>QA_MAX_FILE)throw Error('Select a nonempty file up to 64 MiB.');
   const generation=epoch,sha=await hashBytes(await blob.arrayBuffer());if(epoch!==generation)return [];
   const matched=[];for(const [kind,r] of receipts)if(r.state==='recorded'&&r.sha256===sha&&r.bytes===blob.size){receipts.set(kind,{...r,verified:true});matched.push(kind);}
   return matched;
  }};
}
export function inspectSheetAssembly(p,s){
 if(!s||!s.plan&&!s.technical?.length&&!s.views?.length&&!s.schedule)return {state:'missing',detail:'No sheet captures in this session.'};
 if(s.foreign)return {state:'stale',detail:'Captures predate this project load; clear and recapture before export.'};
 try{
  const stalePlan=s.plan&&!equal(s.plan,snapshotPlan(p)),staleTechnical=s.technical.filter(d=>technicalStatus(p,d)!=='current').length;
  if(stalePlan||staleTechnical)return {state:'stale',detail:'Recapture changed plan (including room labels) or technical views.',stalePlan:!!stalePlan,staleTechnical};
  if(s.plan&&s.technical.length&&!s.planBinding)return {state:'blocked',detail:'Mixed technical views require bound plan source.'};
  const {pages,metrics}=prepareSheets(s.config,s),vector=pages.filter(x=>['plan','technical'].includes(x.kind)),scale=vector.length?(s.config.planScale==='fit'?'Fit / NTS':vector[0].placement.scaleLabel):'NTS';
  const unlinked=s.views.length+Number(!!s.schedule);
  return {state:unlinked||scale.includes('NTS')||s.plan?.omittedLabels?'review':'current',detail:unlinked?'Raster views / published IFC schedule have no verified common source.':scale.includes('NTS')?'Not to scale; review purpose.':s.plan?.omittedLabels?'Some room labels lie outside captured plan bounds; review omissions.':'Vector captures match checked model inputs and fit requested scale; inspect actual PDF.',
   pages:pages.length,vectorPages:vector.length,paperMm:[metrics.w,metrics.h],scale,revision:tidy(s.config.revision,16),unlinked,omittedLabels:s.plan?.omittedLabels??0};
 }catch(e){return {state:'blocked',detail:'Sheet layout or capture validation failed. Recheck units, source and scale.'};}
}
export async function buildProjectQA(p,sheet,registry){
 const checks=[],add=(id,title,state,detail,metrics)=>checks.push({id,title,state,detail,...(metrics?{metrics}:{})});
 let shellHash=null,projectHash=null;try{projectHash=hashText(identity(p).lineage);}catch{}
 try{
  const v=validateShellProject(p);const snapshot=sourceSnapshot(p);shellHash=hashText(snapshot);
  add('shell','Concept shell','current','Shell validator accepted wall and opening IDs, dimensions, host relationships and bounds. Not a full topology check.',
   {walls:p.walls.length,doors:p.doors.length,windows:p.windows.length,wallHeightM:p.wallHeight,wallThicknessM:p.wallThickness,wallCentrelineBoundsM:v.bounds});
 }catch{add('shell','Concept shell',p.walls?.length?'blocked':'missing','No valid bounded concept wall/opening shell.');}
 add('units','Metric provenance',assumed(p)?'blocked':'review',assumed(p)?'Source scale or DXF unit is provisional. Do not issue fixed-scale or measured evidence.':'Model uses metres. Confirm critical dimensions against approved source; no survey proof.');
 try{validateIFCProject(p);identity(p);if(assumed(p))throw Error('provisional');add('ifc','IFC export preconditions','current','Concept IFC4 writer preconditions accepted. Single-storey walls/openings; no native BIM or independent geometry acceptance.');}
 catch{add('ifc','IFC export preconditions','blocked','Resolve geometry, opening hosts, units and persistent identity before export.');}
 add('north','Orientation',p.northConfirmed&&Number.isFinite(p.northDeg)?'current':'review',p.northConfirmed&&Number.isFinite(p.northDeg)?'North explicitly recorded by user; not surveyed.':'Confirm applicable north and coordinate datum.');
 const siteGrid=!!(p.site&&Number.isFinite(p.site.lat)&&Number.isFinite(p.site.lon)&&Number.isInteger(p.site.n)&&Array.isArray(p.site.values)&&p.site.values.length>0);
 add('site','Site / terrain','review',siteGrid?'Elevation samples present; verify survey, datum, boundaries and terrain assumptions.':'No bounded elevation grid recorded; establish site context if applicable.');
 add('services','Building services','review','Schematic counts only; coordinate with engineers and confirm whether systems are required.',{electrical:Array.isArray(p.services?.electrical?.items)?p.services.electrical.items.length:0,drainage:Array.isArray(p.services?.drainage?.items)?p.services.drainage.items.length:0});
 add('parking','Access and parking','review','Verify applicability, boundary, manoeuvring, accessible and emergency routes; no swept-path or compliance verification.',{modelledBays:Array.isArray(p.parking?.bays)?p.parking.bays.length:0});
 const brief=normalizeBrief(p.clientBrief),programme=normalizeProgramme(p.roomProgramme),sector=programme.sector,b=briefSummary(briefRows(brief,sector)),pr=rows(p,sector),rooms=pr.rooms;
 add('brief','Client scope',b.unresolved?'review':'current',b.unresolved?'Resolve open/required briefing prompts with responsible parties.':'All starter prompts have recorded decisions; not approval.',{sector,...b});
 const unresolved=rooms.filter(r=>!r.sourceReviewed||r.count===null||r.plannedArea===null).length;
 add('programme','Room programme',!rooms.length?'missing':unresolved?'review':'current',!rooms.length?'Define actual room types; no inferred programme.':unresolved?'Review linked brief, count and area basis.':'Programme counts/areas recorded; not measured BIM.',{sector,types:rooms.length,unresolved});
 const authored=spaceStatus(p,p.bimSpaces);
 let authoredMetrics;
 if(['current','review'].includes(authored)){const sr=spaceSchedule(p,p.bimSpaces);authoredMetrics={spaces:sr.length,reviewed:sr.filter(x=>x.reviewed).length,netAreaConfirmed:sr.filter(x=>x.netFloorArea!==null).length};}
 add('authored-spaces','Authored BIM spaces',authored==='empty'?'missing':authored==='current'&&authoredMetrics.netAreaConfirmed<authoredMetrics.spaces?'review':authored,authored==='empty'?'No explicitly authored spaces; room labels and programme are not geometry.':authored==='stale'?'Source changed; rebind and review every space.':authored==='blocked'?'Invalid source or authoring state.':'Explicit rectangles screened against full wall envelopes and overlap; author review only. Unconfirmed net areas remain unknown.',authoredMetrics);
 if(!p.spaceCoordination?.sector)add('space-coordination','Space and drawing coordination','missing','No saved source-bound coordination workspace.');
 else try{
  const r=buildCoordinationReport(p),d=prepareCoordinationDrawing(p),unreviewed=r.spaces.filter(s=>['unreviewed','stale'].includes(s.decision)).length,pending=r.rows.filter(s=>s.scope==='indoor'&&(s.countDelta===null||s.areaDelta===null||s.countDelta!==0||s.areaDelta!==0||s.dataSheet.state!=='recorded')).length;
  add('space-coordination','Space and drawing coordination',r.scopeReady&&!unreviewed&&!pending&&!r.briefOpen&&!d.tags.some(t=>!t.drawn)?'current':'review','Reviewed assignment and plan tags are evidence only; compare explicit planning targets, area coverage, room data decisions and actual drawing. Not physical completeness or approval.',{spaces:r.spaces.length,unreviewed,pending,briefOpen:r.briefOpen,unprintedTags:d.tags.filter(t=>!t.drawn).length,scale:d.placement.scaleLabel});
 }catch{add('space-coordination','Space and drawing coordination','stale','Source/sector changed, drawing scale does not fit, or saved inputs need review. Rebind or correct the current workspace.');}
 const sheetRows=roomDataWorkspace(p.roomDataSheets,sector).sheets,missing=rooms.filter(r=>!sheetRows.some(s=>s.id===r.id)).length;
 let stale=0,open=0,recorded=0,retired=0,unverifiedReferences=0;
 for(const sh of sheetRows){const report=sheetReport({version:1,workspaces:{[sector]:{sheets:[sh]}}},programme,brief,sector,sh.id);if(report.sourceStatus!=='current'||!report.sourceReviewed)stale++;open+=report.statusCounts.open+report.statusCounts.required+report.statusCounts['review-required'];recorded+=report.statusCounts.recorded;retired+=report.statusCounts.retired;if(report.bimEvidence)unverifiedReferences++;}
 add('room-data','Room data sheets',!sheetRows.length?'missing':stale?'stale':missing||open?'review':'current','Review coverage, stale decisions and specialist requirements; linked IFC summaries remain user-supplied.',{sheets:sheetRows.length,missing,stale,open,recorded,retired,unverifiedReferences});
 const ss=sceneSourceStatus(p,p.visualScene);
 if(ss==='empty')add('scene','Visual scene','missing','Create a source-bound scene and camera recipes.');
 else if(ss==='changed')add('scene','Visual scene','stale','Source shell changed; recreate scene explicitly.');
 else try{const s=validateVisualScene(p,p.visualScene);add('scene','Visual scene',s.shots.length?'current':'review','Scene recipe validated; actual render appearance, staging and product choices require review.',{shots:s.shots.length,objects:s.objects.length,wallFinishes:s.wallFinishes.length});}catch{add('scene','Visual scene','blocked','Scene source or recipe invalid.');}
 const cs=sequenceStatus(p,p.visualScene,p.cinematicSequence);
 if(cs==='empty')add('cinematic','Walkthrough','missing','No saved cinematic sequence.');
 else if(cs==='changed')add('cinematic','Walkthrough','stale','Source or scene changed; replace sequence explicitly.');
 else try{const c=validateSequence(p,p.visualScene,p.cinematicSequence);const frames=c.clips.reduce((n,c)=>n+c.frames,0);add('cinematic','Walkthrough',frames?'current':'review','Camera path recipe screened against conservative envelopes, not full clearance or actual encoded media.',{clips:c.clips.length,frames,fps:24});}catch{add('cinematic','Walkthrough','blocked','Invalid camera sequence.');}
 const sh=inspectSheetAssembly(p,sheet);add('sheets','Presentation assembly',sh.state,sh.detail,pick(sh,['pages','vectorPages','paperMm','scale','revision','unlinked','omittedLabels','stalePlan','staleTechnical']));
 const entries=registry.entries(),receipts=Object.entries(QA_KINDS).map(([kind,title])=>{
  const e=entries.find(r=>r.kind===kind);if(!e)return {kind,title,state:'missing'};
  if(e.state!=='recorded')return {kind,title,state:e.state,reason:e.reason};
  let current=false;try{current=qaBinding(p,kind,kind==='sheets'?sheet:kind==='spaces'?e.source:null)===e.binding;if(kind==='sheets'&&['stale','blocked'].includes(sh.state))current=false;if(kind==='spaces'&&e.source?.sector!==sector)current=false;}catch{}
  return {kind,title,state:current?'current':'stale',sha256:e.sha256,inputSHA256:e.inputSHA256,bytes:e.bytes,name:e.name,verified:e.verified,...(e.source?{source:e.source}:{})};
 });
 const space=receipts.find(r=>r.kind==='spaces');
 const matched=space.source&&space.state==='current'&&receipts.some(r=>['ifc','ifcSpaces'].includes(r.kind)&&r.state==='current'&&r.sha256===space.source.sourceSHA256);
 add('space-source','IFC space source identity',!space.source?'missing':matched?'current':'review',!space.source?'Export reviewed space evidence to record exact IFC source fingerprint.':matched?'Reviewed source bytes match a current IFC export receipt; no geometry or scope equivalence inferred.':'External or different IFC source; do not assume common geometry or scope.');
 add('space-review','IFC space review',!space.source?'missing':space.state==='stale'?'stale':space.source.ready&&space.source.pending===0&&space.source.differences===0?'current':'review','Last exported review, bound to programme inputs and exact source hash (not live review decisions). Published-area/count comparison only; review differences and pending scope.',space.source??undefined);
 try{const ir=await buildIssueReport(p);add('architectural-issues','Multidisciplinary issue register',ir.counts['review-required']?'stale':!ir.issues.length?'missing':ir.counts.open||ir.counts['in-progress']||ir.counts.submitted||ir.pendingSources?'review':'current','Local named administrative records, distinct from technical sign-off. Pending source prompts remain open independently of issue closure.',{...ir.counts,pendingSources:ir.pendingSources,untracked:ir.untracked.length,coverage:ir.coverage});}catch(e){add('architectural-issues','Multidisciplinary issue register','blocked','Invalid or unavailable register source.');}
 try{const dr=await buildDocumentReport(p);const foreign=dr.documents.some(d=>d.state==='foreign'),inactive=dr.documents.some(d=>d.state==='inactive-sector');add('document-coordination','Drawing and specification coordination',foreign||dr.counts['review-required']?'stale':!dr.documents.length?'missing':inactive||dr.unlinked.length||dr.unlinkedIssues.length?'review':'current','Manual references and matching registered file bytes only; no approval or completeness claim. Review actual documents and specialist content.',{documents:dr.documents.length,...dr.counts,unlinkedDocuments:dr.unlinked.length,unlinkedIssues:dr.unlinkedIssues.length});}catch{add('document-coordination','Drawing and specification coordination','blocked','Invalid or unavailable document register scope.');}
 add('coordination','Clash and revision review','review','Run existing IFC clash/revision/BCF workflows against exact source files. No cross-model clearance or issue closure inferred here.');
 add('desktop','Independent file and desktop acceptance','review','Review actual PDF print, DXF/IFC import, render pixels and video playback. Browser/GPU performance, desktop Archicad/Revit exchange and professional review not established by this report.');
 const counts=Object.fromEntries(['current','review','blocked','stale','missing'].map(k=>[k,checks.filter(c=>c.state===k).length]));
 return {format:'archistudio-project-qa',version:1,sector,checkedAt:new Date().toISOString(),projectIdentitySHA256:projectHash?await projectHash:null,sourceShellSHA256:shellHash?await shellHash:null,counts,checks,receipts,scope:'Read-only concept evidence and byte receipts; not approval, certified compliance, measured BOQ, independent validation or release authorization. A current entry means only its stated check or input scope matches. Receipts reflect prepared downloads, not confirmation of file delivery.'};
}
export function qaMarkdown(r){
 const clean=v=>String(v??'').replace(/[\r\n<>]/g,' ').replace(/([\\`*_[\]|])/g,'\\$1');
 return ['# ArchiStudio project QA',r.scope,'','## Evidence checks',...r.checks.map(c=>'- **'+c.state.toUpperCase()+' — '+c.title+'**: '+c.detail+(c.metrics?' | '+clean(JSON.stringify(c.metrics)) :'')),'','## Local export receipts',...r.receipts.map(e=>'- '+e.title+': '+e.state+(e.sha256?' — '+clean(e.name)+' · '+e.bytes+' bytes · SHA-256 `'+e.sha256+'` · local file '+(e.verified?'byte-match verified':'not rechecked'):'') ),'','No construction or professional approval. Review confidential filenames before sharing.',''].join('\n');
}
