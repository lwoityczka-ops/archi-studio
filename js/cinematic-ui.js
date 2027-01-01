import {createSequence,validateSequence,sequenceStatus,FPS} from './cinematic-walkthrough.js';
import {validateVisualScene} from './visual-scene.js';
import {exportVisualSceneGLB} from './visual-scene-export.js';
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
const button=(text,fn)=>{const n=el('button',text,'precedent-secondary');n.type='button';n.onclick=fn;return n;};
const field=(text,input)=>{const label=el('label','','precedent-field');label.append(el('span',text),input);return label;};
export function initCinematic({getProject,getScene,getSequence,setSequence,downloadBlob,beginQAReceipt=()=>()=>{}}){
 const $=id=>document.getElementById(id),dlg=$('cinematicDlg'),host=$('cinematicContent'),status=$('cinematicStatus');
 let busy=false,dirty=false,epoch=0;
 const tell=(t,error=false)=>{status.textContent=t;status.classList.toggle('programme-error',error);};
 const guard=f=>{try{f();}catch(e){tell(e.message,true);}};
 const discard=()=>!dirty||confirm('Discard unrecorded clip edits?');
 function render(){
  dirty=false;host.replaceChildren();const p=getProject(),s=getScene(),q=getSequence(),st=sequenceStatus(p,s,q);
  let v;try{v=validateVisualScene(p,s);}catch{}
  $('btnCinematicCreate').disabled=busy||!v?.shots.length;
  $('btnCinematicCreate').textContent=q?'Replace sequence':'Create sequence';
  $('btnCinematicClear').disabled=busy||!q;
  $('btnCinematicExport').disabled=busy||st!=='current'||!q?.clips?.length;
  if(busy){host.append(el('p','Preparing the local GLB…'));return;}
  if(!v){host.append(el('p','Create and record current cameras in Scene studio first. Old sequences are retained until explicitly replaced.','programme-source'));return;}
  if(st!=='current'){host.append(el('p',st==='changed'?'Source or scene changed. The previous sequence is retained but cannot export against this scene. Replace it explicitly after reviewing your cameras.':'Create a sequence using the saved scene cameras.','programme-source'));return;}
  let r;try{r=validateSequence(p,s,q);}catch(e){tell(e.message,true);return;}
  const total=r.clips.reduce((n,c)=>n+c.frames,0);
  host.append(el('p',r.clips.length+' / 4 clips · '+total+' / 480 frames · '+(total/FPS).toFixed(2)+' seconds · 24 fps','programme-source'));
  const list=el('section','','programme-card');host.append(list);
  const form=el('form','','programme-grid');const select=()=>{const n=el('select');for(const [i,c] of v.shots.entries()){const o=el('option',c.name+' · '+c.mood+' · '+c.lens+' mm');o.value=String(i);n.append(o);}return n;};
  const start=select(),end=select(),frames=el('input');frames.type='number';frames.min='12';frames.max='240';frames.step='1';frames.value='48';frames.required=true;
  let editing=-1;form.append(field('Start camera',start),field('End camera',end),field('Frames (24 frames = 1 second)',frames));
  const save=el('button','Record clip','precedent-primary');save.type='submit';form.append(save);form.oninput=()=>{dirty=true;};
  function record(clips,message){setSequence(validateSequence(p,s,{...r,clips}));render();tell(message);}
  form.onsubmit=e=>{e.preventDefault();guard(()=>{const c={start:Number(start.value),end:Number(end.value),frames:frames.valueAsNumber};record(editing<0?[...r.clips,c]:r.clips.map((x,i)=>i===editing?c:x),'Clip recorded.');});};
  form.append(button('New clip',()=>{if(!discard())return;editing=-1;start.value='0';end.value='0';frames.value='48';dirty=false;save.textContent='Record clip';}));
  for(const [i,c] of r.clips.entries()){
   const row=el('div','','cinematic-list-row'),label=el('div');label.append(el('strong',(i+1)+'. '+v.shots[c.start].name+' → '+v.shots[c.end].name),el('p',(c.frames/FPS).toFixed(2)+' s · '+v.shots[c.start].mood+' · '+(i?'Hard cut':'Opening shot'),'precedent-meta'));const actions=el('div','','cinematic-clip-actions');row.append(label,actions);
   actions.append(button('Edit',()=>{if(!discard())return;editing=i;start.value=String(c.start);end.value=String(c.end);frames.value=String(c.frames);save.textContent='Update clip';dirty=false;form.scrollIntoView({block:'nearest'});}));
   for(const [delta,title] of [[-1,'Move earlier'],[1,'Move later']]){const move=button(title,()=>{if(!discard())return;guard(()=>{const clips=[...r.clips];[clips[i],clips[i+delta]]=[clips[i+delta],clips[i]];record(clips,'Clip order updated.');});});move.disabled=i+delta<0||i+delta>=r.clips.length;actions.append(move);}
   actions.append(button('Remove',()=>{if(discard()&&confirm('Remove clip?'))guard(()=>record(r.clips.filter((_,j)=>i!==j),'Clip removed.'));}));list.append(row);
  }
  list.append(form);
 }
 $('btnCinematicOpen').onclick=()=>{render();tell('Use Scene studio to edit camera positions, aim and lenses.');dlg.showModal();};
 $('btnCinematicCreate').onclick=()=>{if(busy||!discard()||(getSequence()&&!confirm('Replace saved sequence with an empty sequence?')))return;guard(()=>{setSequence(createSequence(getProject(),getScene()));render();tell('Sequence created. Record clips in playback order.');});};
 $('btnCinematicClear').onclick=()=>{if(!busy&&discard()&&confirm('Clear the saved sequence?')){setSequence(null);render();tell('Sequence removed.');}};
 $('btnCinematicClose').onclick=()=>{if(!busy&&discard()){dirty=false;dlg.close();}};
 dlg.addEventListener('cancel',e=>{e.preventDefault();$('btnCinematicClose').click();});
 $('btnCinematicExport').onclick=async()=>{
  if(busy||dirty){tell('Record or discard unrecorded clip edits before export.',true);return;}
  const token=epoch;busy=true;render();tell('Exporting local cinematic scene GLB…');
  try{const p=getProject(),receipt=beginQAReceipt('cinematic'),buf=await exportVisualSceneGLB(p,getScene(),{cinematic:getSequence()});if(token!==epoch)return;
   const name=String(p.projectName??'ArchiStudio').replace(/[^a-zA-Z0-9_-]+/g,'_').slice(0,80)||'ArchiStudio';const blob=new Blob([buf],{type:'model/gltf-binary'}),filename=name+'_cinematic.glb';downloadBlob(blob,filename);void receipt(blob,filename);tell('GLB downloaded. Use the local Blender cinematic runner and encoder (docs/cinematic-walkthrough-validation.md).');
  }catch(e){if(token===epoch)tell(e.message,true);}
  finally{busy=false;if(token===epoch)render();}
 };
 return {reset(){epoch++;dirty=false;host.replaceChildren();if(dlg.open)dlg.close();}};
}
