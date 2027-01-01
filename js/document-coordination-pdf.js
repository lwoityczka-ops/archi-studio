import {buildDocumentReport} from './document-coordination.js';
import {pdfText} from './sheet-model.js';
import {loadJsPDF} from './revisions.js';
const ink=[23,44,55],accent=[18,101,99],muted=[75,96,105],rule=[195,207,209];
export function buildDocumentCoordinationPDF(JsPDF,r,projectName){
 const doc=new JsPDF({orientation:'portrait',unit:'mm',format:'a4',compress:true}),pages=1+Math.ceil(r.documents.length/4)+Math.ceil(r.links.length/3);
 const font=(size,bold=false,color=ink)=>{doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(...color);};
 const line=(v,x,y,w=176)=>{let s=pdfText(v,750);if(doc.getTextWidth(s)>w){while(s&&doc.getTextWidth(s+'...')>w)s=s.slice(0,-1);s+='...';}doc.text(s,x,y);};
 let page=1;
 function frame(title){
  doc.setDrawColor(...rule);doc.setLineWidth(.25);doc.rect(10,10,190,277);doc.setFillColor(...accent);doc.rect(10,10,3,27,'F');
  font(17,true);line(projectName||'Untitled project',18,20);font(12,true,accent);line(title,18,28);font(9,false,muted);line('Active sector: '+r.sector+' | Latest registered revision is not approval.',18,34);
  doc.line(10,40,200,40);doc.line(10,270,200,270);font(8,false,muted);line('AS-026 | Manual references and byte fingerprints, not professional sign-off.',17,277);line('Complete references, historic revisions and review events: full JSON.',17,282);doc.text(page+' / '+pages,193,282,{align:'right'});
 }
 function card(y,h,fill){doc.setDrawColor(...rule);doc.roundedRect(17,y,176,h,2,2);doc.setFillColor(...fill);doc.rect(17,y,176,11,'F');}
 frame('Document & specification coordination');
 const metrics=[['Registered documents',r.documents.length],['Recorded revision files',r.documents.reduce((n,d)=>n+d.revisions.length,0)],['Current links',r.counts.current],['Links requiring review',r.counts['review-required']],['Retired links',r.counts.retired],['Foreign / inactive links',r.counts.foreign+r.counts['inactive-sector']],['Active documents without current link',r.unlinked.length],['Active issues without current link',r.unlinkedIssues.length]];
 let y=54;
 for(const [label,value] of metrics){doc.setFillColor(239,246,245);doc.rect(17,y-6,176,11,'F');font(11,true);line(label,21,y);doc.text(String(value),188,y,{align:'right'});y+=14;}
 font(10,true,accent);line('Interpretation',17,176);font(9);doc.text(doc.splitTextToSize(pdfText(r.limits,750),176),17,183);
 font(9,false,muted);line('New file revisions and changed source scopes require explicit re-review.',17,227);line('Review actual drawings, clauses and schedules independently; originals remain external.',17,233);line('This register does not prove document completeness or content equivalence.',17,239);
 for(let i=0;i<r.documents.length;i+=4){doc.addPage();page++;frame('Drawing, specification and deliverable register');
  for(const [j,d] of r.documents.slice(i,i+4).entries()){
   const yy=46+j*55,v=d.currentRevision;card(yy,51,[232,241,245]);font(11,true);line(d.code+' | '+d.title,21,yy+7,168);
   font(9,true,accent);line(d.kind+' | '+d.discipline+' | '+d.state,21,yy+17,168);
   font(9);line('Owner: '+d.owner+' | Sector: '+d.sector,21,yy+23,168);line('Latest registered: '+v.code+' | '+d.revisions.length+' revision(s) | '+v.actor,21,yy+29,168);
   line(v.file.name+' | '+v.file.bytes+' bytes',21,yy+35,168);font(8,false,muted);line('SHA-256: '+v.file.sha256,21,yy+41,168);
   line('Revision note: '+v.note,21,yy+47,168);
  }
 }
 for(let i=0;i<r.links.length;i+=3){doc.addPage();page++;frame('Document reference links');
  for(const [j,l] of r.links.slice(i,i+3).entries()){
   const yy=46+j*73,h=l.recorded;card(yy,68,l.effectiveStatus==='current'?[220,239,228]:l.effectiveStatus==='review-required'?[249,228,204]:[232,241,245]);
   font(11,true);line('LINK-'+l.id+' | '+l.documentCode+' | '+l.documentTitle,21,yy+7,168);
   font(10,true,accent);line(l.effectiveStatus.toUpperCase()+' | linked '+l.revision.code+' | latest '+l.latestRevision,21,yy+18,168);
   font(9);line('Target: '+h.target.title,21,yy+25,168);line('Revision: '+l.revisionState+' | Target: '+l.targetState+' | Sector: '+l.sector,21,yy+31,168);
   line('Locator: '+h.locator,21,yy+37,168);font(8,false,muted);line('Revision SHA-256: '+h.fileSHA256,21,yy+43,168);line('Target SHA-256: '+h.target.sha256,21,yy+49,168);
   font(9);line(h.action+' | '+h.actor+' | '+h.at.slice(0,10)+' | '+l.history.length+' event(s)',21,yy+55,168);line(h.note,21,yy+61,168);
  }
 }
 doc.setProperties({title:'ArchiStudio document coordination register',subject:'Local document references; not professional approval',creator:'ArchiStudio'});return {doc,pages,report:r};
}
export async function buildDocumentPDF(p){const r=await buildDocumentReport(p),name=p.projectName,J=await loadJsPDF(),out=buildDocumentCoordinationPDF(J,r,name);return {...out,blob:out.doc.output('blob')};}
