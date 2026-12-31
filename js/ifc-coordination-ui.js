import { ISSUE_LIMITS, issueCanLink, createIssue, updateIssue, assertIssueBudget, issueJSON, issueCSV, buildBCF } from './ifc-coordination-issues.js';
import { downloadText, downloadBlob } from './exporters.js';
const $=id=>document.getElementById(id);
const node=(tag,text,cl)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cl)e.className=cl;return e;};
export function initCoordinationIssues({getReport,getViewport,onLock,onLocate}){
  let issues=[],links=new Map(),selected=null,selectedSide='current',draft=null,reviewer='';
  const message=t=>{$('ifcIssueMessage').textContent=t;};
  const panel=$('ifcIssuePanel');
  const fields=()=>({title:$('ifcIssueTitle').value,author:$('ifcIssueAuthor').value,assignee:$('ifcIssueAssignee').value,notes:$('ifcIssueNotes').value,priority:$('ifcIssuePriority').value,status:$('ifcIssueStatus').value});
  function eligibility(row,side){return issueCanLink(row,side)&&!!getViewport()?.canCapture(row,side);}
  function refreshCapture(){
    if(!draft||draft.id)return;const side=$('ifcIssueSide').value,yes=eligibility(draft.row,side);
    $('ifcIssueCapture').disabled=!yes;$('ifcIssueCapture').checked=yes;
  }
  function render(){
    const ready=issues.filter(i=>i.view).length;
    $('ifcIssueCount').textContent=issues.length+' issue'+(issues.length===1?'':'s')+' · '+ready+' BCF-ready';
    $('btnIFCIssueBCF').disabled=!ready;$('btnIFCIssueJSON').disabled=!issues.length;$('btnIFCIssueCSV').disabled=!issues.length;$('btnIFCIssueClear').disabled=!issues.length&&!draft;
    $('btnIFCRevNewIssue').disabled=!selected||!getReport()||issues.length>=ISSUE_LIMITS.count;
    const cards=issues.map(i=>{
      const card=node('article',null,'ifc-issue-card'),intro=node('div');
      intro.append(node('strong',i.title),node('p',i.status+' · '+i.priority+' · '+i.side+' · '+(i.view?'BCF viewpoint captured':'Text evidence only')),node('p','GlobalId: '+(i.evidence.guid||'unresolved')+' · '+i.evidence.status+' · Reviewer: '+i.author+(i.assignee?' · Assigned to: '+i.assignee:'')));
      if(i.notes)intro.append(node('p',i.notes));
      const actions=node('div',null,'ifc-rev-actions');
      const btn=(label,fn)=>{const b=node('button',label);b.type='button';b.onclick=fn;return b;};
      actions.append(btn('Locate',()=>{const row=links.get(i.guid);if(row)onLocate(row,i.side);}),btn('Edit',()=>edit(i)),btn('Delete',()=>{if(!confirm('Delete this local coordination issue?'))return;if(draft?.id===i.guid)closeEditor();issues=issues.filter(x=>x!==i);links.delete(i.guid);message('Issue deleted.');render();}));
      card.append(intro,actions);return card;
    });
    $('ifcIssueList').replaceChildren(...cards);onLock(!!draft||issues.length>0);
  }
  function closeEditor(){draft=null;$('ifcIssueEditor').hidden=true;render();}
  function discardDraft(){return !draft||confirm('Discard the unsaved coordination issue draft?');}
  function populate(f){for(const [id,k] of [['ifcIssueTitle','title'],['ifcIssueAuthor','author'],['ifcIssueAssignee','assignee'],['ifcIssueNotes','notes'],['ifcIssuePriority','priority'],['ifcIssueStatus','status']])$(id).value=f[k]??'';}
  function openEditor(row,side,id=null){
    draft={row,id};panel.open=true;$('ifcIssueEditor').hidden=false;$('ifcIssueEditorTitle').textContent=id?'Edit coordination issue':'New coordination issue';
    $('ifcIssueLinked').textContent=(row.guid||'Unresolved GlobalId')+' · '+row.status+' — '+(row.current?.name||row.prior?.name||'Unnamed element');
    for(const opt of $('ifcIssueSide').options)opt.disabled=!row[opt.value];
    $('ifcIssueSide').value=side;$('ifcIssueSide').disabled=!!id;
    $('ifcIssueCapture').disabled=!!id;$('ifcIssueCapture').checked=false;
    if(!id)refreshCapture();render();$('ifcIssueEditor').scrollIntoView({block:'nearest'});
  }
  function edit(i){
    if(!discardDraft())return;
    const row=links.get(i.guid);if(!row){message('Original issue row is unavailable.');return;}
    openEditor(row,i.side,i.guid);populate(i);$('ifcIssueCapture').checked=!!i.view;message('Editing fields only; the original viewpoint remains fixed.');
  }
  $('btnIFCRevNewIssue').onclick=()=>{
    if(!selected||!getReport()||issues.length>=ISSUE_LIMITS.count||!discardDraft())return;
    const side=selected[selectedSide]?selectedSide:selected.current?'current':'prior';
    openEditor(selected,side);populate({title:'Review '+(selected[side]?.name||selected[side]?.type||'IFC element'),author:reviewer,assignee:'',notes:'',priority:'Normal',status:'Open'});
    message('Select the source revision, then save. Uncheck capture to keep a text-only issue.');
  };
  $('ifcIssueSide').onchange=refreshCapture;
  $('btnIFCIssueCancel').onclick=()=>{if(discardDraft()){closeEditor();message('Draft discarded.');}};
  $('btnIFCIssueSave').onclick=()=>{
    if(!draft)return;
    try{
      if(draft.id){
        const index=issues.findIndex(i=>i.guid===draft.id);if(index<0)throw Error('Issue no longer exists.');
        const updated=updateIssue(issues[index],fields());const next=[...issues];next[index]=updated;assertIssueBudget(next);issues=next;
      }else{
        const side=$('ifcIssueSide').value,want=$('ifcIssueCapture').checked;
        if(want&&!eligibility(draft.row,side))throw Error('Capture unavailable. Uncheck capture to save a text-only issue.');
        const capture=want?getViewport().capture(draft.row,side):null;
        const i=createIssue(getReport(),draft.row,side,fields(),capture);const next=[...issues,i];assertIssueBudget(next);issues=next;links.set(i.guid,draft.row);
      }
      reviewer=$('ifcIssueAuthor').value;closeEditor();message('Issue saved in this session. Export the register before clearing or closing.');
    }catch(error){message('Issue not saved: '+error.message);}
  };
  $('btnIFCIssueBCF').onclick=()=>{try{const b=buildBCF(issues);downloadBlob(new Blob([b.bytes],{type:'application/zip'}),'archistudio-coordination.bcf');message('BCF exported: '+b.included+' with viewpoints; '+b.omitted+' text-only omitted (export JSON/CSV for all).');}catch(error){message('BCF export blocked: '+error.message);}};
  $('btnIFCIssueJSON').onclick=()=>{try{downloadText(issueJSON(issues),'archistudio-coordination-issues.json','application/json');message('Issue JSON exported (snapshot bytes excluded).');}catch(error){message(error.message);}};
  $('btnIFCIssueCSV').onclick=()=>{try{downloadText(issueCSV(issues),'archistudio-coordination-issues.csv','text/csv;charset=utf-8');message('Issue CSV exported.');}catch(error){message(error.message);}};
  $('btnIFCIssueClear').onclick=()=>{if((issues.length||draft)&&confirm('Clear this session issue register and any draft? Export first if needed.')){issues=[];links.clear();closeEditor();message('Issues cleared; comparison inputs unlocked.');}};
  return {
    select(row,side){selected=row;selectedSide=side;render();},
    hasWork:()=>issues.length>0||!!draft,
    clear(){issues=[];links.clear();draft=null;reviewer='';selected=null;selectedSide='current';$('ifcIssueEditor').hidden=true;panel.open=false;message('');render();}
  };
}
