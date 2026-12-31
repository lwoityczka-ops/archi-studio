// DOM-only local UI. Explicit saves; no model mutations or external requests.
import {SECTORS} from './precedent-catalog.js';
import {briefRows} from './precedent-intelligence.js';
import * as RP from './room-programme.js';
const el=(tag,txt='',cls='')=>{const node=document.createElement(tag);if(txt)node.textContent=txt;if(cls)node.className=cls;return node;};
const button=(txt,fn)=>{const b=el('button',txt);b.type='button';b.addEventListener('click',fn);return b;};
const option=(v,t)=>{const o=el('option',t);o.value=v;return o;};
const field=(label,input)=>{const l=el('label','','precedent-field');l.append(el('span',label),input);return l;};
const input=(value,type='text',max=500)=>{const e=el('input');e.type=type;e.value=value??'';if(type==='number')e.step='any';else e.maxLength=max;return e;};
const select=(opts,v)=>{const e=el('select');e.append(...opts.map(([a,b])=>option(a,b)));e.value=v;return e;};
const number=e=>e.value.trim()===''?null:Number(e.value);
const fmt=x=>x===null||x===undefined?'Unknown':x.toLocaleString(undefined,{maximumFractionDigits:6});
export function initRoomProgramme({getProgramme,setProgramme,getBrief,downloadText,onSketchSchedule}){
 const $=id=>document.getElementById(id),dlg=$('programmeDlg');
 let sector='healthcare',tab='rooms',url=null;
 const s=()=>RP.programmeWorkspace(getProgramme(),sector);
 const tell=(message,error=false)=>{$('programmeStatus').textContent=message;$('programmeStatus').classList.toggle('programme-error',error);};
 const guard=fn=>{try{fn();}catch(e){tell(e.message,true);}};
 const apply=(next,message)=>{setProgramme(next);render();tell(message);};
 const clean=e=>e.value.trim();
 // Do not silently throw away edited room forms when navigating or recording a different form.
 let dirty=new Set();
 function leave(allowed=null){
  if([...dirty].some(form=>form!==allowed)&&!confirm('Discard unrecorded edits in other room forms?'))return false;
  return true;
 }
 function track(form){form.addEventListener('input',()=>dirty.add(form));}
 function mutation(fn,message,form=null){if(!leave(form))return;guard(()=>apply(fn(),message));}
 function render(){
  dirty=new Set();$('programmeCustomForm').reset();$('programmeRelationForm').reset();const w=s(),brief=getBrief(),rows=briefRows(brief,sector),sum=RP.programmeSummary(getProgramme(),sector);
  $('programmeSector').value=sector;
  const drift=w.rooms.filter(r=>{const st=RP.sourceState(r,brief,sector);return r.source&&(st.status!=='unchanged'||st.current?.decision.status!=='confirmed');}).length;
  const metrics=[['Space types',sum.types],['Known instances',sum.roomCount],['Indoor area known',fmt(sum.indoorArea)+' m²'],['External area known',fmt(sum.externalArea)+' m²'],['Incomplete types',sum.missing],['Source reviews',drift],['Extra-area scenario',sum.scenarioArea===null?'Not calculated':fmt(sum.scenarioArea)+' m²']];
  $('programmeMetrics').replaceChildren(...metrics.map(([label,value])=>{const box=el('div');box.append(el('strong',String(value)),el('span',label));return box;}));
  const templates=RP.ROOM_TEMPLATES[sector];
  $('programmeTemplate').replaceChildren(...templates.map(t=>{const row=rows.find(r=>r.id===t.sourceId);const o=option(t.id,t.name+' — '+t.zone+' · '+(row?.decision.status??'missing'));o.disabled=!row||row.decision.status==='not-needed';return o;}));
  $('programmeCustomSource').replaceChildren(option('','Manual — no linked source'),...rows.map(r=>{const o=option(r.id,r.title+' · '+r.decision.status);o.disabled=r.decision.status==='not-needed';return o;}));
  const list=$('programmeRoomList');list.replaceChildren();
  if(!w.rooms.length)list.append(el('p','No room types recorded. Choose a relevant prompt or add your own.','precedent-meta'));
  for(const r of w.rooms){
   const card=el('article','','programme-card'),head=el('div','','programme-card-head');
   const heading=el('h3',r.name),source=RP.sourceState(r,brief,sector);
   head.append(heading,button('Remove',()=>{if(confirm('Remove this space type and all its recorded relationships?'))mutation(()=>RP.removeRoom(getProgramme(),sector,r.id),'Space removed.');}));card.append(head);
   if(r.source){
    const detail=d=>d.status+(d.quantity===null?'':' · '+d.quantity+' '+r.source.unit+' ('+d.basis+')')+(d.note?' · '+d.note:'');
    card.append(el('p','Linked requirement: '+r.source.title+' · '+source.status,'programme-source'),el('p','Recorded: '+detail(r.source.decision),'precedent-meta'));
    if(source.current&&source.status!=='unchanged')card.append(el('p','Current: '+detail(source.current.decision),'precedent-meta'));
    if(source.status==='changed')card.append(button('Review and refresh source snapshot',()=>mutation(()=>RP.refreshRoomSource(getProgramme(),sector,r.id,brief),'Source refreshed; room inputs unchanged.')));
    if(source.status==='missing'||source.status==='excluded')card.append(el('p','Review scope: source is unavailable or excluded. Remove the room if no longer applicable.','programme-error'));
    if(source.current?.decision.status!=='confirmed')card.append(el('p','Source still needs a recorded client decision.','programme-error'));
   }else card.append(el('p','Manual room type — independent of the briefing register.','precedent-meta'));
   const form=el('form','','programme-grid');
   const name=input(r.name,'text',100),zone=input(r.zone,'text',80),scope=select([['indoor','Indoor'],['external','External']],r.scope);
   const count=input(r.count,'number'),cb=input(r.countBasis),mode=select([['unknown','Unknown'],['area','User area per unit'],['dimensions','Width × length']],r.mode);
   count.min=1;count.max=1000;count.step=1;
   const area=input(r.area,'number'),width=input(r.width,'number'),length=input(r.length,'number'),ab=input(r.areaBasis);
   const fArea=field('Area per unit (m²)',area),fW=field('Width (m)',width),fL=field('Length (m)',length),fAB=field('Area basis',ab);
   const sync=()=>{fArea.hidden=mode.value!=='area';fW.hidden=fL.hidden=mode.value!=='dimensions';fAB.hidden=mode.value==='unknown';};
   mode.addEventListener('change',sync);sync();
   const save=el('button','Record room inputs','precedent-primary');save.type='submit';
   form.append(field('Name',name),field('Zone',zone),field('Scope',scope),field('Count (blank = unknown)',count),field('Count basis',cb),field('Area method',mode),fArea,fW,fL,fAB,save);
   form.addEventListener('submit',e=>{e.preventDefault();mutation(()=>RP.updateRoom(getProgramme(),sector,r.id,{name:clean(name),zone:clean(zone),scope:scope.value,count:number(count),countBasis:clean(cb),mode:mode.value,area:number(area),width:number(width),length:number(length),areaBasis:clean(ab)}),'Room inputs recorded.',form);});
   track(form);card.append(form);list.append(card);
  }
  $('programmeAllowancePercent').value=w.allowance?.percent??'';$('programmeAllowanceBasis').value=w.allowance?.basis??'';
  const a=$('programmeRelationA'),b=$('programmeRelationB');
  for(const e of [a,b])e.replaceChildren(...w.rooms.map(r=>option(r.id,r.name+' · '+r.zone+' ('+r.id+')')));
  if(w.rooms.length>1)b.selectedIndex=1;
  $('btnProgrammeRelation').disabled=w.rooms.length<2;
  const names=new Map(w.rooms.map(r=>[r.id,r.name])),suggest=$('programmeSuggestions');suggest.replaceChildren(el('h3','Optional relationship prompts'));
  const suggested=RP.suggestedPairs(getProgramme(),sector);
  if(!suggested.length)suggest.append(el('p','No additional matching prompts. Add custom relationships as needed.','precedent-meta'));
  for(const r of suggested){const line=el('div','','programme-relation-row');line.append(el('div',names.get(r.a)+' / '+names.get(r.b)+' · '+r.kind+' · '+r.reason),button('Record preference',()=>mutation(()=>RP.addRelation(getProgramme(),sector,r),'Relationship recorded.')));suggest.append(line);}
  const cmp=RP.compareAdjacency(getProgramme(),sector);
  $('programmeScore').textContent='Recorded order: '+cmp.baseline.penalty+' penalty points · Local alternative: '+cmp.improved.penalty+' · '+cmp.attempts+' comparisons. Lower is better for recorded preferences only.';
  if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(new Blob([RP.buildProgrammeSVG(getProgramme(),sector)],{type:'image/svg+xml'}));$('programmeDiagram').src=url;
  const rels=$('programmeRelationList');rels.replaceChildren(el('h3','Recorded relationships'));
  if(!w.relations.length)rels.append(el('p','No relationships recorded.','precedent-meta'));
  for(const r of cmp.improved.relations){const line=el('div','','programme-relation-row');line.append(el('div',names.get(r.a)+' / '+names.get(r.b)+' · '+r.kind+' · priority '+r.weight+' · '+r.steps+' grid steps · penalty '+r.penalty+' · '+r.reason),button('Remove',()=>mutation(()=>RP.removeRelation(getProgramme(),sector,r.a,r.b),'Relationship removed.')));rels.append(line);}
  $('programmeRooms').hidden=tab!=='rooms';$('programmeAdjacency').hidden=tab!=='adjacency';
  $('btnProgrammeRooms').setAttribute('aria-pressed',String(tab==='rooms'));$('btnProgrammeAdjacency').setAttribute('aria-pressed',String(tab==='adjacency'));
 }
 $('programmeSector').append(...SECTORS.map(x=>option(x.id,x.label??x.title??x.id)));
 $('btnProgrammeOpen').onclick=()=>{const p=RP.normalizeProgramme(getProgramme());sector=Object.keys(p.workspaces).length?p.sector:getBrief()?.sector??'healthcare';if(!SECTORS.some(s=>s.id===sector))sector='healthcare';tab='rooms';render();tell('');dlg.showModal();};
 $('programmeSector').onchange=()=>{if(!leave()){$('programmeSector').value=sector;return;}sector=$('programmeSector').value;setProgramme({...RP.normalizeProgramme(getProgramme()),sector});render();tell('');};
 const close=()=>{if(leave())dlg.close();};
 $('btnProgrammeClose').onclick=close;dlg.addEventListener('cancel',e=>{e.preventDefault();close();});
 dlg.addEventListener('close',()=>{if(url)URL.revokeObjectURL(url);url=null;$('programmeDiagram').removeAttribute('src');});
 for(const [id,v] of [['btnProgrammeRooms','rooms'],['btnProgrammeAdjacency','adjacency']])$(id).onclick=()=>{if(!leave())return;tab=v;render();tell('');};
 $('btnProgrammeAddTemplate').onclick=()=>{const t=RP.ROOM_TEMPLATES[sector].find(t=>t.id===$('programmeTemplate').value);if(t)mutation(()=>RP.addRoom(getProgramme(),sector,{...t,templateId:t.id},getBrief()),'Room type added. Record quantities independently.');};
 $('programmeCustomForm').onsubmit=e=>{e.preventDefault();mutation(()=>RP.addRoom(getProgramme(),sector,{name:clean($('programmeCustomName')),zone:clean($('programmeCustomZone')),scope:$('programmeCustomScope').value,sourceId:$('programmeCustomSource').value},getBrief()),'Custom space added.',e.currentTarget);};
 $('programmeAllowanceForm').onsubmit=e=>{e.preventDefault();mutation(()=>RP.setAllowance(getProgramme(),sector,number($('programmeAllowancePercent')),clean($('programmeAllowanceBasis'))),'Scenario updated.',e.currentTarget);};
 $('programmeRelationForm').onsubmit=e=>{e.preventDefault();mutation(()=>RP.addRelation(getProgramme(),sector,{a:$('programmeRelationA').value,b:$('programmeRelationB').value,kind:$('programmeRelationKind').value,weight:Number($('programmeRelationWeight').value),reason:clean($('programmeRelationReason'))}),'Relationship recorded.',e.currentTarget);};
 for(const id of ['programmeCustomForm','programmeAllowanceForm','programmeRelationForm'])track($(id));
 const exportFile=(id,ext,mime,builder)=>{$(id).onclick=()=>guard(()=>{if(dirty.size)throw Error('Record or discard unrecorded edits before exporting.');downloadText(builder(getProgramme(),sector,getBrief()),'ArchiStudio-'+sector+'-programme.'+ext,mime);tell('Export prepared.');});};
 exportFile('btnProgrammeCSV','csv','text/csv;charset=utf-8',RP.buildProgrammeCSV);
 exportFile('btnProgrammeJSON','json','application/json',(p,s,b)=>JSON.stringify(RP.buildProgrammeJSON(p,s,b),null,2));
 exportFile('btnProgrammeText','txt','text/plain;charset=utf-8',RP.buildProgrammeText);
 exportFile('btnProgrammeSVG','svg','image/svg+xml',RP.buildProgrammeSVG);
 $('btnProgrammeSketch').onclick=()=>guard(()=>{if(dirty.size)throw Error('Record or discard unrecorded edits before handoff.');const text=RP.buildSketchSchedule(getProgramme(),sector,getBrief());if(onSketchSchedule(text))dlg.close();});
}
