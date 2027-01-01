import {ASSETS,WALL_FINISHES,FLOOR_FINISHES,MOODS,createVisualScene,sceneSourceStatus,validateVisualScene} from './visual-scene.js';
import {exportVisualSceneGLB} from './visual-scene-export.js';
import {makeScenePlan} from './visual-scene-plan.js';
import {conceptPlanBounds} from './concept-shell.js';
const el=(tag,t='',c='')=>{const n=document.createElement(tag);if(t)n.textContent=t;if(c)n.className=c;return n;};
const button=(t,fn,c='precedent-secondary')=>{const n=el('button',t,c);n.type='button';n.onclick=fn;return n;};
const option=(value,title)=>{const n=el('option',title);n.value=value;return n;};
function select(choices,value){const n=el('select');for(const [v,t] of choices)n.append(option(v,t));n.value=value;return n;}
function textInput(value,type='text'){const n=el('input');n.type=type;n.value=value??'';return n;}
function numberInput(value,step='0.01'){const n=textInput(value,'number');n.step=step;n.required=true;return n;}
const field=(label,node)=>{const n=el('label','','precedent-field');n.append(el('span',label),node);return n;};
const choices=a=>a.map(v=>[v,v.charAt(0).toUpperCase()+v.slice(1)]);
const num=n=>n.value.trim()===''?NaN:Number(n.value);
const round=n=>Number(n.toFixed(2));
export function initVisualScene({getProject,getScene,setScene,downloadBlob,beginQAReceipt=()=>()=>{}}){
 const $=id=>document.getElementById(id),dlg=$('visualSceneDlg'),host=$('visualSceneContent'),status=$('visualSceneStatus');
 let busy=false,dirty=new Set(),epoch=0;
 const tell=(t,error=false)=>{status.textContent=t;status.classList.toggle('programme-error',error);};
 const guard=fn=>{try{fn();}catch(e){tell(e.message,true);}};
 const leave=(allow=null)=>![...dirty].some(f=>f!==allow)||confirm('Discard unrecorded visualization edits?');
 const navigateForm=f=>{if([...dirty].some(x=>x!==f)){tell('Record edits in the other form first, or close and reopen to discard.',true);return false;}return !dirty.has(f)||confirm('Discard unrecorded edits in this form?');};
 function mutate(fn,message){if(busy)return;guard(()=>{const scene=validateVisualScene(getProject(),getScene());setScene(validateVisualScene(getProject(),fn(scene)));dirty.clear();render();tell(message);});}
 function form(){const f=el('form','','programme-grid');f.oninput=()=>{dirty.add(f);};return f;}
 function save(f,label,callback){const n=el('button',label,'precedent-primary');n.type='submit';f.append(n);f.onsubmit=e=>{e.preventDefault();if(!f.reportValidity()||!leave(f))return;callback();};}
 function section(title,description){const n=el('section','','programme-card visual-scene-card');n.append(el('h3',title),el('p',description,'precedent-meta'));host.append(n);return n;}
 function entryRow(parent,heading,sub,edit,remove){const n=el('div','','visual-list-row');const t=el('div');t.append(el('strong',heading),el('p',sub,'precedent-meta'));n.append(t,button('Edit',edit),button('Remove',remove));parent.append(n);}
 function render(){
  dirty.clear();host.replaceChildren();const p=getProject(),s=getScene(),st=sceneSourceStatus(p,s);
  $('btnVisualSceneCreate').disabled=busy;$('btnVisualSceneCreate').textContent=st==='current'?'Replace scene':'Create scene';
  $('btnVisualSceneClear').disabled=!s||busy;$('btnVisualSceneExport').disabled=st!=='current'||!s?.shots?.length||busy;
  if(busy){host.append(el('p','Preparing local export…','programme-source'));return;}
  if(st!=='current'){host.append(el('p',st==='changed'?'The source shell changed. The old styling is retained in the saved project but cannot be exported against changed walls. Create a fresh scene when ready.':st==='invalid'?'Draw a valid concept shell or replace an invalid scene.':'Create a source-bound scene from the current concept walls and openings. Nothing is added automatically to the building.','programme-source'));return;}
  let v;try{v=validateVisualScene(p,s);}catch(e){tell(e.message,true);return;}
  const b=conceptPlanBounds(p),cx=round((b.minX+b.maxX)/2),cy=round((b.minY+b.maxY)/2);
  host.append(el('p','Source shell current · '+p.walls.length+' walls · '+v.objects.length+' / 40 staging objects · '+v.shots.length+' / 4 shots','programme-source'));
  // Appearance — all forms only record when submitted.
  const surfaces=section('Surface palette','Changes apply only to the detached offline visualization, not the building materials or technical drawings.');
  const f=form(),floor=select(choices(FLOOR_FINISHES),v.floor),ceil=textInput(v.ceiling,'color'),frames=textInput(v.frames,'color'),glaze=select([['source-alpha','Source alpha'],['quiet-clear','Clearer illustrative alpha']],v.glazing);
  f.append(field('Floor finish',floor),field('Ceiling tint',ceil),field('Frame tint',frames),field('Glazing (visual only)',glaze));
  save(f,'Record palette',()=>mutate(s=>({...s,floor:floor.value,ceiling:ceil.value,frames:frames.value,glazing:glaze.value}),'Palette recorded.'));surfaces.append(f);
  const walls=section('Individual wall finishes','The entire wall, both sides and all spans, receives the selected finish. Select the plan wall ID; no inferred room boundaries.');
  const wf=form(),w=select(p.walls.map(r=>[String(r.id),'Wall '+r.id+' · ('+round(r.x1)+', '+round(r.y1)+') → ('+round(r.x2)+', '+round(r.y2)+')']),String(p.walls[0].id));
  const finish=select([['source','Use source finish'],...choices(WALL_FINISHES)],'source');
  wf.oninput=e=>{if(e.target===finish)dirty.add(wf);};let priorWall=w.value;const currentWall=()=>{finish.value=v.wallFinishes.find(x=>x.wallId===Number(w.value))?.finish??'source';};w.onchange=()=>{if(dirty.has(wf)&&!confirm('Discard unrecorded wall finish?')){w.value=priorWall;return;}dirty.delete(wf);priorWall=w.value;currentWall();};currentWall();
  wf.append(field('Wall',w),field('Finish',finish));save(wf,'Record wall finish',()=>mutate(s=>({...s,wallFinishes:[...s.wallFinishes.filter(x=>x.wallId!==Number(w.value)),...(finish.value==='source'?[]:[{wallId:Number(w.value),finish:finish.value}])]}),'Wall finish recorded.'));walls.append(wf);
  if(v.wallFinishes.length)walls.append(el('p',v.wallFinishes.map(r=>'Wall '+r.wallId+': '+r.finish).join(' · '),'precedent-meta'));
  const stage=section('Furniture & landscape staging','Original illustrative objects. X/Y are plan metres and Z is height above plan; verify fit and clearance yourself. No automatic furnishing or BIM quantities.');
  const items=el('div');stage.append(items);
  const of=form(),asset=select(Object.entries(ASSETS).map(([k,a])=>[k,a.label]),'sofa'),x=numberInput(cx),y=numberInput(cy),z=numberInput(0),rotation=numberInput(0,'1'),scale=numberInput(1);
  let editIndex=-1; const ofFields=[field('Asset',asset),field('Plan X (m)',x),field('Plan Y (m)',y),field('Height Z (m)',z),field('Rotation (°)',rotation),field('Uniform scale',scale)];
  of.append(...ofFields);save(of,'Record object',()=>mutate(s=>{const o={asset:asset.value,x:num(x),y:num(y),z:num(z),rotation:num(rotation),scale:num(scale)};return {...s,objects:editIndex<0?[...s.objects,o]:s.objects.map((r,i)=>i===editIndex?o:r)};},'Staging object recorded.'));
  stage.insertBefore(makeScenePlan(p,v,(px,py)=>{if([...dirty].some(f=>f!==of)){tell('Record the other form before choosing a placement.',true);return;}x.value=px;y.value=py;dirty.add(of);of.scrollIntoView({block:'nearest'});tell('Placement prefilled; record to save.');}),items);
  of.append(button('New object',()=>{if(!navigateForm(of))return;editIndex=-1;asset.value='sofa';x.value=cx;y.value=cy;z.value=rotation.value=0;scale.value=1;dirty.clear();tell('New object; record to add.');}));stage.append(of);
  v.objects.forEach((o,i)=>entryRow(items,(i+1)+'. '+ASSETS[o.asset].label,'('+o.x+', '+o.y+', '+o.z+') m · '+o.rotation+'° · ×'+o.scale,()=>{if(!navigateForm(of))return;editIndex=i;asset.value=o.asset;x.value=o.x;y.value=o.y;z.value=o.z;rotation.value=o.rotation;scale.value=o.scale;dirty.clear();of.scrollIntoView({block:'nearest'});tell('Editing staging object '+(i+1)+'.');},()=>{if(leave()&&confirm('Remove this visual object?'))mutate(s=>({...s,objects:s.objects.filter((_,j)=>j!==i)}),'Staging object removed.');}));
  const shots=section('Still cameras & mood','Check the suggested viewpoints; fixed lens values in millimetres. Lighting is artistic, not a solar or photometric measurement.');
  const list=el('div');shots.append(list);
  const sf=form(),name=textInput('New view'),eye=[numberInput(cx),numberInput(cy),numberInput(Math.min(1.6,p.wallHeight*.7))],target=[numberInput(cx+1),numberInput(cy),numberInput(Math.min(1.2,p.wallHeight*.6))],lens=numberInput(28,'1'),mood=select(choices(MOODS),'day'),fill=select([['none','Natural sky only'],['soft','Soft camera-side fill']],'soft');
  let editing=-1;sf.append(field('View name',name),...eye.map((n,i)=>field('Camera '+['X','Y','Z'][i]+' (m)',n)),...target.map((n,i)=>field('Aim '+['X','Y','Z'][i]+' (m)',n)),field('Lens (mm)',lens),field('Mood',mood),field('Illustrative fill',fill));
  name.maxLength=60;name.required=true;save(sf,'Record camera',()=>mutate(s=>{const q={name:name.value,eye:eye.map(num),target:target.map(num),lens:num(lens),mood:mood.value,fill:fill.value};return {...s,shots:editing<0?[...s.shots,q]:s.shots.map((r,i)=>i===editing?q:r)};},'Camera recipe recorded.'));
  sf.append(button('New camera',()=>{if(!navigateForm(sf))return;editing=-1;name.value='New view';dirty.clear();tell('New camera; record to add.');}));shots.append(sf);
  v.shots.forEach((q,i)=>entryRow(list,q.name,q.mood+' · '+q.lens+' mm · eye ('+q.eye.map(round).join(', ')+')',()=>{if(!navigateForm(sf))return;editing=i;name.value=q.name;eye.forEach((n,j)=>n.value=q.eye[j]);target.forEach((n,j)=>n.value=q.target[j]);lens.value=q.lens;mood.value=q.mood;fill.value=q.fill;dirty.clear();sf.scrollIntoView({block:'nearest'});tell('Editing camera '+q.name+'.');},()=>{if(leave()&&confirm('Remove this camera recipe?'))mutate(s=>({...s,shots:s.shots.filter((_,j)=>j!==i)}),'Camera removed.');}));
 }
 $('btnVisualSceneOpen').onclick=()=>{render();tell('Create or edit a local offline visualization scene.');dlg.showModal();};
 $('btnVisualSceneCreate').onclick=()=>{if(busy||!leave())return;if(getScene()&&!confirm('Replace the saved visualization scene? Staging and camera recipes will be reset.'))return;guard(()=>{setScene(createVisualScene(getProject()));render();tell('Scene created. Confirm or edit the two suggested cameras.');});};
 $('btnVisualSceneClear').onclick=()=>{if(busy||!leave()||!confirm('Remove all visual-only scene settings? Building geometry is unchanged.'))return;setScene(null);render();tell('Visualization scene removed.');};
 $('btnVisualSceneClose').onclick=()=>{if(!busy&&leave()){dirty.clear();dlg.close();}};
 dlg.addEventListener('cancel',e=>{e.preventDefault();$('btnVisualSceneClose').click();});
 $('btnVisualSceneExport').onclick=async()=>{
  if(busy||dirty.size){tell('Record or discard unrecorded edits before exporting.',true);return;}
  const token=epoch;busy=true;render();tell('Preparing local scene GLB…');
  try{const p=getProject(),s=getScene(),name=String(p.projectName??'ArchiStudio').replace(/[^a-zA-Z0-9_-]+/g,'_').slice(0,80)||'ArchiStudio';
   const receipt=beginQAReceipt('scene'),buf=await exportVisualSceneGLB(p,s);if(token!==epoch)return;const blob=new Blob([buf],{type:'model/gltf-binary'}),filename=name+'_visual-scene.glb';downloadBlob(blob,filename);void receipt(blob,filename);tell('Scene GLB downloaded. Render with the local Blender scene runner.');
  }catch(e){if(token===epoch)tell(e.message,true);}
  finally{busy=false;if(token===epoch)render();}
 };
 return {reset(){epoch++;dirty.clear();host.replaceChildren();if(dlg.open)dlg.close();}};
}
