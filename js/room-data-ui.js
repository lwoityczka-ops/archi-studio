import {SECTORS} from './precedent-catalog.js';
import {programmeWorkspace} from './room-programme.js';
import {DISCIPLINES} from './room-data-catalog.js';
import * as R from './room-data-sheets.js';
import {exportRoomDataPDF} from './room-data-pdf.js';
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);if(text!=='')n.textContent=String(text);if(cls)n.className=cls;return n;};
const opt=(v,t)=>{const n=el('option',t);n.value=v;return n;};
const field=(label,x)=>{const n=el('label','','precedent-field');n.append(el('span',label),x);return n;};
const input=(v='',max=500,type='text')=>{const n=el('input');n.type=type;n.value=v??'';if(type==='number'){n.min=0;n.max=1e9;n.step='any';}else n.maxLength=max;return n;};
const textarea=(v,max)=>{const x=el('textarea');x.rows=2;x.maxLength=max;x.value=v??'';return x;};
const select=(opts,val)=>{const n=el('select');n.append(...opts.map(([v,t])=>opt(v,t)));n.value=val;return n;};
const fmt=x=>x==null?'Unknown / pending':typeof x==='number'?x.toLocaleString(undefined,{maximumFractionDigits:6}):x;
const label=x=>x.replace(/-/g,' ');
const PAGE=8;
export function initRoomDataSheets({getData,setData,getProgramme,getBrief,getProjectName,downloadText,downloadBlob}){
 const $=id=>document.getElementById(id),dlg=$('roomDataDlg');
 let sector='healthcare',id='',report=null,page=0,dirty=new Set(),generation=0,filterState={discipline:'all',status:'all',search:''};
 const tell=(t,error=false)=>{$('roomDataStatus').textContent=t;$('roomDataStatus').classList.toggle('programme-error',error);};
 const guard=fn=>{try{fn();}catch(e){tell(e.message,true);}};
 const track=form=>form.addEventListener('input',()=>dirty.add(form));
 const leave=(allow=null)=>![...dirty].some(x=>x!==allow)||confirm('Discard unrecorded edits in other forms?');
 const current=()=>R.sheetReport(getData(),getProgramme(),getBrief(),sector,id);
 function choices(){
  const rooms=programmeWorkspace(getProgramme(),sector).rooms,sheets=R.roomDataWorkspace(getData(),sector).sheets,ids=new Set(rooms.map(r=>r.id)),withSheet=new Set(sheets.map(x=>x.id));
  const options=[...rooms.map(r=>opt(r.id,r.name+' · '+r.zone+(withSheet.has(r.id)?' — saved sheet':' — no sheet'))),...sheets.filter(x=>!ids.has(x.id)).map(x=>opt(x.id,x.revisions.at(-1).room.name+' — removed programme room (orphan)'))];
  if(!options.some(o=>o.value===id))id=options[0]?.value??'';
  $('roomDataRoom').replaceChildren(...options);$('roomDataRoom').value=id;$('roomDataRoom').disabled=!options.length;
  $('btnRoomDataCreate').disabled=!id||withSheet.has(id)||!ids.has(id);
  return withSheet.has(id);
 }
 function drawRows(){
  dirty=new Set();$('roomDataCustomForm').reset();const host=$('roomDataItems');host.replaceChildren();
  if(!report)return;
  filterState={discipline:$('roomDataDiscipline').value,status:$('roomDataFilter').value,search:$('roomDataSearch').value};
  const q=filterState.search.trim().toLowerCase(),discipline=filterState.discipline,status=filterState.status,editable=report.sourceStatus==='current';
  const items=report.items.filter(x=>(discipline==='all'||x.discipline===discipline)&&(status==='all'||x.effectiveStatus===status)&&(!q||[x.title,x.question,x.ownerHint,x.owner,x.note,x.drawingRef].some(v=>String(v).toLowerCase().includes(q))));
  const pages=Math.max(1,Math.ceil(items.length/PAGE));page=Math.max(0,Math.min(page,pages-1));$('roomDataPage').textContent=items.length+' matching requirements · page '+(page+1)+' / '+pages;
  $('btnRoomDataPrev').disabled=page===0;$('btnRoomDataNext').disabled=page>=pages-1;
  if(!items.length)host.append(el('p','No matching requirements.','precedent-meta'));
  for(const item of items.slice(page*PAGE,(page+1)*PAGE)){
   const card=el('article','','programme-card room-data-card');card.dataset.requirementId=item.id;
   const head=el('div','','programme-card-head');head.append(el('h4',item.title),el('strong',label(item.effectiveStatus),'room-data-review-state'));card.append(head,el('p',item.discipline+' · '+item.question),el('p','Suggested reviewer: '+item.ownerHint,'precedent-meta'));
   if(item.revision!==null)card.append(el('p','Decision recorded against source revision '+item.revision+' · current revision '+report.revision,'precedent-meta'));
   if(item.quantity!==null)card.append(el('p','Entered: '+fmt(item.quantity)+' '+item.unit+' ('+label(item.quantityScope)+') · provisional room-type quantity: '+fmt(item.plannedQuantity),'programme-source'));
   const form=el('form','','programme-grid'),st=select([['open','Open — discuss'],['required','Required — resolve'],['recorded','Decision recorded'],['excluded','Excluded — reason']],item.status),owner=input(item.owner,120),note=textarea(item.note,800),qty=input(item.quantity,500,'number'),unit=select([['','Choose unit'],...R.QUANTITY_UNITS.map(x=>[x,x])],item.unit),quantityScope=select([['','Choose scope'],['per-instance','Per planned room instance'],['type-total','Entire room type total']],item.quantityScope),basis=input(item.quantityBasis),drawing=input(item.drawingRef,160);
   const qFields=[field('Explicit quantity (blank = unknown)',qty),field('Unit',unit),field('Quantity scope',quantityScope),field('Quantity basis',basis)],df=[field('Responsible reviewer',owner),field('Decision / evidence / reason',note),field('Drawing / specification reference (optional)',drawing)];
   const sync=()=>{for(const x of df)x.hidden=st.value==='open';for(const x of qFields)x.hidden=st.value==='open'||st.value==='excluded';owner.required=note.required=st.value!=='open';};st.onchange=sync;sync();
   const save=el('button','Record requirement','precedent-primary');save.type='submit';
   form.append(field('Decision status',st),...df,...qFields,save);
   if(!editable||!item.active){for(const c of form.querySelectorAll('input,select,textarea,button'))c.disabled=true;card.append(el('p',item.active?'Refresh source before editing. Orphan sheets remain read-only.':'Retired prompt — retained for evidence.','programme-error'));}
   else{
    track(form);form.onsubmit=e=>{e.preventDefault();if(!leave(form))return;guard(()=>{
     const value=qty.value.trim()===''?null:Number(qty.value);
     setData(R.recordItem(getData(),getProgramme(),getBrief(),sector,id,item.id,{status:st.value,owner:owner.value.trim(),note:note.value.trim(),quantity:['open','excluded'].includes(st.value)?null:value,unit:unit.value,quantityScope:quantityScope.value,quantityBasis:basis.value.trim(),drawingRef:drawing.value.trim()}));render();tell('Requirement recorded; review status recalculated.');});};
   }
   card.append(form);host.append(card);
  }
 }
 function render(){
  dirty=new Set();const found=choices();report=null;$('roomDataContent').hidden=!found;
  if(!found){$('roomDataItems').replaceChildren();return;}
  report=current();const s=report.snapshot.room;
  $('roomDataSource').replaceChildren(el('strong',s.name+' · '+s.zone+' · revision '+report.revision),el('p','Source: '+label(report.sourceStatus)+' · '+s.scope+' · planned count: '+fmt(s.count)+' · linked brief: '+report.snapshot.linked.status+' · '+(report.sourceReviewed?'current / manual basis':'review needed')));
  if(s.source)$('roomDataSource').append(el('p','Linked requirement: '+s.source.title+' · '+(report.snapshot.linked.current?.decision.status??'missing')+' · '+(report.snapshot.linked.current?.decision.note??''),'precedent-meta'));
  if(report.sourceStatus==='changed')$('roomDataSource').append(el('p','Room programme or linked brief changed. Refresh explicitly; previously recorded decisions then require re-review.','programme-error'));
  if(report.sourceStatus==='orphan')$('roomDataSource').append(el('p','Source room removed. Retained as read-only evidence; export or explicitly remove.','programme-error'));
  const metrics=$('roomDataMetrics');metrics.replaceChildren(...Object.entries(report.statusCounts).map(([k,v])=>{const n=el('div');n.append(el('strong',v),el('span',label(k)));return n;}));
  $('btnRoomDataRefresh').disabled=report.sourceStatus!=='changed';$('roomDataCustomDetails').hidden=report.sourceStatus!=='current';$('btnRoomDataBIM').disabled=report.sourceStatus!=='current';$('btnRoomDataClearBIM').disabled=!report.bimEvidence||report.sourceStatus!=='current';
  $('roomDataBIM').replaceChildren();
  const e=report.bimEvidence;if(e)$('roomDataBIM').append(el('p',e.status+' · '+e.source.fileName+' · '+e.source.schema),el('p','SHA-256: '+e.source.sha256,'space-recon-hash'),el('p','Mapped: '+e.mappedCount+' · net subtotal: '+fmt(e.knownNetArea)+' m² · coverage '+e.areaCovered+' / '+e.mappedCount),el('p',e.verification,'precedent-meta'));else $('roomDataBIM').append(el('p','No reconciliation summary linked.','precedent-meta'));
  drawRows();
 }
 function resetFilters(){$('roomDataDiscipline').value='all';$('roomDataFilter').value='all';$('roomDataSearch').value='';page=0;}
 function reset(){generation++;id='';report=null;dirty=new Set();$('roomDataItems').replaceChildren();$('roomDataContent').hidden=true;$('roomDataBIMFile').value='';if(dlg.open)dlg.close();}
 $('roomDataSector').append(...SECTORS.map(x=>opt(x.id,x.label)));
 $('roomDataDiscipline').append(opt('all','All disciplines'),...DISCIPLINES.map(x=>opt(x,x)));
 $('roomDataCustomDiscipline').append(...DISCIPLINES.map(x=>opt(x,x)));
 $('btnRoomDataOpen').onclick=()=>{generation++;sector=getProgramme()?.sector??'healthcare';if(!SECTORS.some(x=>x.id===sector))sector='healthcare';$('roomDataSector').value=sector;id='';resetFilters();render();tell(id?'Select a room type and create or review its sheet.':'No room types yet. Start with Room Programme & Adjacency.');dlg.showModal();};
 const close=()=>{if(leave())reset();};$('btnRoomDataClose').onclick=close;dlg.addEventListener('cancel',e=>{e.preventDefault();close();});
 $('roomDataSector').onchange=()=>{if(!leave()){$('roomDataSector').value=sector;return;}generation++;sector=$('roomDataSector').value;id='';resetFilters();render();tell('Sector selected.');};
 $('roomDataRoom').onchange=()=>{if(!leave()){$('roomDataRoom').value=id;return;}generation++;id=$('roomDataRoom').value;resetFilters();render();tell('Room type selected.');};
 const mutate=(fn,msg,allow=null)=>{if(!leave(allow))return;guard(()=>{setData(fn());render();tell(msg);});};
 $('btnRoomDataCreate').onclick=()=>mutate(()=>R.createSheet(getData(),getProgramme(),getBrief(),sector,id),'Data sheet created. All prompts are open.');
 $('btnRoomDataRefresh').onclick=()=>{if(confirm('Capture the current source as a new revision? Existing decisions will need individual re-review.'))mutate(()=>R.refreshSheet(getData(),getProgramme(),getBrief(),sector,id),'Source snapshot refreshed. Review previous decisions.');};
 $('btnRoomDataRemove').onclick=()=>{if(confirm('Remove this saved data sheet and all its evidence? Export first if needed.'))mutate(()=>R.removeSheet(getData(),sector,id),'Sheet removed. Programme unchanged.');};
 for(const key of ['roomDataDiscipline','roomDataFilter','roomDataSearch'])$(key).onchange=()=>{if(!leave()){$('roomDataDiscipline').value=filterState.discipline;$('roomDataFilter').value=filterState.status;$('roomDataSearch').value=filterState.search;tell('Record or discard unsaved edits before changing the filter.');return;}page=0;drawRows();};
 for(const [key,diff] of [['btnRoomDataPrev',-1],['btnRoomDataNext',1]])$(key).onclick=()=>{if(leave()){page+=diff;drawRows();}};
 track($('roomDataCustomForm'));
 $('roomDataCustomForm').onsubmit=e=>{e.preventDefault();mutate(()=>R.addCustomItem(getData(),getProgramme(),getBrief(),sector,id,{discipline:$('roomDataCustomDiscipline').value,title:$('roomDataCustomTitle').value.trim(),question:$('roomDataCustomQuestion').value.trim(),ownerHint:$('roomDataCustomOwner').value.trim()}),'Custom requirement added as open.',e.currentTarget);};
 $('btnRoomDataBIM').onclick=()=>{if(dirty.size){tell('Record or discard active edits before linking evidence.',true);return;}$('roomDataBIMFile').click();};
 $('roomDataBIMFile').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;const token=generation;
  if(file.size>R.RDS_LIMITS.evidenceBytes||file.size<1){tell('Choose a supported reconciliation JSON up to 16 MiB.',true);return;}
  try{const incoming=JSON.parse(await file.text());if(token!==generation)return;if(dirty.size){tell('Record or discard active edits before linking evidence.',true);return;}setData(R.linkReconciliationEvidence(getData(),getProgramme(),getBrief(),sector,id,incoming));render();tell('BIM summary linked as user-supplied reference only.');}
  catch(err){if(token===generation)tell(err.message,true);}
 };
 $('btnRoomDataClearBIM').onclick=()=>{if(confirm('Remove this reconciliation reference?'))mutate(()=>R.clearReconciliationEvidence(getData(),getProgramme(),getBrief(),sector,id),'Reference removed.');};
 const prepare=()=>{if(dirty.size)throw Error('Record or discard unrecorded edits before exporting.');return current();};
 $('btnRoomDataCSV').onclick=()=>guard(()=>{const r=prepare();downloadText(R.roomDataCSV(r),'ArchiStudio-'+sector+'-'+id+'-requirements.csv','text/csv;charset=utf-8');tell('Room requirements exported.');});
 $('btnRoomDataJSON').onclick=()=>guard(()=>{const r=prepare();downloadText(JSON.stringify(r,null,2),'ArchiStudio-'+sector+'-'+id+'-room-data.json','application/json');tell('Full source and decision evidence exported.');});
 $('btnRoomDataPDF').onclick=async()=>{try{const r=prepare(),file='ArchiStudio-'+sector+'-'+id+'-room-data.pdf',title=getProjectName();const blob=await exportRoomDataPDF(r,title);downloadBlob(blob,file);tell('A4 review PDF exported.');}catch(e){tell(e.message,true);}};
 return {reset};
}
