import {blankSpaces,saveSpace,removeSpace,rebindSpaces,spaceStatus,spaceSchedule,spaceCSV,spaceSVG,validateSpaces} from './bim-space-authoring.js';
import {buildIFC} from './bim.js';
const node=(tag,t)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;return n;};
export function initBIMSpaces({getProject,downloadBlob,downloadText,beginQAReceipt}){
 const $=id=>document.getElementById(id),dlg=$('bimSpaceDlg'),form=$('bimSpaceForm'),get=()=>getProject().bimSpaces??blankSpaces();
 const field=k=>$('bimSpace'+k),status=t=>$('bimSpaceMessage').textContent=t;
 const names=['X','Y','Width','Length','Height'];let editing=null,url=null;
 function clearPreview(){if(url)URL.revokeObjectURL(url);url=null;$('bimSpacePreview').removeAttribute('src');$('bimSpacePreview').hidden=true;}
 function clearForm(){editing=null;form.reset();field('Height').value=String(getProject().wallHeight);$('bimSpaceEditTitle').textContent='Add a space occurrence';}
 function render(){
  const p=getProject(),s=get(),state=spaceStatus(p,s),current=['current','review'].includes(state);
  $('bimSpaceSource').textContent='Source: '+state+' · '+s.spaces.length+' occurrence(s). IFC quantities require review; unconfirmed net area stays blank.';
  $('bimSpaceSave').disabled=['stale','blocked'].includes(state);
  $('bimSpaceRebind').disabled=state!=='stale';
  $('bimSpaceIFC').disabled=state!=='current';
  $('bimSpaceCSV').disabled=!current;$('bimSpaceSVG').disabled=!current;
  clearPreview();
  let rows=[];if(current)try{rows=spaceSchedule(p,s);url=URL.createObjectURL(new Blob([spaceSVG(p,s)],{type:'image/svg+xml'}));$('bimSpacePreview').src=url;$('bimSpacePreview').hidden=false;}catch(e){status(e.message);}
  $('bimSpaceList').replaceChildren(...s.spaces.map(r=>{
   const d=node('article');d.className='qa-card';const q=rows.find(x=>x.id===r.id);
   d.append(node('h3',r.code+' — '+r.name),node('p',q?q.footprintArea+' m² footprint · '+(q.netFloorArea===null?'net area unconfirmed':q.netFloorArea+' m² concept net area')+' · '+(r.reviewed?'author-reviewed':'review pending'):'Source needs review; quantities withheld.'));
   const edit=node('button','Edit');edit.type='button';edit.disabled=!current;edit.onclick=()=>{editing=r.id;field('Code').value=r.code;field('Name').value=r.name;for(const k of names)field(k).value=r[k.toLowerCase()];field('Reviewed').checked=r.reviewed;field('Net').checked=r.netArea;$('bimSpaceEditTitle').textContent='Edit '+r.code;field('Code').focus();};
   const del=node('button','Remove');del.type='button';del.onclick=()=>{if(!confirm('Remove space '+r.code+'? Its IFC identity will not be reused.'))return;try{p.bimSpaces=removeSpace(s,r.id);clearForm();render();status('Space removed. Save project to retain changes.');}catch(e){status(e.message);}};
   d.append(edit,del);return d;
  }));
 }
 $('btnBIMSpaceOpen').onclick=()=>{clearForm();status('Enter clear footprints in model metres (plan X right, Y down).');dlg.showModal();render();};
 $('btnBIMSpaceClose').onclick=()=>{clearPreview();dlg.close();};
 dlg.addEventListener('cancel',e=>{e.preventDefault();$('btnBIMSpaceClose').click();});
 $('bimSpaceNew').onclick=clearForm;
 field('Reviewed').onchange=()=>{if(!field('Reviewed').checked)field('Net').checked=false;};
 form.oninput=e=>{if([field('Code'),field('Name'),...names.map(field)].includes(e.target)){field('Reviewed').checked=false;field('Net').checked=false;}};
 form.onsubmit=e=>{e.preventDefault();try{
  const p=getProject(),input={code:field('Code').value,name:field('Name').value,reviewed:field('Reviewed').checked,netArea:field('Net').checked};
  for(const k of names)input[k.toLowerCase()]=field(k).valueAsNumber;
  p.bimSpaces=saveSpace(p,get(),input,editing);clearForm();render();status('Space saved in project. Save the project file to retain changes.');
 }catch(err){status(err.message);}};
 $('bimSpaceRebind').onclick=()=>{if(!confirm('Rebind to the current shell? All space reviews and net area confirmations will be cleared.'))return;try{const p=getProject();p.bimSpaces=rebindSpaces(p,get());clearForm();render();status('Rebound. Review every space again.');}catch(e){status(e.message+' Remove incompatible spaces or restore the original shell.');}};
 function output(fn){try{fn(getProject());status('Local download prepared.');}catch(e){status(e.message);}}
 $('bimSpaceCSV').onclick=()=>output(p=>downloadText(spaceCSV(p,get()),'ArchiStudio-space-schedule.csv','text/csv'));
 $('bimSpaceSVG').onclick=()=>output(p=>downloadText(spaceSVG(p,get()),'ArchiStudio-space-plan.svg','image/svg+xml'));
 $('bimSpaceIFC').onclick=()=>output(p=>{validateSpaces(p,get(),{requireReview:true});const receipt=beginQAReceipt('ifcSpaces'),blob=new Blob([buildIFC(p,{includeSpaces:true})],{type:'application/x-step'}),name='ArchiStudio-authored-spaces.ifc';downloadBlob(blob,name);void receipt(blob,name);});
 return {reset(){clearPreview();clearForm();$('bimSpaceList').replaceChildren();if(dlg.open)dlg.close();}};
}
