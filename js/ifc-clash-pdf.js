import {loadJsPDF} from './revisions.js';
import {pdfText} from './sheet-model.js';
import {assertClashIssueBudget} from './ifc-clash-issues.js';
const INK=[29,39,45],MUTED=[78,94,100],RULE=[195,206,207],ACCENT=[26,92,91],L=14,R=196,BOTTOM=275,W=182;
export function buildClashDocument(JsPDF,source,report,issues){
  if(!source?.sha256||(!report&&!issues.length))throw Error('Run screening or create issues before exporting a report.');
  assertClashIssueBudget(issues);
  const doc=new JsPDF({orientation:'portrait',unit:'mm',format:'a4',compress:true});
  let y=0,section='Screening summary';
  const font=(size=10,bold=false,color=INK)=>{doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(...color);};
  function header(label){
    doc.setFillColor(...ACCENT);doc.rect(L,13,3,21,'F');font(19,true);doc.text('BIM coordination report',L+7,21);
    font(10,true,ACCENT);doc.text(label,L+7,29);
    doc.setDrawColor(...RULE);doc.line(L,36,R,36);y=44;
  }
  function next(label){doc.addPage();header(label);}
  function lines(text,{size=10,bold=false,color=INK,max=4000}={}){
    font(size,bold,color);const list=doc.splitTextToSize(pdfText(text,max),W),step=size*.45+1;
    for(const line of list){if(y+step>BOTTOM){next(section+' (continued)');font(size,bold,color);}doc.text(line,L,y);y+=step;}
    y+=2;
  }
  function label(k,value){lines(k+': '+value);}
  header(section);
  label('Source IFC',source.filename+' | '+source.schema);
  label('Source SHA-256',source.sha256);
  label('Generated',new Date().toISOString());
  lines('Current screening', {size:14,bold:true,color:ACCENT});
  if(report){
    label('Threshold',report.settings.clearanceMm+' mm');
    label('Class scope',report.settings.classA+' / '+report.settings.classB);
    lines(report.coverage.complete?'Scoped search completed (not a clash-free guarantee).':'INCOMPLETE COVERAGE: '+(report.coverage.stopReason||'Unavailable or degenerate geometry.'),{bold:true});
    label('Mesh coverage',report.coverage.elements+' usable elements / '+source.inventory+' inventoried; '+report.coverage.triangles+' triangles; '+report.coverage.degenerateTriangles+' degenerate');
    label('Candidate pairs assessed',report.stats.completedPairs);
    for(const kind of ['surface contact / intersection','surface clearance candidate','possible containment (bounds only)'])label(kind,report.findings.filter(f=>f.kind===kind).length);
  }else lines('No current screening report is loaded. Issue pages retain their recorded thresholds and observations.');
  lines('Issue register',{size:14,bold:true,color:ACCENT});
  label('Issues',issues.length+' total; '+issues.filter(i=>i.view).length+' captured; '+issues.filter(i=>!i.pair).length+' detached');
  for(const state of ['Open','InProgress','Resolved','Closed'])label(state,issues.filter(i=>i.status===state).length);
  lines('Limitations: surface contact/intersection is not proof of volume penetration. Possible containment is bounds-only; clearance is a user threshold, not a code assessment. Intentional connections can be flagged. Full pair-level evidence is in the JSON/CSV findings exports.',{color:MUTED});
  for(const [index,i] of issues.entries()){
    section='Issue '+(index+1)+' of '+issues.length;
    next(section);
    lines(i.title,{size:14,bold:true,max:120});
    label('Status / priority',i.status+' / '+i.priority);
    label('Topic UUID',i.guid);
    label('Reviewer / owner',i.author+' / '+(i.assignee||'Unassigned'));
    label('Created / modified',i.created+' / '+(i.modified||'Not modified'));
    if(i.imported)label('Incoming BCF',i.originalStatus+' | requested IDs '+(i.requestedIds.join(', ')||'None'));
    if(i.pair){
      label('Observation',i.pair.kind);
      label('Surface distance / threshold',(i.pair.distanceMm===null?'Not established':i.pair.distanceMm+' mm')+' / '+i.pair.clearanceMm+' mm');
      for(const [name,e] of [['A',i.pair.a],['B',i.pair.b]])label('Element '+name,e.type+' '+e.name+' | STEP #'+e.stepId+' | '+(e.guid||'No GlobalId'));
    }else lines('Detached imported topic: no validated source geometry linkage.',{bold:true});
    if(i.view){
      if(y+91>BOTTOM)next(section+' (viewpoint)');
      doc.addImage(i.view.png,'PNG',L,y,84,84);y+=89;lines('Captured source-model viewpoint (NTS). Red and green identify selected elements. Restored captures are archived evidence, not independently authenticated.',{size:8,color:MUTED});
    }else lines('No captured viewpoint.',{color:MUTED});
    if(i.notes){lines('Review notes',{bold:true,color:ACCENT});lines(i.notes,{max:1800});}
  }
  const pages=doc.getNumberOfPages();if(pages>100)throw Error('Report page budget exceeded.');
  for(let page=1;page<=pages;page++){doc.setPage(page);doc.setDrawColor(...RULE);doc.line(L,281,R,281);font(8,false,MUTED);doc.text('ArchiStudio | Coordination screening | Not construction certification',L,286);doc.text(page+' / '+pages,R,286,{align:'right'});}
  return doc;
}
export async function clashPDF(source,report,issues){const JsPDF=await loadJsPDF();return buildClashDocument(JsPDF,source,report,issues).output('blob');}
