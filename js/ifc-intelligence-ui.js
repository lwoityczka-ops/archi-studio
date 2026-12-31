import { buildQuantitySchedule, scheduleCSV } from './ifc-schedule.js';
// All values from untrusted IFC strings are inserted via textContent, never HTML.
const el=(tag,content)=>{const e=document.createElement(tag);if(content!==undefined)e.textContent=String(content);return e;};
const fmt=n=>typeof n==='number'&&Number.isFinite(n)?Number(n.toPrecision(8)).toString():'—';
const raw=v=>v==null?'Not supplied':Array.isArray(v)?v.map(raw).join(' | '):typeof v==='number'?fmt(v):String(v);
const line=(host,s)=>host.append(el('p',s));
function table(host,title,headers,rows,limit=100){
  if(!rows.length)return;
  host.append(el('h3',title));
  const wrap=el('div');wrap.className='ifc-data-scroll';
  const t=el('table');t.className='ifc-data-table';
  const head=el('thead'),tr=el('tr');
  for(const header of headers){const th=el('th',header);th.scope='col';tr.append(th);}
  head.append(tr);t.append(head);
  const body=el('tbody');
  for(const row of rows.slice(0,limit)){const tr=el('tr');for(const value of row)tr.append(el('td',value??'—'));body.append(tr);}
  t.append(body);wrap.append(t);host.append(wrap);
  if(rows.length>limit)line(host,`Showing first ${limit} of ${rows.length} rows.`);
}
const provenance=r=>`${r.origin} #${r.owner}`;
const sourceQuantity=q=>`${raw(q.raw)} ${q.sourceUnit} (${q.unitSource})`;
const normQuantity=q=>q.normalized==null?'Not normalized':`${fmt(q.normalized)} ${q.normalizedUnit}`;
export function createIntelligenceUI({inspector,scheduleHost,status,download,panel}){
  let map=new Map(),available=false,schedule=null,url=null,error='';
  const revoke=()=>{if(url){URL.revokeObjectURL(url);url=null;}};
  const reset=()=>{revoke();available=false;schedule=null;map.clear();error='';inspector.replaceChildren();scheduleHost.replaceChildren();status.textContent='';download.disabled=true;panel.open=false;};
  const load=data=>{
    available=!!data?.ok;error=data?.error||'Metadata was not supplied.';
    map=new Map((data?.elements||[]).map(e=>[e.id,e]));
    status.textContent=available?'Select a visible model or filter.':`Unavailable: ${error}`;
  };
  const inspect=element=>{
    inspector.replaceChildren();if(!element)return;
    if(element.extents)line(inspector,`Mesh extent estimate (X × height × Z): ${element.extents.map(fmt).join(' × ')} m. Not a source quantity.`);
    if(!available){line(inspector,`Source data unavailable: ${error}`);return;}
    const m=map.get(element.id);if(!m){line(inspector,'No source metadata was returned.');return;}
    if(!m.types.length&&!m.properties.length&&!m.quantities.length&&!m.materials.length&&!m.classifications.length)line(inspector,'No supported source properties, quantities or associations were supplied.');
    table(inspector,'Assigned types',['Type','STEP ID'],m.types.map(r=>[r.name||r.kind,`#${r.id}`]));
    table(inspector,'Published properties',['Property set / value','Source'],m.properties.map(r=>[`${r.setName} · ${r.name}: ${r.unsupported?'Unsupported '+r.kind:raw(r.value)}${r.unit?' '+r.unit+' ('+r.unitSource+')':''}`,`${provenance(r)} · #${r.setId}/#${r.id}`]),256);
    table(inspector,'Published quantities',['Quantity / source','Normalized value / origin'],m.quantities.map(q=>[`${q.setName} · ${q.name}: ${sourceQuantity(q)}`,`${normQuantity(q)} · ${provenance(q)} · #${q.setId}/#${q.id}`]),256);
    table(inspector,'Material associations',['Material / definition','Source'],m.materials.map(r=>[`${r.name||r.kind} · ${r.kind}`,`${provenance(r)} · #${r.id}`]),256);
    table(inspector,'Classification associations',['Classification / code','Source'],m.classifications.map(r=>[[r.name,r.code,r.kind].filter(Boolean).join(' · '),`${provenance(r)} · #${r.id}`]),256);
    if(m.unsupportedQuantities)line(inspector,`${m.unsupportedQuantities} unsupported or invalid quantity entries omitted.`);
  };
  const draw=()=>{
    scheduleHost.replaceChildren();if(!available||!schedule)return;
    const s=schedule;
    line(scheduleHost,`${s.covered} of ${s.elements} visible elements have supported published occurrence quantities. ${s.unresolved} entries not normalized; ${s.typeExcluded} type quantity entries excluded; ${s.unsupported} unsupported or invalid entries omitted.`);
    table(scheduleHost,'Visible element counts',['Storey','Class','Count'],s.counts.map(r=>[`${r.storey}${r.storeyId==null?'':' #'+r.storeyId}`,r.type,r.count]));
    table(scheduleHost,'Sums of published values (not additive across rows)',['Storey / class','Set / quantity / method','Sum','Coverage / status'],s.totals.map(r=>[`${r.storey}${r.storeyId==null?'':' #'+r.storeyId} · ${r.type}`,`${r.set} · ${r.name} · ${r.method||'method not supplied'}`,r.total==null?'Not summed':`${fmt(r.total)} ${r.unit}`,`${r.covered}/${r.count} · ${r.status}`]));
    table(scheduleHost,'Occurrence line items',['Element','Quantity / source','Normalized','Status'],s.rows.map(({element:e,storey,q,status})=>[`${storey} · ${e.type} #${e.id} · ${e.name}`,q?`${q.setName} · ${q.name} · ${sourceQuantity(q)}`:'—',q?normQuantity(q):'—',status]));
    if(!s.rows.length)line(scheduleHost,'No visible elements.');
  };
  const update=(elements,storeys)=>{
    schedule=available?buildQuantitySchedule(elements,map,storeys):null;
    if(available)status.textContent=`${schedule.covered}/${schedule.elements} visible elements with occurrence quantities`;
    download.disabled=!available||!schedule?.elements;if(panel.open)draw();
  };
  panel.addEventListener('toggle',()=>{if(panel.open)draw();});
  download.onclick=()=>{
    if(!available||!schedule?.elements)return;
    revoke();url=URL.createObjectURL(new Blob([scheduleCSV(schedule)],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='archistudio-visible-occurrence-quantities.csv';a.click();
    // Keep only the current export URL, revoked on next download or close.
  };
  return {reset,load,inspect,update,getSchedule:()=>schedule};
}
