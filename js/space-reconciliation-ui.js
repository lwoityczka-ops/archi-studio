import {SECTORS} from './precedent-catalog.js';
import {SPACE_LIMITS} from './ifc-space-inventory.js';
import {createProgrammeRows,suggestRoomType,recordAssignment,buildSpaceReconciliation,spaceSummaryCSV,spaceEvidenceCSV} from './space-reconciliation.js';
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);if(text!=='')n.textContent=String(text);if(cls)n.className=cls;return n;};
const opt=(v,t)=>{const n=el('option',t);n.value=v;return n;};
const button=(text,fn)=>{const n=el('button',text);n.type='button';n.onclick=fn;return n;};
const field=(title,e)=>{const l=el('label','','precedent-field');l.append(el('span',title),e);return l;};
const input=(v='')=>{const n=el('input');n.type='text';n.maxLength=500;n.value=v;return n;};
const fmt=x=>x==null?'Unknown / pending':x.toLocaleString(undefined,{maximumFractionDigits:6});
const delta=x=>x==null?'Pending':(x>0?'+':'')+fmt(x);
const PAGE=20;
export function initSpaceReconciliation({getProgramme,getBrief,downloadText,beginQAReceipt=()=>()=>{}}){
 const $=id=>document.getElementById(id),dlg=$('spaceReconDlg');
 let sector='healthcare',programme=null,inventory=null,source=null,decisions=new Map(),scope={scopeConfirmed:false,scopeNote:'',areaBases:{}},worker=null,timer=null,generation=0,pending=false,page=0;
 const tell=(message,error=false)=>{$('spaceReconStatus').textContent=message;$('spaceReconStatus').classList.toggle('programme-error',error);};
 const guard=fn=>{try{fn();}catch(e){tell(e.message,true);}};
 function stop(){generation++;clearTimeout(timer);timer=null;worker?.terminate();worker=null;pending=false;$('btnSpaceReconCancel').disabled=true;$('btnSpaceReconFile').disabled=false;}
 function clear(){
  stop();inventory=null;source=null;decisions=new Map();scope={scopeConfirmed:false,scopeNote:'',areaBases:{}};page=0;
  $('spaceReconContent').hidden=true;$('spaceReconScopeNote').value='';$('spaceReconScopeCheck').checked=false;$('spaceReconSearch').value='';$('spaceReconFilter').value='all';
  $('spaceReconList').replaceChildren();$('spaceReconRows').replaceChildren();$('spaceReconSource').replaceChildren();$('spaceReconMetrics').replaceChildren();$('spaceReconFile').value='';
 }
 function reset(){clear();programme=null;if(dlg.open)dlg.close();}
 const discard=()=>!(inventory||pending)||confirm('Discard this session and any unexported review evidence?');
 function open(){
  clear();const selected=getProgramme()?.sector;sector=SECTORS.some(s=>s.id===selected)?selected:'healthcare';
  $('spaceReconSector').value=sector;programme=createProgrammeRows(getProgramme(),sector,getBrief());
  tell(programme.rooms.length?programme.rooms.length+' planned space types. Choose the intended IFC source.':'No room types in this sector. You can inspect IFC space evidence, but define a Room Programme for comparison.');
  dlg.showModal();
 }
 function getReport(){
  if(!inventory||!source)throw Error('Choose a successfully read IFC source.');
  const live=createProgrammeRows(getProgramme(),sector,getBrief());
  if(JSON.stringify(live)!==JSON.stringify(programme))throw Error('Programme or linked brief changed. Close and restart this review.');
  return buildSpaceReconciliation(inventory,programme,decisions,scope,source);
 }
 function invalidateScope(){scope.scopeConfirmed=false;$('spaceReconScopeCheck').checked=false;}
 function assign(id,d){
  decisions=recordAssignment(decisions,inventory,programme,id,d);invalidateScope();render();tell('Decision recorded. Confirm source scope after reviewing every space.');
 }
 function filtered(report){
  const q=$('spaceReconSearch').value.trim().toLowerCase(),f=$('spaceReconFilter').value;
  return report.spaces.filter(s=>{
   if(q&&![s.name,s.longName,s.storeyName,String(s.id),s.guid].some(t=>t.toLowerCase().includes(q)))return false;
   return f==='all'||(f==='attention'?(s.blockers.length>0||s.netArea.status!=='published'):s.decision.kind===({assigned:'assign',excluded:'exclude',unreviewed:'unreviewed'}[f]));
  });
 }
 function renderInventory(report){
  const list=$('spaceReconList'),matches=filtered(report),pages=Math.max(1,Math.ceil(matches.length/PAGE));page=Math.max(0,Math.min(page,pages-1));
  $('spaceReconPage').textContent=matches.length+' matching spaces · page '+(page+1)+' / '+pages;
  $('btnSpaceReconPrev').disabled=page===0;$('btnSpaceReconNext').disabled=page>=pages-1;
  $('btnSpaceReconExact').disabled=!report.spaces.some(s=>s.decision.kind==='unreviewed'&&s.suggestion);
  list.replaceChildren();if(!matches.length)list.append(el('p','No matching IFC spaces.','precedent-meta'));
  for(const s of matches.slice(page*PAGE,(page+1)*PAGE)){
   const article=el('article','','programme-card space-recon-card');article.dataset.spaceId=String(s.id);
   article.append(el('h4',(s.longName||s.name||'Unnamed space')+' · #'+s.id),el('p',[s.name,s.storeyName,s.guid||'No GlobalId',s.represented?'Representation present':'No representation'].filter(Boolean).join(' · '),'precedent-meta'));
   article.append(el('p','Published net floor area: '+(s.netArea.value==null?s.netArea.status:fmt(s.netArea.value)+' m²')+' · '+s.decision.kind,'programme-source'));
   if(s.blockers.length||s.warnings.length)article.append(el('p',[...s.blockers,...s.warnings].join(' · '),'programme-error'));
   const details=el('details');details.append(el('summary','Published area source evidence'));
   for(const q of s.areaEvidence)details.append(el('p',[q.origin,q.setName+' #'+q.setId,q.name+' #'+q.id,q.raw+' '+q.sourceUnit,q.unitSource,q.normalized==null?'Not normalized':fmt(q.normalized)+' '+q.normalizedUnit,'Method: '+(q.method||'not recorded')].join(' · '),'precedent-meta'));
   if(!s.areaEvidence.length)details.append(el('p','No supported published area entities.','precedent-meta'));
   article.append(details);
   const form=el('form','','programme-grid'),choice=el('select'),reason=input(s.decision.reason??'');
   choice.append(opt('','Unreviewed'),opt('exclude','Exclude — record reason'),...programme.rooms.filter(r=>r.scope==='indoor').map(r=>{const n=opt(r.id,r.name+' · '+r.zone+' ('+r.id+')');n.disabled=!!s.blockers.length;return n;}));
   choice.value=s.decision.kind==='assign'?s.decision.roomId:s.decision.kind==='exclude'?'exclude':'';
   const rf=field('Exclusion reason',reason),sync=()=>{rf.hidden=choice.value!=='exclude';reason.required=choice.value==='exclude';};choice.onchange=sync;sync();
   const save=el('button','Record decision','precedent-primary');save.type='submit';
   form.append(field('Programme mapping',choice),rf,save);
   form.onsubmit=e=>{e.preventDefault();guard(()=>assign(s.id,choice.value==='exclude'?{kind:'exclude',reason:reason.value}:choice.value?{kind:'assign',roomId:choice.value}:{kind:'unreviewed'}));};
   if(s.suggestion&&s.decision.kind==='unreviewed'){
    const suggested=programme.rooms.find(r=>r.id===s.suggestion);
    form.append(button('Use exact suggestion: '+suggested.name,()=>guard(()=>assign(s.id,{kind:'assign',roomId:s.suggestion}))));
   }
   article.append(form);list.append(article);
  }
 }
 function renderSummary(report){
  const counts=[['IFC spaces',report.total],['Assigned',report.assigned],['Excluded',report.excluded],['Unreviewed',report.unreviewed],['Scope',report.scopeReview.ready?'Reviewed':'Pending'],['Count differences',report.rows.filter(r=>r.countDelta!=null&&r.countDelta!==0).length],['Area differences',report.rows.filter(r=>r.areaDelta!=null&&r.areaDelta!==0).length]];
  $('spaceReconMetrics').replaceChildren(...counts.map(([t,v])=>{const n=el('div');n.append(el('strong',v),el('span',t));return n;}));
  const list=$('spaceReconRows');list.replaceChildren();
  if(!report.rows.length)list.append(el('p','No programme types for comparison. The source evidence remains exportable.','precedent-meta'));
  for(const r of report.rows){
   const article=el('article','','programme-card');article.dataset.roomTypeId=r.id;
   article.append(el('h4',r.name+' · '+r.zone),el('p',r.scope+' · Source review: '+r.sourceState.status+' · '+(r.sourceReviewed?'current / manual':'resolve linked client decision'),'precedent-meta'));
   const table=el('div','','space-recon-values');
   for(const [l,v] of [['Planned occurrence count',fmt(r.count)],['Mapped occurrences',fmt(r.mappedCount)],['Count difference',delta(r.countDelta)],['Planned area m²',fmt(r.plannedArea)],['Known published net subtotal m²',fmt(r.knownNetArea)],['Area coverage',r.areaCovered+' / '+r.mappedCount],['Area difference m²',delta(r.areaDelta)]]){const box=el('div');box.append(el('small',l),el('strong',v));table.append(box);}
   article.append(table,el('p',r.countStatus+' · '+r.areaStatus,'programme-source'));
   if(r.reviewReasons.length)article.append(el('p',r.reviewReasons.join(' · '),'precedent-meta'));
   if(r.scope==='indoor'){
    article.append(el('p','Planned area basis: '+(r.areaBasis||'not recorded')+' · Published methods: '+(r.methods.map(m=>m||'not stated').join(' | ')||'none'),'precedent-meta'));
    const form=el('form','','programme-grid'),basis=input(r.areaComparabilityBasis),save=el('button','Record comparable area basis');save.type='submit';
    form.append(field('Why the planned area and published net floor area are comparable (blank clears)',basis),save);
    form.onsubmit=e=>{e.preventDefault();guard(()=>{scope.areaBases[r.id]=basis.value.trim();renderSummary(getReport());tell('Area comparison basis updated.');});};
    article.append(form);
   }
   list.append(article);
  }
 }
 function render(){
  const report=getReport();$('spaceReconContent').hidden=false;
  $('spaceReconSource').replaceChildren(el('strong',source.fileName+' · '+inventory.schema),el('p','SHA-256: '+source.sha256,'space-recon-hash'),el('p',inventory.scope,'precedent-meta'));
  renderSummary(report);renderInventory(report);
 }
 async function load(file){
  if(!file)return;
  if(file.size<1||file.size>SPACE_LIMITS.bytes||!file.name.toLowerCase().endsWith('.ifc')){tell('Choose a nonempty IFC STEP file up to 16 MiB.',true);return;}
  if(!discard())return;
  clear();const token=++generation;pending=true;$('btnSpaceReconCancel').disabled=false;$('btnSpaceReconFile').disabled=true;tell('Reading IFC semantic space inventory locally…');
  const fail=message=>{if(token!==generation)return;stop();tell(message,true);};
  timer=setTimeout(()=>fail('IFC space reading timed out. Try a smaller export.'),SPACE_LIMITS.timeoutMs);
  try{
   const buffer=await file.arrayBuffer();if(token!==generation)return;
   worker=new Worker(new URL('./ifc-space-worker.js',import.meta.url),{type:'module'});
   worker.onerror=()=>fail('Local IFC semantic worker failed. Check the installed engine.');
   worker.onmessage=({data})=>{
    if(token!==generation)return;
    if(!data.ok){fail(data.error);return;}
    stop();guard(()=>{inventory=data.inventory;source={fileName:file.name,sha256:data.sha256};render();tell(inventory.spaces.length+' IFC spaces inventoried. Review each scope decision.');});
   };
   worker.postMessage({buffer},[buffer]);
  }catch(e){fail(e.message);}
 }
 $('spaceReconSector').append(...SECTORS.map(s=>opt(s.id,s.label)));
 $('btnSpaceReconOpen').onclick=open;$('btnSpaceReconClose').onclick=()=>{if(discard())reset();};dlg.addEventListener('cancel',e=>{e.preventDefault();if(discard())reset();});
 $('spaceReconSector').onchange=()=>{if(!discard()){$('spaceReconSector').value=sector;return;}clear();sector=$('spaceReconSector').value;programme=createProgrammeRows(getProgramme(),sector,getBrief());tell(programme.rooms.length+' planned space types. Choose the intended IFC source.');};
 $('btnSpaceReconFile').onclick=()=>$('spaceReconFile').click();$('spaceReconFile').onchange=e=>{const file=e.target.files[0];e.target.value='';load(file);};
 $('btnSpaceReconCancel').onclick=()=>{stop();tell('IFC reading cancelled.');};
 for(const id of ['spaceReconSearch','spaceReconFilter'])$(id).addEventListener(id==='spaceReconSearch'?'input':'change',()=>{page=0;guard(()=>renderInventory(getReport()));});
 $('btnSpaceReconPrev').onclick=()=>{page--;guard(()=>renderInventory(getReport()));};$('btnSpaceReconNext').onclick=()=>{page++;guard(()=>renderInventory(getReport()));};
 // No blind bulk mapping: list exact matches in filtered inventory for explicit individual decisions.
 $('btnSpaceReconExact').onclick=()=>{guard(()=>{const r=getReport(),next=r.spaces.find(s=>s.decision.kind==='unreviewed'&&s.suggestion);if(!next)return;$('spaceReconSearch').value='';$('spaceReconFilter').value='all';page=Math.floor(r.spaces.indexOf(next)/PAGE);renderInventory(r);const node=$('spaceReconList').querySelector('[data-space-id="'+next.id+'"]');node?.scrollIntoView({block:'nearest'});node?.querySelector('select')?.focus();tell('Review the exact-name suggestion for space #'+next.id+' individually.');});};
 $('spaceReconScopeNote').oninput=()=>{invalidateScope();scope.scopeNote='';guard(()=>renderSummary(getReport()));};
 $('spaceReconScopeCheck').onchange=()=>{if(!$('spaceReconScopeCheck').checked){invalidateScope();guard(()=>renderSummary(getReport()));}};
 $('spaceReconScopeForm').onsubmit=e=>{e.preventDefault();guard(()=>{scope.scopeNote=$('spaceReconScopeNote').value.trim();scope.scopeConfirmed=$('spaceReconScopeCheck').checked&&!!scope.scopeNote;renderSummary(getReport());tell(scope.scopeConfirmed?'Scope review recorded; deltas remain pending until every space is reviewed.':'Scope review not confirmed.');});};
 for(const [id,ext,mime,build] of [['btnSpaceReconSummary','csv','text/csv;charset=utf-8',spaceSummaryCSV],['btnSpaceReconEvidence','csv','text/csv;charset=utf-8',spaceEvidenceCSV],['btnSpaceReconJSON','json','application/json',r=>JSON.stringify(r,null,2)]])$(id).onclick=()=>guard(()=>{const report=getReport(),label=id==='btnSpaceReconSummary'?'room-summary':id==='btnSpaceReconEvidence'?'space-evidence':'review';const value=build(report),name='ArchiStudio-'+sector+'-'+label+'.'+ext;
 if(id==='btnSpaceReconJSON'){const indoor=report.rows.filter(r=>r.scope==='indoor'),receipt=beginQAReceipt('spaces',report,{sector,sourceSHA256:report.source.sha256,total:report.total,unreviewed:report.unreviewed,ready:report.scopeReview.ready,differences:indoor.filter(r=>(r.countDelta!=null&&r.countDelta!==0)||(r.areaDelta!=null&&r.areaDelta!==0)).length,pending:indoor.filter(r=>r.countDelta==null||r.areaDelta==null).length});downloadText(value,name,mime);void receipt(new Blob([value],{type:mime}),name);}else downloadText(value,name,mime);tell('Evidence exported.');});
 return {reset};
}
