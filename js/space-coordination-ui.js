import {blankCoordination,initCoordination,recordMapping,confirmScope,confirmAreaBasis,buildCoordinationReport,captureBaseline,setCoordinationDrawing,coordinationCSV,programmeCoordinationCSV,coordinationRequirementsCSV} from './space-coordination.js';
import {prepareCoordinationDrawing,buildCoordinationPDF} from './space-coordination-pdf.js';
import {normalizeProgramme} from './room-programme.js';
const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
const display=x=>x===null||x===undefined?'Unknown':String(x);
export function initSpaceCoordination({getProject,downloadText,downloadBlob,beginQAReceipt}){
 const $=id=>document.getElementById(id),dlg=$('spaceCoordDlg'),get=()=>getProject().spaceCoordination??blankCoordination(),status=t=>$('spaceCoordMessage').textContent=t;
 let report=null,generation=0,busy=false;
 const options=(el,arr,selected='')=>{el.replaceChildren(...arr.map(([v,t])=>{const o=node('option',t);o.value=v;return o;}));if(arr.some(([v])=>v===selected))el.value=selected;};
 const setDisabled=disabled=>{for(const id of ['spaceCoordMapSave','spaceCoordScopeSave','spaceCoordBasisSave','spaceCoordBaseline','spaceCoordDrawingSave','spaceCoordPDF','spaceCoordJSON','spaceCoordCSV','spaceCoordProgrammeCSV','spaceCoordRequirementsCSV','spaceCoordClearOrphan'])$(id).disabled=disabled;};
 function mappingFields(){
  const s=report?.spaces.find(x=>String(x.id)===$('spaceCoordOccurrence').value);
  const choices=[['unreviewed','Reset / unreviewed'],['exclude','Exclude with reason'],...(report?.rows??[]).filter(r=>r.scope==='indoor').map(r=>[r.id,r.name+' ('+r.id+')'])];
  options($('spaceCoordType'),choices,s?.roomId??(s?.decision==='exclude'?'exclude':'unreviewed'));
  $('spaceCoordReason').value=s?.reason??'';
  $('spaceCoordSelected').textContent=s?s.tag+' · '+s.code+' · '+s.decision+' · '+display(s.netFloorArea)+' m² concept net area':'Choose an occurrence.';
 }
 function render(){
  const p=getProject(),w=get(),selected=$('spaceCoordOccurrence').value,room=$('spaceCoordBasisRoom').value;report=null;setDisabled(true);
  $('spaceCoordRevision').value=w.revision;$('spaceCoordScale').value=w.scale;$('spaceCoordScopeNote').value=w.scope?.note??'';
  $('spaceCoordMetrics').replaceChildren();$('spaceCoordBriefExceptions').replaceChildren();$('spaceCoordRooms').replaceChildren();$('spaceCoordSpaces').replaceChildren();$('spaceCoordChanges').replaceChildren();
  $('spaceCoordSource').textContent='Active programme: '+normalizeProgramme(p.roomProgramme).sector+' · Workspace: '+(w.sector??'not started');
  try{report=buildCoordinationReport(p,w);}catch(e){$('spaceCoordSource').textContent+=' · '+e.message;$('spaceCoordFields').hidden=true;return;}
  $('spaceCoordFields').hidden=false;setDisabled(busy);
  const r=report,assigned=r.spaces.filter(s=>s.decision==='assign').length,pending=r.spaces.filter(s=>['unreviewed','stale'].includes(s.decision)).length;
  for(const [caption,value] of [['Occurrences',r.spaces.length],['Assigned',assigned],['Pending review',pending],['Open client prompts',r.briefOpen],['Scope',r.scopeReady?'Reviewed':'Pending / stale']]){
   const d=node('div');d.className='precedent-metric';d.append(node('strong',String(value)),node('span',caption));$('spaceCoordMetrics').append(d);
  }
  const briefList=node('details');briefList.append(node('summary','Open / required client briefing prompts ('+r.briefOpen+')'));
  const bl=node('ul');for(const item of r.briefOpenItems)bl.append(node('li',item.status+' · '+item.title+' ('+item.id+')'));briefList.append(bl);$('spaceCoordBriefExceptions').append(briefList);
  options($('spaceCoordOccurrence'),r.spaces.map(s=>[String(s.id),s.tag+' · '+s.code+' · '+s.name]),selected);mappingFields();
  options($('spaceCoordBasisRoom'),r.rows.filter(s=>s.scope==='indoor').map(s=>[s.id,s.name+' ('+s.id+')']),room);
  $('spaceCoordBasis').value=r.rows.find(s=>s.id===$('spaceCoordBasisRoom').value)?.areaBasis??'';
  options($('spaceCoordOrphan'),r.orphanMappings.map(s=>[String(s),'Removed occurrence S-'+s]));$('spaceCoordClearOrphan').disabled=busy||!r.orphanMappings.length;
  for(const s of r.spaces){
   const d=node('article');d.className='qa-card';d.append(node('h3',s.tag+' · '+s.code+' — '+s.name),node('p',s.decision+' · '+(s.roomName??'No assigned room type')+' · footprint '+s.footprintArea+' m² · concept net '+display(s.netFloorArea)+' m²'));$('spaceCoordSpaces').append(d);
  }
  for(const s of r.rows){
   const d=node('article');d.className='qa-card';d.append(node('h3',s.name),node('p','Count target '+display(s.plannedCount)+' / mapped '+s.mappedCount+' / delta '+display(s.countDelta)),node('p','Area target '+display(s.plannedArea)+' m² / known net subtotal '+display(s.knownNetArea)+' m² / delta '+display(s.areaDelta)+' m² ('+s.areaCovered+'/'+s.mappedCount+' covered)'),node('p','Room data sheet: '+s.dataSheet.state+(s.dataSheet.open===null?'':' · '+s.dataSheet.open+' open, '+s.dataSheet.required+' required, '+s.dataSheet.reviewRequired+' review-required')),node('p',s.reasons.join(' · ')||'Recorded comparison; not approval.'));if(s.pendingRequirements?.length){const detail=node('details');detail.append(node('summary','Open / required / review-required items ('+s.pendingRequirements.length+')'));const list=node('ul');for(const item of s.pendingRequirements)list.append(node('li',item.effectiveStatus+' · '+item.discipline+' · '+item.title+' ('+item.id+')'+(item.drawingRef?' · user reference: '+item.drawingRef:'')));detail.append(list);d.append(detail);}else if(s.pendingRequirements===null)d.append(node('p','Individual requirement coverage is unknown until a room data sheet is captured.'));$('spaceCoordRooms').append(d);
  }
  const rev=r.revision;
  $('spaceCoordChanges').append(node('p',rev?'Baseline '+rev.label+' · '+rev.spaces.length+' occurrence and '+rev.rooms.length+' programme changes':'No comparison baseline captured.'));
  if(rev)for(const s of [...rev.spaces,...rev.rooms]){const t=s.after??s.before;$('spaceCoordChanges').append(node('p',s.kind+' · '+(t.code??t.name)+' · '+(s.fields.join(', ')||'record added / removed')));}
  try{const d=prepareCoordinationDrawing(p);$('spaceCoordDrawingInfo').textContent=d.placement.scaleLabel+' · '+d.tags.filter(t=>!t.drawn).length+' tags too small to print, listed in schedule.';}catch(e){$('spaceCoordDrawingInfo').textContent=e.message;$('spaceCoordPDF').disabled=true;}
 }
 function change(fn,message){if(busy)return;try{const p=getProject();p.spaceCoordination=fn(p,get());render();status(message+' Save project to retain changes.');}catch(e){status(e.message);}}
 $('btnSpaceCoordOpen').onclick=()=>{generation++;busy=false;status('Explicitly review links, scope and area comparability.');dlg.showModal();render();};
 $('btnSpaceCoordClose').onclick=()=>{generation++;busy=false;dlg.close();};
 dlg.addEventListener('cancel',e=>{e.preventDefault();$('btnSpaceCoordClose').click();});
 $('spaceCoordInit').onclick=()=>{const w=get();if(w.sector&&!confirm('Rebind the workspace and clear its assignments, scope and area basis confirmations? A baseline survives only within the same project lineage and programme sector.'))return;change((p,w)=>initCoordination(p,w),'Coordination workspace bound.');};
 $('spaceCoordOccurrence').onchange=mappingFields;
 $('spaceCoordBasisRoom').onchange=()=>{$('spaceCoordBasis').value=report?.rows.find(r=>r.id===$('spaceCoordBasisRoom').value)?.areaBasis??'';};
 $('spaceCoordMapForm').onsubmit=e=>{e.preventDefault();const choice=$('spaceCoordType').value;change((p,w)=>recordMapping(p,w,Number($('spaceCoordOccurrence').value),choice==='unreviewed'?{kind:choice}:choice==='exclude'?{kind:choice,reason:$('spaceCoordReason').value}:{kind:'assign',roomId:choice}),'Assignment recorded.');};
 $('spaceCoordClearOrphan').onclick=()=>change((p,w)=>recordMapping(p,w,Number($('spaceCoordOrphan').value),{kind:'unreviewed'}),'Removed-occurrence mapping cleared.');
 $('spaceCoordScopeForm').onsubmit=e=>{e.preventDefault();change((p,w)=>confirmScope(p,w,$('spaceCoordScopeNote').value),'Scope review recorded.');};
 $('spaceCoordBasisForm').onsubmit=e=>{e.preventDefault();change((p,w)=>confirmAreaBasis(p,w,$('spaceCoordBasisRoom').value,$('spaceCoordBasis').value),'Area basis recorded.');};
 $('spaceCoordDrawingForm').onsubmit=e=>{e.preventDefault();change((p,w)=>setCoordinationDrawing(w,$('spaceCoordScale').value,$('spaceCoordRevision').value),'Drawing settings saved.');};
 $('spaceCoordBaseline').onclick=()=>{if(get().baseline&&!confirm('Replace the previous comparison baseline? Save a separate project copy if it must be retained.'))return;change((p,w)=>captureBaseline(p,w,$('spaceCoordBaselineLabel').value),'Comparison baseline captured.');};
 const output=fn=>{if(busy)return;try{fn(buildCoordinationReport(getProject()));status('Local download prepared; review before sharing.');}catch(e){status(e.message);}};
 $('spaceCoordJSON').onclick=()=>output(r=>downloadText(JSON.stringify(r,null,2),'ArchiStudio-space-coordination.json','application/json'));
 $('spaceCoordCSV').onclick=()=>output(r=>downloadText(coordinationCSV(r),'ArchiStudio-coordinated-occurrences.csv','text/csv'));
 $('spaceCoordProgrammeCSV').onclick=()=>output(r=>downloadText(programmeCoordinationCSV(r),'ArchiStudio-coordinated-programme.csv','text/csv'));
 $('spaceCoordRequirementsCSV').onclick=()=>output(r=>downloadText(coordinationRequirementsCSV(r),'ArchiStudio-coordination-requirements.csv','text/csv'));
 $('spaceCoordPDF').onclick=async()=>{
  if(busy)return;const token=++generation;busy=true;render();status('Building local vector PDF...');
  try{const p=getProject(),receipt=beginQAReceipt('coordinationPDF'),out=await buildCoordinationPDF(p);if(token!==generation)return;const name='ArchiStudio-coordinated-space-drawings.pdf';downloadBlob(out.blob,name);void receipt(out.blob,name);status('PDF prepared: '+out.pages+' pages. Review the actual drawing and print scale.');}
  catch(e){if(token===generation)status(e.message);}finally{if(token===generation){busy=false;render();}}
 };
 return {reset(){generation++;busy=false;report=null;$('spaceCoordBriefExceptions').replaceChildren();if(dlg.open)dlg.close();$('spaceCoordSpaces').replaceChildren();$('spaceCoordRooms').replaceChildren();$('spaceCoordChanges').replaceChildren();}};
}
