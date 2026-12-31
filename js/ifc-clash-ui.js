import {IFC_LIMITS} from './ifc-geometry.js';
import {clashPDF} from './ifc-clash-pdf.js';
import {ClashViewport} from './ifc-review-viewport.js';
import {ISSUE_LIMITS} from './ifc-coordination-issues.js';
import {BACKUP_LIMIT,linkFinding,pairCanCapture,pairIds,matchesImported,makeClashIssue,modifyClashIssue,assertClashIssueBudget,backupClashIssues,restoreClashIssues,clashCSV,clashIssueCSV,exportClashBCF} from './ifc-clash-issues.js';
import {importBCFMetadata} from './ifc-bcf-import.js';
import {downloadText,downloadBlob} from './exporters.js';
const $=id=>document.getElementById(id),el=(tag,t,cl)=>{const n=document.createElement(tag);if(t!=null)n.textContent=t;if(cl)n.className=cl;return n;};
const PAGE=30,CONFIG=['ifcClashThreshold','ifcClashClassA','ifcClashClassB'],FIELDS={title:'ifcClashIssueTitle',author:'ifcClashIssueAuthor',assignee:'ifcClashIssueAssigned',priority:'ifcClashIssuePriority',status:'ifcClashIssueStatus',notes:'ifcClashIssueNotes'};
export function initIFCClashReview(){
  const dialog=$('ifcClashDialog');let worker=null,timer=null,token=0,busy=false,importing=false,pdfBusy=false,source=null,viewport=null,report=null,selected=null,pickedId=null,page=0,issues=[],draft=null,dirty=false,reviewer='',fileDirty=false;
  const status=t=>$('ifcClashStatus').textContent=t,message=t=>$('ifcClashIssueMessage').textContent=t;
  const unsaved=()=>dirty||!!draft;
  const confirmDiscard=()=>!unsaved()||confirm('Discard unsaved coordination issue changes or draft? Save an issue backup first.');
  window.addEventListener('beforeunload',e=>{if(unsaved()){e.preventDefault();e.returnValue='';}});
  function controls(){
    $('btnIFCClashLoad').disabled=busy||importing;$('ifcClashFile').disabled=busy||importing;$('btnIFCClashCancel').disabled=!busy;
    $('btnIFCClashRun').disabled=busy||importing||!source||!worker||!!draft||fileDirty;
    for(const id of CONFIG)$(id).disabled=busy||importing||!source||!!draft;
    $('btnIFCClashJSON').disabled=!report||busy;$('btnIFCClashCSV').disabled=!report||busy;
    $('btnIFCClashFocus').disabled=!selected||!viewport;$('btnIFCClashFit').disabled=!viewport;
    $('btnIFCClashNewIssue').disabled=!selected||!source||!!draft||busy||importing||issues.length>=ISSUE_LIMITS.count;
    $('btnIFCClashBackup').disabled=!source||(!issues.length&&!dirty)||!!draft||importing;
    $('btnIFCClashBCF').disabled=!issues.some(i=>i.view)||!!draft||importing;
    $('btnIFCClashIssueCSV').disabled=!issues.length||!!draft||importing;
    $('btnIFCClashPDF').disabled=!source||(!report&&!issues.length)||!!draft||importing||busy||pdfBusy;
    $('ifcClashRestore').disabled=!source||busy||importing||!!draft;
    $('ifcClashImport').disabled=!source||busy||importing||!!draft||issues.length>=ISSUE_LIMITS.count;
  }
  function stop(){token++;worker?.terminate();worker=null;clearTimeout(timer);timer=null;busy=false;controls();}
  function clearResults(){report=null;selected=null;pickedId=null;page=0;viewport?.select([]);$('ifcClashCoverage').replaceChildren();$('ifcClashCoverageNote').textContent='Run screening to see the coverage and findings.';$('ifcClashSelection').textContent='No selected pair.';renderRows();renderIssues();}
  function clean(){stop();viewport?.dispose();viewport=null;source=null;issues=[];draft=null;dirty=false;importing=false;pdfBusy=false;reviewer='';fileDirty=false;$('ifcClashEditor').hidden=true;$('ifcClashWorkspace').hidden=true;$('ifcClashIsolate').checked=false;for(const id of ['ifcClashClassA','ifcClashClassB'])$(id).replaceChildren(new Option('All classes','all'));clearResults();message('');}
  function renderRows(){
    const rows=report?.findings.filter(f=>$('ifcClashFilter').value==='all'||f.kind===$('ifcClashFilter').value)||[],pages=Math.max(1,Math.ceil(rows.length/PAGE));page=Math.max(0,Math.min(page,pages-1));
    const nodes=rows.slice(page*PAGE,(page+1)*PAGE).map(f=>{
      const tr=el('tr',null,selected&&selected.a.stepId===f.a.stepId&&selected.b.stepId===f.b.stepId?'ifc-rev-selected':''),td=el('td'),b=el('button',f.kind);b.onclick=()=>choose(linkFinding(f,source,viewport.elements,report.settings.clearanceMm),true);td.append(b);tr.append(td);
      for(const side of [f.a,f.b]){const td=el('td',side.type+' — '+(side.name||'Unnamed'));td.append(el('small','STEP #'+side.stepId+' · '+(side.guid||'No GlobalId')));tr.append(td);}
      tr.append(el('td',f.distanceMm===null?'Not established':f.distanceMm.toFixed(3)+' mm'));return tr;
    });
    if(!nodes.length){const tr=el('tr'),td=el('td',report?'No findings in this filter. Check coverage.':'Run screening first.');td.colSpan=4;tr.append(td);nodes.push(tr);}
    $('ifcClashRows').replaceChildren(...nodes);$('ifcClashPage').textContent=rows.length+' rows · '+(page+1)+' / '+pages;$('btnIFCClashPrev').disabled=page===0;$('btnIFCClashNext').disabled=page+1>=pages;
  }
  function choose(pair,focus=false){
    if(draft){message('Finish or discard the active issue draft before changing selection.');return;}
    selected=pair;pickedId=null;viewport?.select(pairIds(pair),$('ifcClashIsolate').checked,focus);
    $('ifcClashSelection').textContent=pair?pair.kind+' · '+pair.a.name+' (#'+pair.a.stepId+') / '+pair.b.name+' (#'+pair.b.stepId+') · '+(pair.distanceMm===null?'distance not established':pair.distanceMm.toFixed(3)+' mm'):'No pair selected.';
    renderRows();renderIssues();
  }
  function onPick(id){
    if(draft||busy||importing)return;
    const found=report?.findings.find(f=>f.a.stepId===id||f.b.stepId===id);
    if(found){$('ifcClashFilter').value='all';page=Math.floor(report.findings.indexOf(found)/PAGE);choose(linkFinding(found,source,viewport.elements,report.settings.clearanceMm),false);}
    else{selected=null;pickedId=id;viewport.select([id],false);$('ifcClashSelection').textContent='STEP #'+id+' — no listed finding in the current screening.';renderRows();renderIssues();}
  }
  function showReport(r){
    report=r;const c=r.coverage,counts=['surface contact / intersection','surface clearance candidate','possible containment (bounds only)'].map(k=>[k,r.findings.filter(f=>f.kind===k).length]);
    $('ifcClashCoverage').replaceChildren(...[['Screened elements',c.elements],['Candidate pairs assessed',r.stats.completedPairs],...counts].map(([k,v])=>{const b=el('div',null,'ifc-rev-stat');b.append(el('strong',v),el('span',k));return b;}));
    $('ifcClashCoverageNote').textContent=(c.complete?'Scoped search completed. Not a clash-free guarantee.':'INCOMPLETE COVERAGE — do not interpret absent findings as clear.')+' '+(c.stopReason||'')+' · '+c.triangles+' triangles; '+c.degenerateTriangles+' degenerate; '+c.omittedElements+' elements without usable triangles; '+source.missingRepresented+' represented without meshes; '+source.withoutRepresentation+' without representation. '+r.stats.triangleChecks+' narrow-phase triangle checks.';
    $('ifcClashFilter').value='all';page=0;renderRows();controls();
  }
  function renderIssues(){
    $('ifcClashIssueCount').textContent=issues.length+' issues · '+issues.filter(i=>i.view).length+' BCF-ready'+(dirty?' · unsaved backup changes':'');
    const cards=issues.map(i=>{
      const card=el('article',null,'ifc-issue-card'),intro=el('div'),actions=el('div',null,'ifc-rev-actions');
      intro.append(el('strong',i.title),el('p',i.status+' · '+i.priority+(i.assignee?' · '+i.assignee:'')+' · '+(i.view?'Captured':i.pair?'Linked text evidence':'Detached imported topic')));
      if(i.imported)intro.append(el('p','Incoming BCF status: '+(i.originalStatus||'not specified')+' · Requested components: '+(i.requestedIds.join(', ')||'no supported selection')));
      if(i.pair)intro.append(el('p',i.pair.kind+' · STEP #'+i.pair.a.stepId+' / #'+i.pair.b.stepId+' · '+(i.pair.distanceMm===null?'not established':i.pair.distanceMm+' mm')+' · threshold '+i.pair.clearanceMm+' mm'));
      if(i.notes)intro.append(el('p',i.notes));
      const btn=(label,fn,off=false)=>{const b=el('button',label);b.disabled=off||!!draft||importing||busy;b.onclick=fn;return b;};
      if(i.pair)actions.append(btn('Locate',()=>choose(i.pair,true)));else actions.append(btn('Link selected pair',()=>{if(matchesImported(i,selected)&&confirm('Confirm these two selected IFC component IDs belong to the intended incoming model. Preserve the original BCF separately?'))openEditor('link',i,selected);},!matchesImported(i,selected)));
      actions.append(btn('Edit',()=>openEditor('edit',i,i.pair)),btn('Delete',()=>{if(confirm('Delete this coordination issue from the local register?')){issues=issues.filter(x=>x!==i);dirty=true;renderIssues();}}));
      card.append(intro,actions);return card;
    });
    $('ifcClashIssueList').replaceChildren(...cards);controls();
  }
  function openEditor(mode,issue,pair){
    if(draft)return;draft={mode,issue,pair};$('ifcClashEditor').hidden=false;$('ifcClashIssuePanel').open=true;
    $('ifcClashEditorTitle').textContent=mode==='edit'?'Edit issue':mode==='link'?'Confirm source linkage':'New issue';
    $('ifcClashEditorEvidence').textContent=pair?pair.kind+' · STEP #'+pair.a.stepId+' / #'+pair.b.stepId:'Detached imported issue; editing metadata only.';
    const f=issue||{title:'Review '+pair.a.name+' / '+pair.b.name,author:reviewer,assignee:'',notes:'',priority:'Normal',status:'Open'};
    for(const [k,id] of Object.entries(FIELDS))$(id).value=f[k]??'';
    $('ifcClashCapture').disabled=mode==='edit'||!pairCanCapture(pair)||!viewport?.pane||viewport.pane.contextLost;$('ifcClashCapture').checked=mode==='edit'?!!issue.view:!$('ifcClashCapture').disabled;
    renderIssues();$('ifcClashEditor').scrollIntoView({block:'nearest'});
  }
  function closeEditor(){draft=null;$('ifcClashEditor').hidden=true;renderIssues();}
  $('btnIFCClashNewIssue').onclick=()=>{if(selected)openEditor('new',null,selected);};
  $('btnIFCClashIssueCancel').onclick=()=>{if(confirm('Discard this draft?'))closeEditor();};
  $('btnIFCClashIssueSave').onclick=()=>{
    if(!draft)return;try{
      const fields=Object.fromEntries(Object.entries(FIELDS).map(([k,id])=>[k,$(id).value]));
      const {mode,issue,pair}=draft;
      if(mode!=='edit'&&$('ifcClashCapture').checked&&!pairCanCapture(pair))throw Error('Selected pair has unresolved identity.');
      let capture=null;
      if(mode!=='edit'&&$('ifcClashCapture').checked){viewport.select(pairIds(pair),false);capture=viewport.capture(pairIds(pair));viewport.select(pairIds(pair),$('ifcClashIsolate').checked);}
      const updated=mode==='edit'?modifyClashIssue(issue,fields):makeClashIssue(fields,pair,capture,mode==='link'?issue:null);
      const next=issue?issues.map(i=>i===issue?updated:i):[...issues,updated];assertClashIssueBudget(next);issues=next;dirty=true;reviewer=fields.author;closeEditor();message('Issue saved in this workspace. Save a backup for later sessions.');
    }catch(err){message('Issue not saved: '+err.message);}
  };
  $('btnIFCClashBackup').onclick=()=>{try{downloadText(backupClashIssues(source,issues),'archistudio-clash-issues.json','application/json');dirty=false;renderIssues();message('Backup generated. Keep it with the unchanged source IFC.');}catch(e){message(e.message);}};
  $('btnIFCClashPDF').onclick=async()=>{if(pdfBusy||!source||draft)return;const gen=token,original=source;pdfBusy=true;controls();message('Building local PDF report…');try{const blob=await clashPDF(original,report,[...issues]);if(gen!==token||source!==original)return;downloadBlob(blob,'archistudio-coordination-report.pdf');message('Coordination PDF exported.');}catch(e){if(gen===token)message('PDF export failed: '+e.message);}finally{if(gen===token){pdfBusy=false;controls();}}};
  $('btnIFCClashIssueCSV').onclick=()=>{try{downloadText(clashIssueCSV(source,issues),'archistudio-clash-issues.csv','text/csv;charset=utf-8');message('Issue CSV exported.');}catch(e){message(e.message);}};
  $('btnIFCClashBCF').onclick=()=>{try{const b=exportClashBCF(source,issues);downloadBlob(new Blob([b.bytes],{type:'application/zip'}),'archistudio-clashes.bcf');message('BCF exported: '+b.included+' captured topics; '+b.omitted+' detached/text-only omitted.');}catch(e){message(e.message);}};
  async function loadIssueFile(e,isBCF){
    const file=e.target.files[0];e.target.value='';if(!file||!source||busy||draft||importing)return;
    if(file.size>(isBCF?ISSUE_LIMITS.archiveBytes:BACKUP_LIMIT)){message('Issue file exceeds local byte budget.');return;}
    if(!isBCF&&issues.length&&!confirm('Replace the current issue register with the local backup? Save any current work first.'))return;
    const gen=token,currentSource=source;importing=true;renderIssues();
    try{
      const incoming=isBCF?await importBCFMetadata(new Uint8Array(await file.arrayBuffer())):restoreClashIssues(await file.text(),currentSource,viewport.elements);
      if(gen!==token||source!==currentSource)return;
      const next=isBCF?[...issues,...incoming]:incoming;assertClashIssueBudget(next);
      issues=next;dirty=isBCF;message(isBCF?incoming.length+' incoming topics imported as detached metadata. Original viewpoints/comments are not restored.':'Backup restored against identical source IFC. Archived observations and captures have not been independently authenticated.');
    }catch(err){if(gen===token)message('Issue import rejected: '+err.message);}
    finally{if(gen===token){importing=false;renderIssues();}}
  }
  $('ifcClashRestore').onchange=e=>loadIssueFile(e,false);$('ifcClashImport').onchange=e=>loadIssueFile(e,true);
  $('ifcClashFilter').onchange=()=>{page=0;renderRows();};$('btnIFCClashPrev').onclick=()=>{page--;renderRows();};$('btnIFCClashNext').onclick=()=>{page++;renderRows();};
  $('btnIFCClashFit').onclick=()=>viewport?.fit();$('btnIFCClashFocus').onclick=()=>{if(selected)viewport?.select(pairIds(selected),$('ifcClashIsolate').checked,true);};
  $('ifcClashIsolate').onchange=()=>viewport?.select(selected?pairIds(selected):pickedId?[pickedId]:[],$('ifcClashIsolate').checked);
  $('btnIFCClashJSON').onclick=()=>{if(report)downloadText(JSON.stringify(report,null,2),'archistudio-clash-findings.json','application/json');};
  $('btnIFCClashCSV').onclick=()=>{if(report)downloadText(clashCSV(report),'archistudio-clash-findings.csv','text/csv;charset=utf-8');};
  $('btnIFCClashReview').onclick=()=>dialog.showModal();
  $('btnIFCClashClose').onclick=()=>{if(!importing&&confirmDiscard())dialog.close();};dialog.addEventListener('cancel',e=>{if(importing||!confirmDiscard())e.preventDefault();});
  dialog.addEventListener('close',()=>{clean();$('ifcClashFile').value='';status('Choose one IFC STEP file (up to 16 MiB).');});
  $('btnIFCClashCancel').onclick=()=>{stop();status('Work cancelled. Reload the IFC to screen again; existing issue evidence remains until closing or loading another source.');};
  function timeout(gen){clearTimeout(timer);timer=setTimeout(()=>{if(gen===token){stop();status('Local work timed out. Reload a smaller source model.');}},60000);}
  $('ifcClashFile').onchange=()=>{if(source&&!busy){fileDirty=true;status('Selected file has not been loaded. Existing findings and issues still refer to '+source.filename+'. Load the selected IFC before screening again.');controls();}};
  $('btnIFCClashLoad').onclick=async()=>{
    const file=$('ifcClashFile').files[0];if(!file||!file.size||file.size>IFC_LIMITS.bytes){status('Choose a non-empty local IFC no larger than 16 MiB.');return;}
    if(!confirmDiscard())return;clean();busy=true;const gen=++token;controls();status('Reading local source IFC…');timeout(gen);
    try{
      const buffer=await file.arrayBuffer();if(gen!==token)return;
      worker=new Worker(new URL('./ifc-clash-worker.js',import.meta.url),{type:'module'});
      worker.onerror=()=>{if(gen===token){stop();status('Local geometry worker failed. Reload the IFC.');}};
      worker.onmessage=({data})=>{
        if(gen!==token)return;if(data.stage){status(data.stage);return;}
        clearTimeout(timer);busy=false;
        if(data.error){if(data.action==='load')stop();status('Screening unavailable: '+data.error);controls();return;}
        if(data.loaded){
          source=data.source;$('ifcClashWorkspace').hidden=false;
          try{viewport=new ClashViewport($('ifcClashView'),data.view,onPick);}
          catch(err){stop();status('Source viewport failed: '+err.message);clean();return;}
          $('ifcClashSource').textContent=source.filename+' · '+source.schema+' · '+source.inventory+' inventoried / '+source.rendered+' rendered · SHA-256 '+source.sha256;
          for(const id of ['ifcClashClassA','ifcClashClassB'])$(id).replaceChildren(new Option('All classes','all'),...data.classes.map(c=>new Option(c,c)));
          status('Source ready. Choose classes and a clearance threshold, then screen.');clearResults();
        }
        if(data.screened){showReport(data.report);status('Screening finished. Review findings, coverage and intentional connections.');}
        renderIssues();
      };
      worker.postMessage({action:'load',buffer,name:file.name},[buffer]);
    }catch(err){if(gen===token){stop();status('Source could not be loaded: '+err.message);}}
  };
  for(const id of CONFIG)$(id).addEventListener('input',()=>{if(!busy&&source&&!draft){clearResults();status('Screening settings changed. Run again; saved issue evidence remains unchanged.');}});
  $('btnIFCClashRun').onclick=()=>{
    if(!worker||busy||draft||importing||fileDirty)return;const clearanceMm=Number($('ifcClashThreshold').value);if(!Number.isFinite(clearanceMm)||clearanceMm<1||clearanceMm>500){status('Enter 1–500 mm.');return;}
    clearResults();busy=true;renderIssues();timeout(token);status('Screening actual triangulated surfaces locally…');
    worker.postMessage({action:'screen',settings:{clearanceMm,classA:$('ifcClashClassA').value,classB:$('ifcClashClassB').value}});
  };
  controls();
}
