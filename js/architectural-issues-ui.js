import {buildDocumentReport} from './document-coordination.js';
import {blankIssues,ISSUE_DISCIPLINES,issueSources,createArchitectureIssue,transitionIssue,hashIssueEvidence,buildIssueReport,issueRegisterCSV,localIssueDate} from './architectural-issues.js';
import {buildIssuePDF} from './architectural-issues-pdf.js';
const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
export function initArchitecturalIssues({getProject,downloadText,downloadBlob,beginQAReceipt,openDocumentCoordination}){
 const $=id=>document.getElementById(id),dlg=$('archIssuesDlg'),status=t=>$('archIssueMessage').textContent=t;
 let generation=0,busy=false,report=null,docReport=null;
 const controls=['archIssueCreate','archIssueApply','archIssueCSV','archIssueJSON','archIssuePDF','archIssueReset'];
 const options=(id,arr)=>{const el=$(id),old=el.value;el.replaceChildren(...arr.map(([v,t])=>{const o=node('option',t);o.value=v;return o;}));if(arr.some(([v])=>v===old))el.value=old;};
 options('archIssueDiscipline',ISSUE_DISCIPLINES.map(d=>[d,d]));
 const get=()=>getProject().architecturalIssues??blankIssues();
 function disabled(on){for(const id of controls)$(id).disabled=on;}
 function selected(){return report?.issues.find(i=>String(i.id)===$('archIssueSelected').value);}
 function actionFields(){
  const i=selected(),a=$('archIssueAction').value;
  $('archIssueFileRow').hidden=!['submit','close'].includes(a);$('archIssueRetargetRow').hidden=a!=='rebind';$('archIssueNewOwnerRow').hidden=a!=='reassign';
  $('archIssueActionHint').textContent=i?'AI-'+i.id+' · '+i.effectiveStatus+' · '+i.sourceState+' · owner '+i.owner:'Create or select an issue first.';
  $('archIssueApply').disabled=busy||!i||['foreign','inactive-sector'].includes(i.sourceState);
 }
 function draw(r){
  report=r;const foreign=r.registerLineage&&r.registerLineage!==r.lineage;
  $('archIssueSourceState').textContent='Active programme: '+r.sector+' · Occurrences: '+r.coverage.occurrence+' · Drawing revision: '+r.coverage.revision+(foreign?' · Foreign register (read-only).':'');
  $('archIssueMetrics').replaceChildren();for(const [k,v] of Object.entries({...r.counts,'untracked prompts':r.untracked.length})){const d=node('div');d.className='precedent-metric';d.append(node('strong',String(v)),node('span',k));$('archIssueMetrics').append(d);}
  const candidates=issueSources(getProject()).candidates,arr=candidates.map(c=>[c.key,(c.actionable?'Pending · ':'')+c.kind+' · '+c.title+' ['+c.status+']']);
  options('archIssueSource',arr);options('archIssueRetarget',arr);options('archIssueSelected',r.issues.map(i=>[String(i.id),'AI-'+i.id+' · '+i.title+' ['+i.effectiveStatus+']']));
  $('archIssueCards').replaceChildren();for(const i of r.issues){
   const d=node('article');d.className='qa-card';d.append(node('h3','AI-'+i.id+' · '+i.title),node('p',i.effectiveStatus+' · '+i.priority+' · '+i.discipline+(i.overdue?' · Overdue':'')),node('p','Owner: '+i.owner+' · Due: '+(i.due??'Not set')+' · Sector: '+i.sector),node('p','Source: '+i.source.title+' · '+i.sourceState+' (recorded '+i.status+')'));
   if(i.resolution)d.append(node('p','Submitted by '+i.resolution.actor+' · '+i.resolution.note+' · '+i.resolution.evidence.name+' · '+i.resolution.evidence.bytes+' bytes · SHA-256 '+i.resolution.evidence.sha256));
   if(i.review)d.append(node('p','Reviewer: '+i.review.actor+' · '+i.review.note));
   const links=docReport?.links.filter(l=>l.recorded.target.key==='issue:'+i.id&&l.sector===i.sector&&docReport.registerLineage===r.registerLineage)??[];
   if(links.length){const dl=node('details');dl.append(node('summary','Document references ('+links.length+')'));const ll=node('ul');for(const l of links)ll.append(node('li',l.documentCode+' '+l.revision.code+' · '+l.effectiveStatus+' · '+l.recorded.locator));dl.append(ll);d.append(dl);}
   if(openDocumentCoordination&&!['foreign','inactive-sector'].includes(i.sourceState)){const b=node('button','Coordinate documents for AI-'+i.id);b.type='button';b.disabled=busy;b.onclick=()=>{close();openDocumentCoordination(i.id);};d.append(b);}

   const detail=node('details');detail.append(node('summary','Event history ('+i.history.length+')'));const list=node('ul');for(const h of i.history)list.append(node('li',h.at+' · '+h.action+' · '+h.actor+' · '+h.note+' · '+h.source.key+(h.evidence?' · '+h.evidence.sha256:'')));detail.append(list);d.append(detail);$('archIssueCards').append(d);
  }
  $('archIssueUntracked').replaceChildren();for(const c of r.untracked)$('archIssueUntracked').append(node('li',c.kind+' · '+c.title+' · '+c.status));
  disabled(busy);$('archIssueCreate').disabled=busy||!!foreign;$('archIssueReset').disabled=busy||!foreign;actionFields();
 }
 async function render(token){const p=getProject(),[r,dr]=await Promise.all([buildIssueReport(p,get()),buildDocumentReport(p).catch(()=>null)]);if(token===generation){docReport=dr;draw(r);}}
 async function work(fn,message){
  if(busy)return;const token=++generation,p=getProject(),before=get();busy=true;disabled(true);status('Processing locally...');
  try{const update=await fn(p,before);if(token!==generation||getProject()!==p||get()!==before)return;if(update)p.architecturalIssues=update;busy=false;await render(token);if(token===generation)status(message);}
  catch(e){if(token===generation)status(e.message);}
  finally{if(token===generation){busy=false;if(report)draw(report);}}
 }
 const close=()=>{generation++;busy=false;report=null;docReport=null;$('archIssueFile').value='';dlg.close();};
 $('btnArchIssuesOpen').onclick=()=>{dlg.showModal();void work(async()=>null,'Review pending source prompts, then explicitly assign an issue.');};
 $('btnArchIssuesClose').onclick=close;dlg.addEventListener('cancel',e=>{e.preventDefault();close();});
 $('archIssueCreateForm').onsubmit=e=>{e.preventDefault();const fields={title:$('archIssueTitle').value.trim(),discipline:$('archIssueDiscipline').value,priority:$('archIssuePriority').value,owner:$('archIssueOwner').value.trim(),actor:$('archIssueCreator').value.trim(),due:$('archIssueDue').value},key=$('archIssueSource').value;void work((p,r)=>createArchitectureIssue(p,r,key,fields),'Issue recorded. Save the project to retain changes.');};
 $('archIssueSelected').onchange=actionFields;$('archIssueAction').onchange=actionFields;
 $('archIssueTransitionForm').onsubmit=e=>{e.preventDefault();const id=Number($('archIssueSelected').value),action=$('archIssueAction').value,details={actor:$('archIssueActor').value.trim(),note:$('archIssueNote').value.trim(),key:$('archIssueRetarget').value,owner:$('archIssueNewOwner').value.trim()},file=$('archIssueFile').files[0];$('archIssueFile').value='';void work(async(p,r)=>{if(['submit','close'].includes(action)){if(!file)throw Error('Select the actual local evidence file.');details.evidence=await hashIssueEvidence(file,file.name);}return transitionIssue(p,r,id,action,details);},'Issue action recorded. Save project to retain changes.');};
 $('archIssueReset').onclick=()=>{if(!report||report.registerLineage===report.lineage||!confirm('Clear the foreign register from this copy? Save its JSON and original project separately first.'))return;void work(async()=>blankIssues(),'Foreign register cleared from this project copy.');};
 $('archIssueCSV').onclick=()=>void work(async(p,r)=>{const token=generation,result=await buildIssueReport(p,r);if(token===generation&&dlg.open)downloadText(issueRegisterCSV(result),'ArchiStudio-issue-register.csv','text/csv');},'CSV prepared.');
 $('archIssueJSON').onclick=()=>void work(async(p,r)=>{const token=generation,result=await buildIssueReport(p,r);if(token===generation&&dlg.open)downloadText(JSON.stringify(result,null,2),'ArchiStudio-issue-register.json','application/json');},'JSON prepared.');
 $('archIssuePDF').onclick=()=>void work(async(p)=>{const token=generation,today=localIssueDate(),receipt=beginQAReceipt('issuesPDF',{today}),out=await buildIssuePDF(p,today);if(token!==generation)return;const name='ArchiStudio-issue-register.pdf';downloadBlob(out.blob,name);void receipt(out.blob,name);},'PDF prepared. Review the actual document before sharing.');
 return {reset(){generation++;busy=false;report=null;docReport=null;if(dlg.open)dlg.close();for(const id of ['archIssueCreateForm','archIssueTransitionForm'])$(id).reset();$('archIssueCards').replaceChildren();$('archIssueUntracked').replaceChildren();}};
}
