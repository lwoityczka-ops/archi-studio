import {buildIssueReport,localIssueDate} from './architectural-issues.js';
import {pdfText} from './sheet-model.js';
import {loadJsPDF} from './revisions.js';
const ink=[23,44,55],accent=[18,101,99],muted=[75,96,105],rule=[195,207,209];
export function buildIssueDocument(JsPDF,r,projectName){
 const doc=new JsPDF({orientation:'portrait',unit:'mm',format:'a4',compress:true}),pages=1+Math.ceil(r.issues.length/3);
 const font=(size,bold=false,color=ink)=>{doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(...color);};
 const line=(value,x,y,w=176)=>{let s=pdfText(value,700);if(doc.getTextWidth(s)>w){while(s&&doc.getTextWidth(s+'...')>w)s=s.slice(0,-1);s+='...';}doc.text(s,x,y);};
 function frame(n,title){
  doc.setDrawColor(...rule);doc.setLineWidth(.25);doc.rect(10,10,190,277);doc.setFillColor(...accent);doc.rect(10,10,3,27,'F');
  font(17,true);line(projectName||'Untitled project',18,20);font(12,true,accent);line(title,18,28);font(9,false,muted);line('Active sector: '+r.sector+'  |  Snapshot: '+r.today,18,34);
  doc.line(10,40,200,40);doc.line(10,270,200,270);font(8,false,muted);line('AS-025  |  Named administrative records only; not professional sign-off.',17,277);line('Full source references and history: JSON. Evidence files remain separate.',17,282);doc.text(n+' / '+pages,193,282,{align:'right'});
 }
 frame(1,'Multidisciplinary issue register');
 const metrics=[['Open',r.counts.open],['In progress',r.counts['in-progress']],['Submitted',r.counts.submitted],['Closed (current source)',r.counts.closed],['Review required',r.counts['review-required']],['Overdue (overlapping count)',r.counts.overdue],['Pending source prompts',r.pendingSources],['Pending prompts without current issue',r.untracked.length]];
 let y=54;
 for(const [label,value] of metrics){doc.setFillColor(239,246,245);doc.rect(17,y-6,176,11,'F');font(11,true);line(label,21,y);doc.text(String(value),188,y,{align:'right'});y+=14;}
 font(10,true,accent);line('Source inventory coverage',17,174);font(10);line('Authored occurrences: '+r.coverage.occurrence+'  |  Drawing baseline differences: '+r.coverage.revision,17,182);
 font(10,true,accent);line('Interpretation',17,196);font(9);doc.text(doc.splitTextToSize(pdfText(r.limits,700),176),17,203);
 font(9,false,muted);line('Closed records do not change client decisions, room requirements or technical checks.',17,237);line('All untracked prompts, full titles, evidence notes and event history are in the JSON export.',17,243);
 for(let i=0;i<r.issues.length;i+=3){
  doc.addPage();frame(2+i/3,'Issue details');
  for(const [j,a] of r.issues.slice(i,i+3).entries()){
   const yy=47+j*73;doc.setDrawColor(...rule);doc.roundedRect(17,yy,176,68,2,2);
   doc.setFillColor(...(a.effectiveStatus==='closed'?[220,239,228]:a.effectiveStatus==='review-required'?[249,228,204]:[232,241,245]));doc.rect(17,yy,176,12,'F');
   font(11,true);line('AI-'+a.id+'  |  '+a.title,21,yy+7,168);font(10,true,accent);line(a.effectiveStatus.toUpperCase()+'  |  '+a.priority+' priority'+(a.overdue?'  |  OVERDUE':''),21,yy+18,168);
   font(9);line(a.discipline+'  |  Owner: '+a.owner+'  |  Due: '+(a.due??'Not set'),21,yy+25,168);
   line('Sector: '+a.sector+'  |  Source: '+a.sourceState+'  |  Recorded: '+a.status,21,yy+31,168);
   line(a.source.kind+': '+a.source.title,21,yy+37,168);font(8,false,muted);line('Source SHA-256: '+a.source.sha256,21,yy+43,168);
   font(9);const ev=a.resolution?.evidence;line(ev?'Evidence: '+ev.name+' ('+ev.bytes+' bytes)':'No current submission evidence.',21,yy+49,168);
   font(8);line(ev?'Evidence SHA-256: '+ev.sha256:'History: '+a.history.length+' events; see JSON.',21,yy+55,168);
   line(a.review?'Reviewer: '+a.review.actor+'  |  '+a.review.note:a.resolution?'Submitted by: '+a.resolution.actor+'  |  '+a.resolution.note:'Review not recorded for this issue state.',21,yy+61,168);
  }
 }
 doc.setProperties({title:'ArchiStudio multidisciplinary issue register',subject:'Concept coordination evidence; not professional approval',creator:'ArchiStudio'});
 return {doc,pages,report:r};
}
export async function buildIssuePDF(p,today=localIssueDate()){const report=await buildIssueReport(p,p.architecturalIssues,today),projectName=p.projectName,J=await loadJsPDF(),out=buildIssueDocument(J,report,projectName);return {...out,blob:out.doc.output('blob')};}
