import { IFC_LIMITS } from './ifc-geometry.js';
import { revisionCSV } from './ifc-revision.js';
import { downloadText } from './exporters.js';
const $=id=>document.getElementById(id);
const PAGE=50,CONFIG=['ifcRevPrior','ifcRevCurrent','ifcRevPriorInfo','ifcRevCurrentInfo','ifcRevShared','ifcRevTolerance'];
export function initIFCRevisionReview(){
  const dialog=$('ifcRevisionDialog');
  let report=null,worker=null,timer=null,generation=0,busy=false,page=0;
  const status=text=>{$('ifcRevStatus').textContent=text;};
  function stop(message){
    generation++;worker?.terminate();worker=null;clearTimeout(timer);timer=null;busy=false;
    for(const id of CONFIG)$(id).disabled=false;
    $('btnIFCRevCompare').disabled=false;$('btnIFCRevCancel').disabled=true;
    if(message)status(message);
  }
  function clear(message){
    report=null;page=0;$('ifcRevResults').hidden=true;$('btnIFCRevJSON').disabled=true;$('btnIFCRevCSV').disabled=true;
    for(const id of ['ifcRevSources','ifcRevCounts','ifcRevWarnings','ifcRevRows'])$(id).replaceChildren();
    $('ifcRevDetail').open=false;$('ifcRevDetailText').textContent='Select a row in the register.';
    if(message)status(message);
  }
  const node=(tag,text,cl)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cl)el.className=cl;return el;};
  function sourceCard(label,s,provenance){
    const div=node('article',null,'ifc-rev-source');
    div.append(node('strong',label+' — '+s.source),node('p',s.schema+' · '+s.inventory+' inventoried / '+s.rendered+' rendered · '+s.missingGeometry+' represented but missing mesh · '+s.noRepresentation+' without representation · '+s.danglingReferences+' unresolved STEP references'),node('p','Source metadata: '+(s.metadataAvailable?'available (supported rows only)':s.metadataError||'unavailable')),node('p','SHA-256: '+s.sha256));
    if(provenance)div.append(node('p','Recorded by user: '+provenance));
    return div;
  }
  const side=e=>e?[e.type+' · '+(e.name||'Unnamed'),(e.storey?.name||'No resolved storey')+' · STEP #'+e.stepId,e.shape?'X/Y/Z: '+e.shape.dimensions.map(n=>n.toFixed(3)).join(' × ')+' m':'Mesh unavailable']:['—'];
  function renderRows(){
    if(!report)return;
    const filter=$('ifcRevFilter').value,q=$('ifcRevSearch').value.trim().toLowerCase();
    const rows=report.rows.filter(r=>(filter==='all'||(filter==='attention'?r.status!=='not flagged':r.status===filter))&&(!q||[r.guid,r.prior?.name,r.current?.name,r.prior?.type,r.current?.type].some(v=>v?.toLowerCase().includes(q))));
    const pages=Math.max(1,Math.ceil(rows.length/PAGE));page=Math.max(0,Math.min(page,pages-1));const frag=document.createDocumentFragment();
    for(const r of rows.slice(page*PAGE,(page+1)*PAGE)){
      const tr=node('tr');
      const first=node('td'),button=node('button',r.status);button.type='button';button.onclick=()=>{$('ifcRevDetailText').textContent=JSON.stringify(r,null,2);$('ifcRevDetail').open=true;};
      first.append(button,node('small',r.guid||'Missing GlobalId'));tr.append(first);
      for(const e of [r.prior,r.current]){const td=node('td');side(e).forEach((s,i)=>td.append(node(i?'small':'span',s)));tr.append(td);}
      const detail=node('td',r.flags.join(' · ')||'No indicators flagged');
      if(r.unassessed.length)detail.append(node('small','Not assessed: '+r.unassessed.join('; ')));tr.append(detail);frag.append(tr);
    }
    if(!rows.length){const tr=node('tr'),td=node('td','No rows match this filter.');td.colSpan=4;tr.append(td);frag.append(tr);}
    $('ifcRevRows').replaceChildren(frag);$('ifcRevPage').textContent=rows.length+' rows · page '+(page+1)+' of '+pages;
    $('btnIFCRevPrev').disabled=page===0;$('btnIFCRevNext').disabled=page+1>=pages;
  }
  function render(){
    $('ifcRevSources').replaceChildren(sourceCard('Prior',report.prior,report.settings.priorProvenance),sourceCard('Current',report.current,report.settings.currentProvenance));
    const stats=[['Matched GlobalIds',report.matched],...Object.entries(report.counts)];
    $('ifcRevCounts').replaceChildren(...stats.map(([label,value])=>{const box=node('div',null,'ifc-rev-stat');box.append(node('strong',value),node('span',label));return box;}));
    $('ifcRevWarnings').replaceChildren(...report.warnings.map(w=>node('li',w)));
    $('ifcRevResults').hidden=false;$('btnIFCRevJSON').disabled=false;$('btnIFCRevCSV').disabled=false;
    $('ifcRevFilter').value='attention';$('ifcRevSearch').value='';page=0;renderRows();
  }
  $('btnIFCRevisionReview').onclick=()=>{if(!dialog.open)dialog.showModal();};
  $('btnIFCRevisionClose').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{stop();clear('Choose two IFC STEP files (up to 16 MiB each).');for(const id of ['ifcRevPrior','ifcRevCurrent','ifcRevPriorInfo','ifcRevCurrentInfo'])$(id).value='';$('ifcRevShared').checked=false;});
  for(const id of CONFIG)$(id).addEventListener('input',()=>{if(!busy){if(id==='ifcRevPrior'||id==='ifcRevCurrent'){$('ifcRevShared').checked=false;$(id+'Info').value='';}clear('Inputs changed; compare again before exporting.');}});
  $('btnIFCRevCancel').onclick=()=>{stop('Comparison cancelled.');clear();};
  $('btnIFCRevCompare').onclick=async()=>{
    if(busy)return;
    clear();const files=[$('ifcRevPrior').files[0],$('ifcRevCurrent').files[0]],toleranceMm=Number($('ifcRevTolerance').value);
    if(files.some(f=>!f||!f.size||f.size>IFC_LIMITS.bytes)){status('Choose two non-empty IFC STEP files, each no larger than 16 MiB.');return;}
    if(!Number.isFinite(toleranceMm)||toleranceMm<1||toleranceMm>100){status('Choose a tolerance from 1 to 100 mm.');return;}
    const settings={sharedFrame:$('ifcRevShared').checked,toleranceMm,priorProvenance:$('ifcRevPriorInfo').value,currentProvenance:$('ifcRevCurrentInfo').value};
    busy=true;const token=++generation;
    for(const id of CONFIG)$(id).disabled=true;
    $('btnIFCRevCompare').disabled=true;$('btnIFCRevCancel').disabled=false;status('Reading the two local files…');
    timer=setTimeout(()=>{if(token===generation){stop('Comparison timed out (120 seconds). Export smaller model selections.');clear();}},120000);
    try{
      const inputs=await Promise.all(files.map(async f=>({name:f.name,buffer:await f.arrayBuffer()})));
      if(token!==generation)return;
      worker=new Worker(new URL('./ifc-revision-worker.js',import.meta.url),{type:'module'});
      worker.onerror=()=>{if(token===generation){stop('Local IFC revision worker failed.');clear();}};
      worker.onmessage=({data})=>{if(token!==generation)return;if(data.stage){status(data.stage);return;}if(!data.ok){stop('Comparison failed: '+data.error);clear();return;}report=data.report;stop();render();status('Comparison complete. Review coverage, observed differences and unresolved checks before issuing.');};
      worker.postMessage({inputs,settings},inputs.map(i=>i.buffer));
    }catch(err){if(token===generation){stop('Comparison failed: '+err.message);clear();}}
  };
  $('ifcRevFilter').onchange=()=>{page=0;renderRows();};$('ifcRevSearch').oninput=()=>{page=0;renderRows();};
  $('btnIFCRevPrev').onclick=()=>{page--;renderRows();};$('btnIFCRevNext').onclick=()=>{page++;renderRows();};
  $('btnIFCRevJSON').onclick=()=>{if(report)downloadText(JSON.stringify(report,null,2),'ifc-exchange-review.json','application/json');};
  $('btnIFCRevCSV').onclick=()=>{if(report)downloadText(revisionCSV(report),'ifc-revision-register.csv','text/csv;charset=utf-8');};
}
