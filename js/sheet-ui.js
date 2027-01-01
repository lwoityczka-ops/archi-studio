import {SHEET_LIMITS,snapshotPlan,validateView,tidy} from './sheet-model.js';
import {captureTechnical,technicalStatus,technicalBinding,technicalDXF,TECHNICAL_LIMIT} from './technical-drawings.js';
import {prepareSheets,buildSheetPDF} from './sheet-pdf.js';
import {downloadBlob} from './exporters.js';
const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};

export function initSheetDesigner({getProject,beginQAReceipt=()=>()=>{}}){
  const $=id=>document.getElementById(id),dialog=$('sheetDialog'),views=[],technical=[],manifest=$('sheetManifest'),msg=$('sheetMessage'),pdf=$('btnSheetPDF');
  let plan=null,planBinding=null,schedule=null,busy=false,initialized=false,foreign=false;
  const config=()=>({
    format:$('sheetFormat').value,orientation:$('sheetOrientation').value,template:$('sheetTemplate').value,planScale:$('sheetPlanScale').value,
    project:$('sheetProject').value,subtitle:$('sheetSubtitle').value,drawing:$('sheetDrawing').value,revision:$('sheetRevision').value,author:$('sheetAuthor').value,date:$('sheetDate').value,status:$('sheetStatus').value,revisionLog:$('sheetRevisionLog').value
  });
  const assets=()=>({plan,views,schedule,technical,planBinding});
  const qaSnapshot=()=>({...assets(),config:config(),foreign});
  function assertCurrentTechnical(){
    if(foreign&&(plan||technical.length||views.length||schedule))throw Error('Sheet source changed after project load. Clear previous captures before export.');
    if(!technical.length)return;
    const binding=technicalBinding(getProject());
    if(technical.some(d=>d.binding!==binding))throw Error('Technical drawing source changed. Remove stale views and recapture before PDF/DXF export.');
    if(plan&&planBinding!==binding)throw Error('The captured plan is from a different source snapshot. Recapture or remove the plan.');
  }
  function updatePages(){
    manifest.replaceChildren();
    try{
      assertCurrentTechnical();
      const {pages}=prepareSheets(config(),assets());
      $('sheetPageCount').textContent=`${pages.length} sheet${pages.length===1?'':'s'} · ${config().format} · ${config().orientation}`;
      for(const p of pages){
        const label=['plan','technical'].includes(p.kind)?`${p.title} - ${p.placement.scaleLabel}`:p.kind==='views'?`${p.title} - ${p.cards.length} view(s), NTS`:p.kind==='schedule'?`${p.title} - ${p.rows.length} rows`:p.title;
        manifest.append(node('li',label));
      }
      pdf.disabled=busy;
    }catch(err){$('sheetPageCount').textContent=err.message;pdf.disabled=true;}
  }
  const button=(label,action,disabled=false)=>{const b=node('button',label);b.type='button';b.disabled=disabled||busy;b.onclick=action;return b;};
  const card=(host,title,detail,remove)=>{
    host.replaceChildren();const item=node('div');item.className='sheet-item';const info=node('div');info.className='sheet-item-info';info.append(node('strong',title),node('p',detail));const actions=node('div');actions.className='sheet-item-actions';actions.append(button('Remove',remove));info.append(actions);item.append(info);host.append(item);
  };
  function preview(d){
    const c=node('canvas');c.width=440;c.height=140;c.className='technical-preview';c.setAttribute('aria-label',d.title+' preview, not to scale');
    const ctx=c.getContext('2d'),[u,z]=d.bounds.min,[U,Z]=d.bounds.max,k=Math.min((c.width-18)/(U-u),(c.height-18)/(Z-z)),ox=(c.width-(U-u)*k)/2,oy=(c.height-(Z-z)*k)/2;
    const xy=([a,b])=>[ox+(a-u)*k,oy+(Z-b)*k];
    ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
    const colors={wall:d.kind==='section'?'#b9c4c4':'#f9f8f3',floor:'#dfe1e0',ceiling:'#e5e7e5',frame:'#5b6b6f',glazing:'#d0e6ea'};
    for(const f of d.faces){ctx.fillStyle=colors[f.role];ctx.fillRect(...xy([f.u0,f.z1]),(f.u1-f.u0)*k,(f.z1-f.z0)*k);}
    ctx.strokeStyle='#1d272d';for(const e of d.edges){ctx.lineWidth=e.type==='cut'?1.7:e.type==='outline'?1.15:.7;ctx.beginPath();ctx.moveTo(...xy(e.a));ctx.lineTo(...xy(e.b));ctx.stroke();}
    return c;
  }
  function renderTechnical(){
    const host=$('sheetTechnicalCards');host.replaceChildren();
    technical.forEach((d,i)=>{
      const current=technicalStatus(getProject(),d)==='current',item=node('div');item.className='sheet-item technical-item';const info=node('div');info.className='sheet-item-info';
      info.append(node('strong',d.title),node('p',d.viewLabel+' | '+(!current?'STALE - recapture required':d.provisional?'Assumed units - fit only':'Current model metres')));
      const acts=node('div');acts.className='sheet-item-actions';
      acts.append(button('Recapture',()=>{try{technical[i]=captureTechnical(getProject(),d);msg.textContent='Technical drawing recaptured.';render();}catch(err){msg.textContent=err.message;}}),button('DXF linework',()=>{try{if(technicalStatus(getProject(),d)!=='current')throw Error('Source changed; recapture before export.');const name=d.title.replace(/[^a-zA-Z0-9_-]/g,'_');downloadBlob(new Blob([technicalDXF(d)],{type:'application/dxf'}),name+'.dxf');msg.textContent='DXF downloaded in view-local metres; linework only.';}catch(err){msg.textContent=err.message;}},!current||d.provisional),button('Remove',()=>{technical.splice(i,1);render();}));
      info.append(acts);item.append(preview(d),info);host.append(item);
    });
    $('btnSheetAddTechnical').disabled=busy||technical.length>=TECHNICAL_LIMIT;
    $('btnSheetAllElevations').disabled=busy||technical.length+4>TECHNICAL_LIMIT;
  }
  function cutHint(reset=false){
    const isSection=$('sheetTechKind').value==='section',axis=$('sheetTechDirection').value.endsWith('X')?'X':'Y';
    $('sheetTechCutLabel').hidden=!isSection;
    if(!isSection){$('sheetTechHint').textContent='Model axes, not compass directions. Visible surfaces with schematic opaque glazing.';return;}
    const key=axis.toLowerCase(),ws=getProject().walls||[],coords=ws.flatMap(w=>[w[key+'1'],w[key+'2']]).filter(Number.isFinite);
    if(reset&&coords.length)$('sheetTechCut').value=String(Number(((Math.min(...coords)+Math.max(...coords))/2).toFixed(4)));
    $('sheetTechHint').textContent='Cut '+axis+' in model metres'+(coords.length?' (wall centreline extent '+Math.min(...coords).toFixed(2)+' to '+Math.max(...coords).toFixed(2)+')':'')+'. Only actual intersected solids, no background projection.';
  }
  function render(){
    $('sheetPlanCard').replaceChildren();$('sheetScheduleCard').replaceChildren();$('sheetViews').replaceChildren();
    if(plan)card($('sheetPlanCard'),'Vector concept plan',`${plan.source} · ${plan.wallCount} walls · ${plan.provisional?'assumed scale, NTS only':'model metres'}`,()=>{plan=null;render();});
    views.forEach((v,i)=>{
      const item=node('div');item.className='sheet-item';
      const img=node('img');img.src=v.url;img.alt=v.title;
      const info=node('div');info.className='sheet-item-info';const title=node('input');title.value=v.title;title.maxLength=100;title.setAttribute('aria-label',`View ${i+1} caption`);
      title.oninput=()=>{v.title=tidy(title.value,100)||'Architectural view';img.alt=v.title;};
      const actions=node('div');actions.className='sheet-item-actions';
      actions.append(button('Move up',()=>{[views[i-1],views[i]]=[views[i],views[i-1]];render();},i===0),button('Move down',()=>{[views[i],views[i+1]]=[views[i+1],views[i]];render();},i===views.length-1),button('Remove',()=>{URL.revokeObjectURL(v.url);views.splice(i,1);render();}));
      info.append(title,node('p',`NTS · ${v.source} · ${v.detail}`),actions);item.append(img,info);$('sheetViews').append(item);
    });
    if(schedule)card($('sheetScheduleCard'),'Published IFC schedule',`${schedule.source} · ${schedule.covered}/${schedule.elements} visible elements with occurrence quantities · ${schedule.rows.length} summary rows${schedule.omitted?` · ${schedule.omitted} omitted`:''}`,()=>{schedule=null;render();});
    renderTechnical();cutHint();updatePages();
  }
  function open(){
    if(!initialized){
      $('sheetProject').value=tidy(getProject().projectName,100);const d=new Date(),local=new Date(d.getTime()-d.getTimezoneOffset()*60000);$('sheetDate').value=local.toISOString().slice(0,10);initialized=true;
    }
    msg.textContent='';render();if(!dialog.open)dialog.showModal();
  }
  const addView=v=>{
    if(busy)throw Error('PDF export in progress.');
    validateView(v,views);
    const view={blob:v.blob,width:v.width,height:v.height,title:tidy(v.title,100)||'Architectural view',source:tidy(v.source,120),detail:tidy(v.detail,220),finishes:[...new Set(v.finishes||[])].slice(0,6)};
    view.url=URL.createObjectURL(view.blob);views.push(view);if(dialog.open)render();
    return views.length;
  };
  const addSchedule=v=>{if(busy)throw Error('PDF export in progress.');schedule=v;if(dialog.open)render();return schedule.rows.length;};
  $('btnSheetOpen').onclick=open;
  $('btnSheetClose').onclick=()=>{if(!busy)dialog.close();};
  dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
  $('btnSheetAddPlan').onclick=()=>{if(busy)return;try{plan=snapshotPlan(getProject());try{planBinding=technicalBinding(getProject());}catch{planBinding=null;}msg.textContent='Editable vector plan captured.';render();}catch(err){msg.textContent=err.message;}};
  $('btnSheetClear').onclick=()=>{if(busy)return;for(const v of views)URL.revokeObjectURL(v.url);views.length=0;technical.length=0;plan=schedule=planBinding=null;foreign=false;msg.textContent='Sheet content cleared.';render();};
  $('sheetTechKind').onchange=()=>cutHint(true);$('sheetTechDirection').onchange=()=>cutHint(true);
  $('btnSheetAddTechnical').onclick=()=>{if(busy||technical.length>=TECHNICAL_LIMIT)return;try{
    const kind=$('sheetTechKind').value,direction=$('sheetTechDirection').value,cut=$('sheetTechCut').valueAsNumber;
    technical.push(captureTechnical(getProject(),{kind,direction,cut}));msg.textContent='Technical vector drawing captured.';render();
  }catch(err){msg.textContent=err.message;}};
  $('btnSheetAllElevations').onclick=()=>{if(busy||technical.length+4>TECHNICAL_LIMIT)return;try{
    const captures=['minY','maxY','minX','maxX'].map(direction=>captureTechnical(getProject(),{kind:'elevation',direction}));
    technical.push(...captures);msg.textContent='Four elevations captured from the current shell.';render();
  }catch(err){msg.textContent=err.message;}};
  for(const id of ['sheetFormat','sheetOrientation','sheetTemplate','sheetPlanScale','sheetRevisionLog'])$(id).addEventListener('input',updatePages);
  pdf.onclick=async()=>{
    if(busy)return;
    try{assertCurrentTechnical();}catch(err){msg.textContent=err.message;updatePages();return;}
    busy=true;msg.textContent='Producing PDF locally…';render();
    for(const el of dialog.querySelectorAll('input,select,textarea,button'))el.disabled=true;
    const snapshot=config(),data={plan,views:views.map(v=>({...v})),schedule,technical:[...technical],planBinding};
    const receipt=beginQAReceipt('sheets',{...data,config:snapshot,foreign});
    try{
      const result=await buildSheetPDF(snapshot,data);
      const name=tidy(snapshot.drawing,24).replace(/[^a-zA-Z0-9_-]/g,'_')||'AS';
      const filename=`${name}_presentation.pdf`;downloadBlob(result.blob,filename);void receipt(result.blob,filename);msg.textContent=`PDF downloaded · ${result.pages} sheets · ${(result.blob.size/1024).toFixed(0)} KiB`;
    }catch(err){msg.textContent=`PDF unavailable: ${err.message}`;}
    finally{busy=false;for(const el of dialog.querySelectorAll('input,select,textarea,button'))el.disabled=false;render();}
  };
  window.addEventListener('pagehide',e=>{if(!e.persisted)for(const v of views)URL.revokeObjectURL(v.url);});
  return {addView,addSchedule,open,qaSnapshot,markProjectLoad(){foreign=!!(plan||technical.length||views.length||schedule);},canCapture:()=>!busy&&views.length<SHEET_LIMITS.views};
}
