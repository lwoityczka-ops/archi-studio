import {loadJsPDF} from './revisions.js';
import {pdfText} from './sheet-model.js';
const INK=[31,43,48],MUTED=[78,94,100],ACCENT=[26,92,91],RULE=[205,216,219],L=14,R=196,W=182,BOTTOM=278;
const val=x=>x==null?'Unknown':String(x);
const status=x=>x.replace(/-/g,' ').toUpperCase();
export function buildRoomDataPDF(JsPDF,report,title='Room data sheet'){
 if(report?.format!=='archistudio-room-data-sheet'||!Array.isArray(report.items)||report.items.length>100)throw Error('Invalid room data report.');
 const doc=new JsPDF({orientation:'portrait',unit:'mm',format:'a4',compress:true});
 let y=0;const room=report.snapshot.room;
 const font=(size=10,bold=false,color=INK)=>{doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(...color);};
 const wrap=(text,width=W,size=10,bold=false,color=INK)=>{font(size,bold,color);return doc.splitTextToSize(pdfText(text,2400),width);};
 function header(){
  doc.setFillColor(...ACCENT);doc.rect(L,13,3,21,'F');font(17,true);doc.text('ROOM DATA SHEET',L+7,21);font(9,true,ACCENT);doc.text('REQUIREMENTS REVIEW  |  NOT FOR CONSTRUCTION',L+7,29);
  doc.setDrawColor(...RULE);doc.line(L,36,R,36);y=43;
 }
 function next(){if(doc.getNumberOfPages()>=60)throw Error('PDF page budget exceeded; use the complete CSV or JSON export.');doc.addPage();header();}
 function lines(text,opts={}){
  const size=opts.size??9.5,bold=opts.bold??false,color=opts.color??INK,step=size*.43+1;
  const arr=wrap(text,W,size,bold,color);
  for(const line of arr){if(y+step>BOTTOM){next();font(size,bold,color);}doc.text(line,L,y);y+=step;}
  y+=opts.after??1;
 }
 function group(title){if(y+48>BOTTOM)next();lines(title,{size:12,bold:true,color:ACCENT,after:2});}
 header();lines(title,{size:13,bold:true});lines(room.name+'  |  '+report.sector+' / '+report.roomId,{size:15,bold:true,after:2});
 lines('Zone: '+room.zone+'  |  Scope: '+room.scope+'  |  Sheet revision: '+report.revision,{color:MUTED});
 lines('Programme source: '+status(report.sourceStatus)+'  |  Linked brief: '+status(report.snapshot.linked.status)+'  |  Source review: '+(report.sourceReviewed?'current / manual':'review required'),{bold:true});
 lines('Planned count: '+val(room.count)+'  |  Count basis: '+(room.countBasis||'Not recorded'));
 const area=room.mode==='area'?room.area:room.mode==='dimensions'?Math.round(room.width*room.length*1e6)/1e6:null;
 lines('Planned area per instance: '+val(area)+' m2  |  Area basis: '+(room.areaBasis||'Not recorded'));
 if(room.mode==='dimensions')lines('Planning dimensions: '+room.width+' x '+room.length+' m (not a measured room).');
 if(room.source){lines('Linked requirement: '+room.source.title+' ['+room.source.id+']');lines('Recorded brief: '+room.source.decision.status+' | '+(room.source.decision.note||'No note'));if(report.snapshot.linked.current)lines('Brief snapshot: '+report.snapshot.linked.current.decision.status+' | '+(report.snapshot.linked.current.decision.note||'No note'));}
 lines('Review status: '+Object.entries(report.statusCounts).map(([k,v])=>k+' '+v).join('  |  '),{bold:true});
 if(report.bimEvidence){const e=report.bimEvidence;group('Referenced BIM review');lines(e.verification,{bold:true});lines(e.source.fileName+' | '+e.source.schema+' | '+e.status);lines('Source SHA-256: '+e.source.sha256);lines('Mapped: '+e.mappedCount+' | Net area coverage: '+e.areaCovered+' / '+e.mappedCount+' | Published net subtotal: '+val(e.knownNetArea)+' m2');lines('Scope: '+(e.scopeReady?'reviewed by user':'pending')+' | '+e.scopeNote);}
 group('Use and limitations');for(const t of report.limits)lines(t,{color:MUTED});
 lines('PDF uses local Latin glyphs; see JSON/CSV for full original Unicode, full revision snapshots and structured fields.',{color:MUTED,after:4});
 let discipline='';
 const disciplines=[...new Set(report.items.map(x=>x.discipline))];
 for(const item of disciplines.flatMap(d=>report.items.filter(x=>x.discipline===d))){
  if(discipline!==item.discipline){discipline=item.discipline;group(discipline);}
  const text=[{t:item.title+'  /  '+status(item.effectiveStatus),size:11,bold:true,color:INK},{t:item.question,size:9.5,color:INK},{t:'Suggested reviewer: '+item.ownerHint+(item.owner?' | Recorded owner: '+item.owner:''),size:9,color:MUTED}];
  if(item.status!=='open')text.push({t:'Recorded: '+item.status+' | Revision '+item.revision+' | '+item.note,size:9.5,color:INK});
  if(item.quantity!==null)text.push({t:'Entered: '+item.quantity+' '+item.unit+' ('+item.quantityScope+') | Basis: '+item.quantityBasis+' | Provisional room-type quantity: '+val(item.plannedQuantity),size:9.5,color:INK});
  if(item.drawingRef)text.push({t:'Drawing/specification reference: '+item.drawingRef,size:9,color:MUTED});
  const height=text.reduce((n,x)=>n+wrap(x.t,W,x.size,x.bold,x.color).length*(x.size*.43+1)+1,0)+4;
  if(y+Math.min(height,235)>BOTTOM)next();
  doc.setDrawColor(...RULE);doc.line(L,y-3,R,y-3);
  for(const x of text)lines(x.t,x);y+=3;
 }
 for(let i=1;i<=doc.getNumberOfPages();i++){doc.setPage(i);doc.setDrawColor(...RULE);doc.line(L,282,R,282);font(8,false,MUTED);doc.text('ArchiStudio  |  '+report.roomId+'  |  Rev '+report.revision,L,287);doc.text(i+' / '+doc.getNumberOfPages(),R,287,{align:'right'});}
 return doc;
}
export async function exportRoomDataPDF(report,title){const JsPDF=await loadJsPDF();return buildRoomDataPDF(JsPDF,report,title).output('blob');}
