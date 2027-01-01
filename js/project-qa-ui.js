import {buildProjectQA,qaMarkdown,QA_KINDS} from './project-qa.js';
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
export function initProjectQA({getProject,getSheets,registry,downloadText}){
 const $=id=>document.getElementById(id),dlg=$('projectQADlg');let generation=0,busy=false;
 const status=t=>$('qaMessage').textContent=t;
 function setBusy(v){busy=v;for(const id of ['btnQARefresh','btnQAVerify','btnQAJSON','btnQAText'])$(id).disabled=v;}
 function render(r){
  $('qaSummary').replaceChildren(...Object.entries(r.counts).map(([k,n])=>{const d=node('div',null,'qa-metric');d.append(node('strong',String(n)),node('span',k));return d;}));
  $('qaSector').textContent='Review sector: '+r.sector+' (selected Room Programme workspace)';
  const cards=r.checks.map(c=>{
   const d=node('article',null,'qa-card');const header=node('div',null,'qa-card-header');header.append(node('h3',c.title),node('span',c.state,'qa-state qa-'+c.state));d.append(header,node('p',c.detail));
   if(c.metrics){const items=Object.entries(c.metrics).filter(([,v])=>v!==undefined&&v!==null);if(items.length){const dl=node('dl',null,'qa-detail');for(const [k,v] of items){dl.append(node('dt',k.replace(/([A-Z])/g,' $1')),node('dd',typeof v==='object'?JSON.stringify(v):String(v)));}d.append(dl);}}
   return d;
  });
  $('qaChecks').replaceChildren(...cards);
  $('qaReceipts').replaceChildren(...r.receipts.map(e=>{
   const d=node('article',null,'qa-card'),h=node('div',null,'qa-card-header');h.append(node('h3',e.title),node('span',e.state,'qa-state qa-'+e.state));d.append(h);
   if(e.sha256){d.append(node('p',e.name+' · '+e.bytes.toLocaleString()+' bytes · '+(e.verified?'Exact file bytes rechecked':'File not rechecked')),node('p','SHA-256 '+e.sha256,'space-recon-hash'));}else d.append(node('p',e.reason||'Export through the corresponding studio to record evidence.'));
   return d;
  }));
 }
 async function run(action){
  if(busy)return;const token=++generation;setBusy(true);status('Checking current project evidence locally…');
  try{const r=await buildProjectQA(getProject(),getSheets(),registry);if(token!==generation)return;render(r);
   if(action==='json')downloadText(JSON.stringify(r,null,2),'ArchiStudio-project-QA.json','application/json');
   if(action==='text')downloadText(qaMarkdown(r),'ArchiStudio-project-QA.md','text/markdown');
   status(action?'Current QA report prepared for download. Review before sharing.':'Review current scoped evidence and outstanding gates.');
  }catch{if(token===generation)status('Unable to evaluate project evidence. Review saved inputs; no approval can be inferred.');}
  finally{if(token===generation)setBusy(false);}
 }
 $('btnQAOpen').onclick=()=>{dlg.showModal();run();};
 $('btnQAClose').onclick=()=>{generation++;setBusy(false);dlg.close();};
 dlg.addEventListener('cancel',e=>{e.preventDefault();$('btnQAClose').click();});
 $('btnQARefresh').onclick=()=>run();
 $('btnQAJSON').onclick=()=>run('json');$('btnQAText').onclick=()=>run('text');
 $('btnQAVerify').onclick=()=>$('qaFile').click();
 $('qaFile').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f||busy)return;
  const token=++generation;setBusy(true);status('Hashing selected file locally…');
  try{const matched=await registry.verifyFile(f);if(token!==generation)return;
   const r=await buildProjectQA(getProject(),getSheets(),registry);if(token!==generation)return;render(r);
   status(matched.length?'Exact bytes match stored receipt: '+matched.map(k=>QA_KINDS[k]).join(', ')+'. Check source status separately.':'No exact byte match to this session’s export receipts. File was not accepted as evidence.');
  }catch(err){if(token===generation)status(err.message);}
  finally{if(token===generation)setBusy(false);}
 };
 return {reset(){generation++;setBusy(false);if(dlg.open)dlg.close();$('qaChecks').replaceChildren();$('qaReceipts').replaceChildren();}};
}
