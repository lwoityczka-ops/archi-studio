// Local client briefing UI. Imported content is always rendered as text, never HTML.
import {SECTORS,PRECEDENTS,CATALOG_REVIEWED} from './precedent-catalog.js';
import {normalizeBrief,choosePrecedent,briefRows,briefSummary,filterPrecedents,updateDecision,addCustomItem,decisionLabel,buildBriefCSV,buildBriefExport,buildBriefText,validateCandidatePack,candidatePack,MAX_PACK_BYTES,MAX_PACK_RECORDS,MAX_LOCAL_RECORDS,UNITS,STATUSES,BRIEF_LIMITS,GUIDANCE_LINKS} from './precedent-intelligence.js';
const KEY='archistudio-reviewed-precedent-additions-v1';
const $=id=>document.getElementById(id);
const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const button=(text,handler,cls='')=>{const b=node('button',cls,text);b.type='button';b.addEventListener('click',handler);return b;};
const option=(text,value)=>{const o=node('option','',text);o.value=value;return o;};
const field=(caption,control)=>{const l=node('label','precedent-field');l.append(node('span','',caption),control);return l;};
function sourceLink(s){
 const a=node('a','precedent-source',s.label);a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';return a;
}
function paragraph(parent,title,t){
 const p=node('p');p.append(node('strong','',title+' '),document.createTextNode(t));parent.append(p);
}
function input(type,value,max){
 const e=node('input');e.type=type;e.value=value??'';if(max)e.maxLength=max;return e;
}
function textarea(value,max,placeholder){
 const e=node('textarea');e.rows=2;e.value=value;e.maxLength=max;e.placeholder=placeholder;return e;
}
function storedAdditions(){
 const text=localStorage.getItem(KEY);if(!text)return [];
 if(text.length>MAX_PACK_BYTES*3)throw Error('Local catalogue exceeds storage limit');
 const raw=JSON.parse(text);
 if(!Array.isArray(raw)||raw.length>MAX_LOCAL_RECORDS)throw Error('Local catalogue is invalid');
 let additions=[];
 for(let i=0;i<raw.length;i+=MAX_PACK_RECORDS){
  additions.push(...validateCandidatePack(candidatePack(raw.slice(i,i+MAX_PACK_RECORDS)),[...PRECEDENTS,...additions]));
 }
 return additions;
}
function caseCard(p,action){
 const card=node('article','precedent-case');
 const header=node('div','precedent-case-head');
 const name=node('div');
 name.append(node('h3','',p.title),node('p','precedent-meta',[p.place,p.architect].filter(Boolean).join(' · ')));
 header.append(name,node('span','precedent-year',String(p.year)));
 card.append(header,node('p','precedent-award',p.award));
 paragraph(card,'Documented design qualities:',p.observation);
 const details=node('details','precedent-lessons');
 details.append(node('summary','','Transferable lessons and client questions'));
 for(const l of p.lessons){
  const lesson=node('div','precedent-lesson');lesson.append(node('strong','',l.title),node('p','',l.question));paragraph(lesson,'Scope to review:',l.scope+(l.unit==='—'?'':' ('+l.unit+')'));details.append(lesson);
 }
 card.append(details);
 const sources=node('div','precedent-sources');
 for(const s of p.sources)sources.append(sourceLink(s));
 card.append(sources,node('p','precedent-meta','Source reviewed '+p.reviewed+' · Original briefing interpretation, not original project plans.'));
 if(action)card.append(action);
 return card;
}
export function initPrecedentStudio({getBrief,setBrief,downloadText}){
 const dialog=$('precedentDlg'),sectorEl=$('precedentSector');
 const active=()=>sectorEl.value||'healthcare';
 let added=[],pending=null,view='cases',storeError='',importSequence=0;
 const get=()=>normalizeBrief(getBrief());
 const msg=(text='',error=false)=>{const el=$('precedentStatus');el.textContent=text;el.classList.toggle('precedent-error',error);};
 function loadLibrary(){
  try{added=storedAdditions();storeError='';}catch(e){added=[];storeError='Reviewed additions unavailable: '+e.message+'. Seed catalogue remains available; stored data was not overwritten.';}
 }
 for(const s of SECTORS)sectorEl.append(option(s.label,s.id));
 for(const u of UNITS)$('precedentCustomUnit').append(option(u==='—'?'No numeric measure':u,u));
 $('precedentCustomUnit').value='—';
 function syncSummary(){
  const s=SECTORS.find(s=>s.id===active()),b=get(),rows=briefRows(b,s.id),sum=briefSummary(rows);
  $('precedentSectorNote').textContent=s.description;
  $('precedentMetrics').replaceChildren(...[
   [sum.total,'Briefing items'],[sum.unresolved,'Unresolved'],[sum.criticalOpen,'Critical to resolve'],[sum.confirmed+sum.excluded,'Decisions recorded']
  ].map(([n,label])=>{const e=node('div');e.append(node('strong','',String(n)),node('span','',label));return e;}));
  $('precedentCatalogInfo').textContent=PRECEDENTS.length+' curated seed projects · '+added.length+' reviewed local additions · seed reviewed '+CATALOG_REVIEWED;
 }
 function renderCases(){
  const b=get(),selected=b.workspaces[active()]?.selected??[],ids=new Set(selected.map(p=>p.id));
  // A saved brief contains portable snapshots, even if its originating browser catalogue is absent.
  const catalogue=[...PRECEDENTS,...added];const existing=new Set(catalogue.map(p=>p.id));
  for(const p of selected)if(!existing.has(p.id))catalogue.push(p);
  const rows=filterPrecedents(catalogue,active(),$('precedentSearch').value),list=$('precedentCaseList');
  list.replaceChildren();
  if(!rows.length)list.append(node('p','precedent-empty','No projects match this search. Clear the search or select another sector.'));
  for(const p of rows){
   const chosen=ids.has(p.id);
   const snap=chosen?selected.find(x=>x.id===p.id):p;
   const action=button(chosen?'Remove from this brief':'Add lessons to this brief',()=>{
    try{
     if(chosen){
      const hasDecision=briefRows(get(),active()).some(r=>r.precedentId===p.id&&(r.decision.status!=='open'||r.decision.note||r.decision.quantity!==null));
      if(hasDecision&&!window.confirm('Remove this project and its recorded lesson decisions from this sector brief?'))return;
     }
     setBrief(choosePrecedent(get(),active(),snap,!chosen));syncSummary();renderCases();
     msg(chosen?'Precedent removed; other briefing decisions retained.':'Lesson questions added. Open Client brief to review them.');
    }catch(e){msg(e.message,true);}
   },chosen?'':'precedent-primary');
   list.append(caseCard(snap,action));
  }
  $('precedentResults').textContent=rows.length+' matching projects · '+selected.length+' selected for this sector';
 }
 function statusFilter(r){
  const v=$('precedentBriefFilter').value,s=r.decision.status;
  return v==='all'||(v==='unresolved'&&['open','required'].includes(s))||(v==='critical'&&r.priority==='critical'&&['open','required'].includes(s))||(v==='recorded'&&['confirmed','not-needed'].includes(s))||(v==='lessons'&&r.origin==='precedent');
 }
 function briefItem(r){
  const detail=node('details','precedent-requirement');detail.dataset.itemId=r.id;
  const summary=node('summary');summary.append(node('strong','',r.title),node('span','precedent-item-status',decisionLabel(r.decision.status)+(r.priority==='critical'?' · Critical':'')));detail.append(summary);
  const content=node('div','precedent-requirement-body');
  content.append(node('p','precedent-question',r.question));
  paragraph(content,'Scope to take off:',r.scope+(r.unit==='—'?' (qualitative)':' · '+r.unit));
  paragraph(content,'Review owner:',r.owner);
  if(r.origin==='precedent'){paragraph(content,'Inspired by:',r.precedentTitle);const src=node('div','precedent-sources');for(const s of r.sources)src.append(sourceLink(s));content.append(src);}
  const form=node('form','precedent-decision-form');
  const status=node('select');for(const s of STATUSES)status.append(option(decisionLabel(s),s));status.value=r.decision.status;
  const note=textarea(r.decision.note,1000,'Record client decision, unresolved question or exclusion reason.');
  form.append(field('Brief decision',status),field('Client decision / rationale',note));
  let qty,basis;
  if(r.unit!=='—'){
   qty=input('number',r.decision.quantity);qty.min='0';qty.max='1000000000';qty.step='any';qty.placeholder='Optional';
   basis=textarea(r.decision.basis,500,'Source, revision or user target; not an automatic measurement.');
   const sync=()=>{const disabled=status.value==='not-needed';qty.disabled=disabled;basis.disabled=disabled;};
   status.onchange=sync;sync();
   form.append(field('Provisional quantity ('+r.unit+')',qty),field('Measurement basis',basis));
  }
  const save=node('button','precedent-primary','Record decision');save.type='submit';form.append(save);
  const statusLine=node('p','precedent-row-status');statusLine.setAttribute('role','status');form.append(statusLine);
  form.onsubmit=e=>{
   e.preventDefault();
   try{
    if(qty?.validity.badInput)throw Error('Enter a valid number');
    const change={status:status.value,note:note.value,quantity:!qty||qty.value===''||qty.disabled?null:Number(qty.value),basis:basis?.value??''};
    setBrief(updateDecision(get(),active(),r.id,change));syncSummary();
    const updated=briefRows(get(),active()).find(x=>x.id===r.id);
    if(qty){qty.value=updated.decision.quantity??'';basis.value=updated.decision.basis;}
    summary.lastChild.textContent=decisionLabel(updated.decision.status)+(r.priority==='critical'?' · Critical':'');
    statusLine.textContent='Decision saved in project. Save the project file to retain it.';statusLine.classList.remove('precedent-error');
    if(!statusFilter(updated)){renderBrief();$('precedentBriefFilter').focus();msg('Decision recorded; item no longer matches this filter.');}
   }catch(err){statusLine.textContent=err.message;statusLine.classList.add('precedent-error');}
  };
  content.append(form);detail.append(content);return detail;
 }
 function renderBrief(){
  const rows=briefRows(get(),active()), shown=rows.filter(statusFilter),list=$('precedentBriefList');
  const open=new Set([...list.querySelectorAll('details[open]')].map(d=>d.dataset.itemId));list.replaceChildren();
  const groups=new Map();
  for(const r of shown){if(!groups.has(r.group))groups.set(r.group,[]);groups.get(r.group).push(r);}
  if(!shown.length)list.append(node('p','precedent-empty','No briefing items match this filter.'));
  for(const [label,rs] of groups){
   const section=node('section','precedent-group');section.append(node('h3','',label+' · '+rs.length));
   for(const r of rs){const detail=briefItem(r);if(open.has(r.id))detail.open=true;section.append(detail);}list.append(section);
  }
  $('precedentBriefCount').textContent=shown.length+' of '+rows.length+' items shown. Exports include every item in this sector, including unresolved and excluded items.';
  const links=$('precedentGuidance');links.replaceChildren();
  for(const s of GUIDANCE_LINKS.filter(g=>g.sector==='all'||g.sector===active()))links.append(sourceLink(s));
 }
 function renderUpdates(){
  const list=$('precedentCandidateList');list.replaceChildren();
  $('btnPrecedentApprove').disabled=!pending;
  $('precedentAcknowledge').checked=false;$('precedentAcknowledge').disabled=!pending;
  if(!pending){list.append(node('p','precedent-empty','Select a candidate JSON pack from the periodic research report to preview it here.'));return;}
  for(const p of pending)list.append(caseCard(p));
 }
 function switchView(name){
  view=name;
  for(const [key,id] of [['cases','btnPrecedentCases'],['brief','btnPrecedentBrief'],['updates','btnPrecedentUpdates']]){
   $(id).classList.toggle('active',name===key);$(id).setAttribute('aria-pressed',String(name===key));$('precedentPanel-'+key).hidden=name!==key;
  }
  syncSummary();if(name==='cases')renderCases();else if(name==='brief')renderBrief();else renderUpdates();
 }
 $('btnPrecedentOpen').onclick=()=>{
  importSequence++;loadLibrary();const b=get();sectorEl.value=b.sector;pending=null;$('precedentSearch').value='';$('precedentBriefFilter').value='all';
  switchView('cases');msg(storeError,!!storeError);dialog.showModal();sectorEl.focus();
 };
 $('btnPrecedentClose').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{importSequence++;pending=null;$('precedentFile').value='';$('btnPrecedentOpen').focus();});
 sectorEl.onchange=()=>{const b=get();b.sector=active();setBrief(b);switchView(view);msg('');};
 $('btnPrecedentCases').onclick=()=>switchView('cases');
 $('btnPrecedentBrief').onclick=()=>switchView('brief');
 $('btnPrecedentUpdates').onclick=()=>switchView('updates');
 $('precedentSearch').oninput=renderCases;
 $('precedentBriefFilter').onchange=renderBrief;
 $('precedentCustomForm').onsubmit=e=>{
  e.preventDefault();
  try{
   setBrief(addCustomItem(get(),active(),{title:$('precedentCustomTitle').value,question:$('precedentCustomQuestion').value,unit:$('precedentCustomUnit').value,owner:$('precedentCustomOwner').value}));
   $('precedentCustomForm').reset();$('precedentCustomUnit').value='—';$('precedentBriefFilter').value='all';syncSummary();renderBrief();msg('Client-specific requirement added.');
  }catch(err){msg(err.message,true);}
 };
 $('btnPrecedentText').onclick=()=>downloadText(buildBriefText(get(),active()),'ArchiStudio-'+active()+'-client-brief.txt','text/plain;charset=utf-8');
 $('btnPrecedentCSV').onclick=()=>downloadText(buildBriefCSV(get(),active()),'ArchiStudio-'+active()+'-briefing-takeoff.csv','text/csv;charset=utf-8');
 $('btnPrecedentJSON').onclick=()=>downloadText(JSON.stringify(buildBriefExport(get(),active()),null,2),'ArchiStudio-'+active()+'-client-brief.json','application/json');
 $('btnPrecedentImport').onclick=()=>$('precedentFile').click();
 $('precedentFile').onchange=async e=>{
  const f=e.target.files?.[0];e.target.value='';
  if(!f)return;const sequence=++importSequence;pending=null;renderUpdates();
  try{
   if(f.size>MAX_PACK_BYTES)throw Error('Candidate file exceeds 512 KiB');
   const raw=JSON.parse(await f.text());
   if(sequence!==importSequence||!dialog.open||view!=='updates')return;
   added=storedAdditions();if(dialog.open&&view==='updates'){
    pending=validateCandidatePack(raw,[...PRECEDENTS,...added]);
    if(added.length+pending.length>MAX_LOCAL_RECORDS)throw Error('Reviewed local catalogue limit reached');
    renderUpdates();msg('Preview only. Open the evidence links and confirm the award, factual summary and rights before approving.');
   }
  }catch(err){if(sequence!==importSequence||!dialog.open||view!=='updates')return;pending=null;renderUpdates();msg('Candidate not loaded: '+err.message,true);}
 };
 $('btnPrecedentApprove').onclick=()=>{
  if(!pending||!$('precedentAcknowledge').checked){msg('Review the source links and acknowledge review before approval.',true);return;}
  try{
   const current=storedAdditions(),valid=validateCandidatePack(candidatePack(pending),[...PRECEDENTS,...current]);
   if(current.length+valid.length>MAX_LOCAL_RECORDS)throw Error('Reviewed local catalogue limit reached');
   const next=[...current,...valid];localStorage.setItem(KEY,JSON.stringify(next));added=next;
   pending=null;renderUpdates();syncSummary();msg(valid.length+' reviewed projects added to this browser catalogue. Add lessons to any new or existing brief from the sector view.');
  }catch(err){msg('No candidate approved: '+err.message,true);}
 };
 $('btnPrecedentDiscard').onclick=()=>{importSequence++;pending=null;renderUpdates();msg('Candidate preview discarded; catalogue unchanged.');};
 const limits=$('precedentLimits');for(const l of BRIEF_LIMITS)limits.append(node('li','',l));
}
