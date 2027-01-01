import {blankDocuments,DOCUMENT_KINDS,documentSources,registerDocument,addDocumentRevision,linkDocument,reviewDocumentLink,retireDocumentLink,buildDocumentReport,documentRegisterCSV} from './document-coordination.js';
import {ISSUE_DISCIPLINES} from './architectural-issues.js';
import {buildDocumentPDF} from './document-coordination-pdf.js';
const node=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
export function initDocumentCoordination({getProject,downloadText,downloadBlob,beginQAReceipt}){
 const $=id=>document.getElementById(id),dlg=$('documentCoordDlg'),status=t=>$('documentCoordMessage').textContent=t;
 const buttons=['documentAdd','documentRevAdd','documentLinkAdd','documentReviewApply','documentCSV','documentJSON','documentPDF','documentReset'];
 let generation=0,busy=false,report=null,targets=[];
 const get=()=>getProject().documentCoordination;
 const value=id=>$(id).value.trim(),file=id=>{const f=$(id).files[0];$(id).value='';if(!f)throw Error('Select the actual local file.');return f;};
 function options(id,arr,placeholder='Select...'){const el=$(id),old=el.value;el.replaceChildren();if(!arr.length){const o=node('option',placeholder);o.value='';el.append(o);}else for(const [v,t] of arr){const o=node('option',t);o.value=v;el.append(o);}if(arr.some(([v])=>String(v)===old))el.value=old;}
 options('documentKind',DOCUMENT_KINDS.map(x=>[x,x]));options('documentDiscipline',ISSUE_DISCIPLINES.map(x=>[x,x]));
 function disableAll(){for(const id of buttons)$(id).disabled=true;}
 function filterTargets(){const q=value('documentTargetQuery').toLowerCase();options('documentLinkTarget',targets.filter(t=>!q||(/^issue:[0-9]+$/.test(q)?t.key===q:(t.title+' '+t.key+' '+t.kind+' '+t.state).toLowerCase().includes(q))).map(t=>[t.key,t.kind+' · '+t.title+' ['+t.state+']']),'No matching target');$('documentLinkAdd').disabled=busy||!report||!$('documentLinkDocument').value||!$('documentLinkTarget').value||!!(report.registerLineage&&report.registerLineage!==report.lineage);}
 function linkAction(){const l=report?.links.find(l=>String(l.id)===$('documentReviewLink').value),retire=$('documentReviewAction').value==='retire';$('documentReviewFileRow').hidden=retire;$('documentReviewLocatorRow').hidden=retire;$('documentReviewHint').textContent=l?'LINK-'+l.id+' · '+l.effectiveStatus+' · '+l.recorded.target.title+' · '+l.recorded.locator:'Select a recorded link.';$('documentReviewApply').disabled=busy||!l||l.documentState!=='current'||(retire&&l.effectiveStatus==='retired');}
 function draw(r){
  report=r;const foreign=!!(r.registerLineage&&r.registerLineage!==r.lineage);
  $('documentCoordScope').textContent='Active sector: '+r.sector+(foreign?' · foreign register read-only':'')+' · Files remain external; latest registered is not approval.';
  $('documentCoordMetrics').replaceChildren();for(const [k,v] of Object.entries({documents:r.documents.length,...r.counts,'documents without current link':r.unlinked.length,'issues without current link':r.unlinkedIssues.length})){const n=node('div');n.className='precedent-metric';n.append(node('strong',String(v)),node('span',k));$('documentCoordMetrics').append(n);}
  const ds=r.documents.filter(d=>d.state==='current').map(d=>[d.id,d.code+' · '+d.title+' ['+d.currentRevision.code+']']);
  options('documentRevDocument',ds,'No active document');options('documentLinkDocument',ds,'No active document');
  options('documentReviewLink',r.links.filter(l=>l.documentState==='current').map(l=>[l.id,'LINK-'+l.id+' · '+l.documentCode+' · '+l.recorded.target.title+' ['+l.effectiveStatus+']']),'No active link');
  targets=documentSources(getProject()).targets;filterTargets();
  $('documentCards').replaceChildren();for(const d of r.documents){
   const card=node('article');card.className='qa-card';const v=d.currentRevision;
   card.append(node('h3',d.code+' · '+d.title),node('p',d.kind+' · '+d.discipline+' · '+d.state+' · '+d.sector),node('p','Owner: '+d.owner+' · Latest registered: '+v.code+' · '+v.file.name+' ('+v.file.bytes+' bytes)'),node('p','SHA-256 '+v.file.sha256));
   const details=node('details');details.append(node('summary','Revision history ('+d.revisions.length+')'));const list=node('ul');for(const r of d.revisions)list.append(node('li',r.code+' · '+r.at+' · '+r.actor+' · '+r.note+' · '+r.file.name+' · '+r.file.sha256));details.append(list);card.append(details);$('documentCards').append(card);
  }
  $('documentLinks').replaceChildren();for(const l of r.links){
   const h=l.recorded,card=node('article');card.className='qa-card';card.append(node('h3','LINK-'+l.id+' · '+l.documentCode),node('p',l.effectiveStatus+' · '+l.revision.code+' / latest '+l.latestRevision+' · '+l.revisionState+' · target '+l.targetState),node('p',h.target.title+' · '+h.locator),node('p',h.actor+' · '+h.note+' · '+h.at),node('p','Target SHA-256 '+h.target.sha256));
   const details=node('details');details.append(node('summary','Review history ('+l.history.length+')'));const list=node('ul');for(const e of l.history)list.append(node('li',e.action+' · '+e.at+' · '+e.actor+' · revision '+r.documents.find(d=>d.id===l.documentId)?.revisions[e.revision-1]?.code+' · '+e.locator+' · '+e.note+' · '+e.fileSHA256+' · target '+e.target.sha256));details.append(list);card.append(details);$('documentLinks').append(card);
  }
  $('documentUnlinkedIssues').replaceChildren();for(const i of r.unlinkedIssues)$('documentUnlinkedIssues').append(node('li',i.title+' · '+i.state));
  for(const id of ['documentCSV','documentJSON','documentPDF'])$(id).disabled=busy;
  $('documentAdd').disabled=busy||foreign;$('documentRevAdd').disabled=busy||foreign||!ds.length;$('documentReset').disabled=busy||!foreign;linkAction();
 }
 async function render(token){const r=await buildDocumentReport(getProject());if(token===generation)draw(r);}
 async function work(fn,message){
  if(busy)return;const token=++generation,p=getProject(),before=get();busy=true;disableAll();status('Processing locally...');
  try{const result=await fn(p,before,token);if(token!==generation||getProject()!==p||get()!==before)return;if(result)p.documentCoordination=result;busy=false;await render(token);if(token===generation)status(message);}
  catch(e){if(token===generation)status(e.message);}
  finally{if(token===generation){busy=false;if(report)draw(report);}}
 }
 function form(id,handler){$(id).onsubmit=e=>{e.preventDefault();if(busy)return;try{handler();}catch(err){status(err.message);}};}
 const close=()=>{generation++;busy=false;report=null;targets=[];for(const id of ['documentFile','documentRevFile','documentLinkFile','documentReviewFile'])$(id).value='';dlg.close();};
 const open=(issueId=null)=>{if(dlg.open)return;$('documentTargetQuery').value=issueId===null?'':'issue:'+issueId;dlg.showModal();void work(async()=>null,'Register a document and its actual local revision file, then explicitly link its reference.');};
 $('btnDocumentCoordOpen').onclick=()=>open();
 $('btnDocumentCoordClose').onclick=close;dlg.addEventListener('cancel',e=>{e.preventDefault();close();});
 form('documentAddForm',()=>{const f=file('documentFile'),fields={code:value('documentCode'),title:value('documentTitle'),kind:value('documentKind'),discipline:value('documentDiscipline'),owner:value('documentOwner'),revision:value('documentRevision'),actor:value('documentActor'),note:value('documentNote'),filename:f.name};void work((p,r)=>registerDocument(p,r,fields,f),'Document registered. Save project to retain the record.');});
 form('documentRevForm',()=>{const d=Number(value('documentRevDocument')),f=file('documentRevFile'),fields={revision:value('documentRevCode'),actor:value('documentRevActor'),note:value('documentRevNote'),filename:f.name};void work((p,r)=>addDocumentRevision(p,r,d,fields,f),'Revision registered. Earlier links require re-review. Save project.');});
 $('documentTargetQuery').oninput=filterTargets;$('documentLinkTarget').onchange=filterTargets;$('documentLinkDocument').onchange=filterTargets;
 form('documentLinkForm',()=>{const f=file('documentLinkFile'),fields={documentId:Number(value('documentLinkDocument')),targetKey:value('documentLinkTarget'),locator:value('documentLinkLocator'),actor:value('documentLinkActor'),note:value('documentLinkNote'),filename:f.name};void work((p,r)=>linkDocument(p,r,fields,f),'Reference linked to the exact registered file and current source. Save project.');});
 $('documentReviewLink').onchange=()=>{const l=report?.links.find(l=>String(l.id)===$('documentReviewLink').value);$('documentReviewLocator').value=l?.recorded.locator??'';$('documentReviewFile').value='';linkAction();};$('documentReviewAction').onchange=linkAction;
 form('documentReviewForm',()=>{const id=Number(value('documentReviewLink')),action=value('documentReviewAction'),fields={actor:value('documentReviewActor'),note:value('documentReviewNote'),locator:value('documentReviewLocator')};if(action==='retire'){void work(async(p,r)=>retireDocumentLink(p,r,id,fields),'Link retired; history retained. Save project.');return;}const f=file('documentReviewFile');fields.filename=f.name;void work((p,r)=>reviewDocumentLink(p,r,id,fields,f),'Current file and target re-reviewed. Save project.');});
 $('documentReset').onclick=()=>{if(!report||!report.registerLineage||report.registerLineage===report.lineage||!confirm('Clear foreign document metadata from this copy? Save original project and register separately first.'))return;void work(async()=>blankDocuments(),'Foreign document register cleared from this copy.');};
 $('documentCSV').onclick=()=>void work(async(p,r,t)=>{const a=await buildDocumentReport(p,r);if(t===generation)downloadText(documentRegisterCSV(a),'ArchiStudio-document-register.csv','text/csv');},'CSV prepared.');
 $('documentJSON').onclick=()=>void work(async(p,r,t)=>{const a=await buildDocumentReport(p,r);if(t===generation)downloadText(JSON.stringify(a,null,2),'ArchiStudio-document-register.json','application/json');},'Full JSON prepared.');
 $('documentPDF').onclick=()=>void work(async(p,r,t)=>{const receipt=beginQAReceipt('documentsPDF'),out=await buildDocumentPDF(p);if(t!==generation)return;const name='ArchiStudio-document-register.pdf';downloadBlob(out.blob,name);void receipt(out.blob,name);},'PDF prepared. Verify actual document separately.');
 return {openForIssue:open,reset(){generation++;busy=false;report=null;targets=[];if(dlg.open)dlg.close();for(const id of ['documentAddForm','documentRevForm','documentLinkForm','documentReviewForm'])$(id).reset();$('documentCards').replaceChildren();$('documentLinks').replaceChildren();$('documentUnlinkedIssues').replaceChildren();}};
}
