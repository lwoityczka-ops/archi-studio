import {SHEET_LIMITS,snapshotPlan,validateView,tidy} from './sheet-model.js';
import {prepareSheets,buildSheetPDF} from './sheet-pdf.js';
import {downloadBlob} from './exporters.js';
const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};

export function initSheetDesigner({getProject}){
  const $=id=>document.getElementById(id),dialog=$('sheetDialog'),views=[],manifest=$('sheetManifest'),msg=$('sheetMessage'),pdf=$('btnSheetPDF');
  let plan=null,schedule=null,busy=false,initialized=false;
  const config=()=>({
    format:$('sheetFormat').value,orientation:$('sheetOrientation').value,template:$('sheetTemplate').value,planScale:$('sheetPlanScale').value,
    project:$('sheetProject').value,subtitle:$('sheetSubtitle').value,drawing:$('sheetDrawing').value,revision:$('sheetRevision').value,author:$('sheetAuthor').value,date:$('sheetDate').value,status:$('sheetStatus').value,revisionLog:$('sheetRevisionLog').value
  });
  const assets=()=>({plan,views,schedule});
  function updatePages(){
    manifest.replaceChildren();
    try{
      const {pages}=prepareSheets(config(),assets());
      $('sheetPageCount').textContent=`${pages.length} sheet${pages.length===1?'':'s'} · ${config().format} · ${config().orientation}`;
      for(const p of pages){
        const label=p.kind==='plan'?`${p.title} - ${p.placement.scaleLabel}`:p.kind==='views'?`${p.title} - ${p.cards.length} view(s), NTS`:p.kind==='schedule'?`${p.title} - ${p.rows.length} rows`:p.title;
        manifest.append(node('li',label));
      }
      pdf.disabled=busy;
    }catch(err){$('sheetPageCount').textContent=err.message;pdf.disabled=true;}
  }
  const button=(label,action,disabled=false)=>{const b=node('button',label);b.type='button';b.disabled=disabled||busy;b.onclick=action;return b;};
  const card=(host,title,detail,remove)=>{
    host.replaceChildren();const item=node('div');item.className='sheet-item';const info=node('div');info.className='sheet-item-info';info.append(node('strong',title),node('p',detail));const actions=node('div');actions.className='sheet-item-actions';actions.append(button('Remove',remove));info.append(actions);item.append(info);host.append(item);
  };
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
    updatePages();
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
  $('btnSheetAddPlan').onclick=()=>{if(busy)return;try{plan=snapshotPlan(getProject());msg.textContent='Editable vector plan captured.';render();}catch(err){msg.textContent=err.message;}};
  $('btnSheetClear').onclick=()=>{if(busy)return;for(const v of views)URL.revokeObjectURL(v.url);views.length=0;plan=schedule=null;msg.textContent='Sheet content cleared.';render();};
  for(const id of ['sheetFormat','sheetOrientation','sheetTemplate','sheetPlanScale','sheetRevisionLog'])$(id).addEventListener('input',updatePages);
  pdf.onclick=async()=>{
    if(busy)return;
    busy=true;msg.textContent='Producing PDF locally…';render();
    for(const el of dialog.querySelectorAll('input,select,textarea,button'))el.disabled=true;
    const snapshot=config(),data={plan,views:views.map(v=>({...v})),schedule};
    try{
      const result=await buildSheetPDF(snapshot,data);
      const name=tidy(snapshot.drawing,24).replace(/[^a-zA-Z0-9_-]/g,'_')||'AS';
      downloadBlob(result.blob,`${name}_presentation.pdf`);msg.textContent=`PDF downloaded · ${result.pages} sheets · ${(result.blob.size/1024).toFixed(0)} KiB`;
    }catch(err){msg.textContent=`PDF unavailable: ${err.message}`;}
    finally{busy=false;for(const el of dialog.querySelectorAll('input,select,textarea,button'))el.disabled=false;render();}
  };
  window.addEventListener('pagehide',e=>{if(!e.persisted)for(const v of views)URL.revokeObjectURL(v.url);});
  return {addView,addSchedule,open,canCapture:()=>!busy&&views.length<SHEET_LIMITS.views};
}
