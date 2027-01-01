// Dedicated paper-space review packet; does not mutate existing sheet assembly.
import {snapshotPlan,planPlacement,pdfText} from './sheet-model.js';
import {buildCoordinationReport} from './space-coordination.js';
import {loadJsPDF} from './revisions.js';
const ink=[23,44,55],muted=[75,96,105],rule=[195,207,209],accent=[18,101,99];
const page={w:420,h:297,m:12},box={x:20,y:43,w:380,h:200};
const f=(doc,size=9,bold=false,color=ink)=>{doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(...color);};
const val=v=>v===null||v===undefined?'Unknown':typeof v==='number'?String(Number(v.toFixed(6))):String(v);
function fit(doc,t,width){let s=pdfText(t,240);if(doc.getTextWidth(s)<=width)return s;while(s&&doc.getTextWidth(s+'...')>width)s=s.slice(0,-1);return s+'...';}
const put=(doc,t,x,y,w,opts)=>doc.text(fit(doc,t,w),x,y,opts);
export function prepareCoordinationDrawing(p){
 const report=buildCoordinationReport(p),plan=snapshotPlan({...p,rooms:[]}),placement=planPlacement(plan,box,report.scale);
 const tags=report.spaces.map(r=>({id:r.id,tag:r.tag,drawn:r.width*placement.factor>=r.tag.length*2.2+2&&r.length*placement.factor>=6}));
 return {report,plan,placement,tags};
}
function frame(doc,p,r,title,n,count){
 const {w,h,m}=page;doc.setDrawColor(...rule);doc.setLineWidth(.22);doc.rect(m,m,w-m*2,h-m*2);
 doc.setFillColor(...accent);doc.rect(m,m,3,25,'F');f(doc,19,true);put(doc,p.projectName||'Untitled project',m+8,m+9,w-2*m-18);
 f(doc,11,true,accent);put(doc,title,m+8,m+17,w-2*m-18);
 f(doc,8,false,muted);put(doc,'Ground floor | '+r.sector+' | Concept coordination, not for construction',m+8,m+23,w-2*m-18);
 doc.line(m,39,w-m,39);doc.line(m,263,w-m,263);f(doc,9,true);doc.text('AS-024  /  '+pdfText(r.revisionLabel,16),m+6,270);
 f(doc,8,false,muted);doc.text('Scope review: '+(r.scopeReady?'recorded':'pending / stale')+'  |  No statutory or specialist approval',m+6,276);
 doc.text('A3 landscape  |  '+n+' / '+count,w-m-6,270,{align:'right'});
}
function planPage(doc,d){
 const {placement:p,plan,report:r,tags}=d;
 const point=(x,y)=>[p.x+(x-plan.bounds.min[0])*p.factor,p.y+(y-plan.bounds.min[1])*p.factor];
 for(const s of r.spaces){
  doc.setFillColor(...(s.decision==='assign'&&s.netFloorArea!==null?[216,235,227]:s.decision==='exclude'?[229,231,232]:[247,232,205]));
  doc.setDrawColor(...accent);doc.setLineWidth(.19);const [x,y]=point(s.x,s.y);doc.rect(x,y,s.width*p.factor,s.length*p.factor,'FD');
 }
 doc.setFillColor(...ink);doc.setDrawColor(...ink);doc.setLineWidth(.12);
 for(const poly of plan.segments){const q=poly.map(v=>point(...v));doc.lines(q.slice(1).map((v,i)=>[v[0]-q[i][0],v[1]-q[i][1]]),...q[0],[1,1],'F',true);}
 for(const o of plan.openings){doc.setDrawColor(...(o.kind==='window'?accent:muted));doc.setLineWidth(.25);doc.setLineDashPattern(o.kind==='door'?[1,.7]:[],0);for(const [a,b] of o.lines)doc.line(...point(...a),...point(...b));}doc.setLineDashPattern([],0);
 f(doc,9,true);for(const s of r.spaces){if(!tags.find(t=>t.id===s.id).drawn)continue;const [x,y]=point(s.x+s.width/2,s.y+s.length/2);doc.text(s.tag,x,y+1,{align:'center'});}
 f(doc,9,true);doc.text(p.scaleLabel,20,247);
 if(p.barMeters){const len=p.barMeters*p.factor;doc.setFillColor(...ink);doc.rect(20,250,len,1.6,'F');f(doc,8);doc.text('0',20,256);doc.text(p.barMeters+' m',20+len,256,{align:'right'});}
 f(doc,8,false,muted);doc.text('Green: assigned + net confirmed    Grey: excluded    Amber: pending / incomplete',148,247);
 doc.text('Tags not printed (footprint too small): '+tags.filter(t=>!t.drawn).length+'; all occurrences listed in schedule.',148,252);
 doc.text('Wall/opening schematic from current shell; legacy room labels omitted.',148,257);
}
function table(doc,headers,widths,rows){
 let x=16,y=45;doc.setFillColor(...ink);doc.rect(x,y,widths.reduce((a,b)=>a+b,0),10,'F');
 f(doc,8,true,[255,255,255]);let xx=x;headers.forEach((h,i)=>{put(doc,h,xx+2,y+6,widths[i]-4);xx+=widths[i];});y+=10;
 rows.forEach((row,j)=>{
  if(j%2===0){doc.setFillColor(240,245,244);doc.rect(x,y,widths.reduce((a,b)=>a+b,0),11,'F');}
  f(doc,9);xx=x;row.forEach((v,i)=>{put(doc,val(v),xx+2,y+6.7,widths[i]-4);xx+=widths[i];});y+=11;
 });
}
const chunks=(arr,n=17)=>Array.from({length:Math.ceil(arr.length/n)},(_,i)=>arr.slice(i*n,(i+1)*n));
export function buildCoordinationDocument(JsPDF,p,d=prepareCoordinationDrawing(p)){
 const r=d.report;
 const occurrence=r.spaces.map(s=>[s.tag,s.code,s.name,s.roomName??'Unassigned',s.decision,s.footprintArea,s.netFloorArea,d.tags.find(t=>t.id===s.id).drawn?'Printed':'Not printed']);
 const programme=r.rows.map(s=>[s.name,s.plannedCount,s.mappedCount,s.countDelta,s.plannedArea,s.knownNetArea,s.areaCovered+'/'+s.mappedCount,s.areaDelta,s.dataSheet.state,s.dataSheet.open===null?'Unknown':[s.dataSheet.open,s.dataSheet.required,s.dataSheet.reviewRequired].join('/')]);
 const change=(s,kind)=>{const a=s.before,b=s.after;return [kind,s.kind,a?.code??a?.name??'-',b?.code??b?.name??'-',a?.footprintArea??a?.plannedArea??null,b?.footprintArea??b?.plannedArea??null,a?.netFloorArea??a?.knownNetArea??null,b?.netFloorArea??b?.knownNetArea??null,s.fields.join(', ')||'-'];};
 const changes=r.revision?[...r.revision.spaces.map(s=>change(s,'Occurrence')),...r.revision.rooms.map(s=>change(s,'Programme'))]:[];
 const pages=[{title:'Coordinated vector space plan',draw:doc=>planPage(doc,d)},
  ...chunks(occurrence).map(rows=>({title:'Occurrence schedule | tag references',draw:doc=>table(doc,['Tag','Code','Space name','Programme type','Decision','Footprint m2','Net m2','Plan tag'],[23,35,82,73,43,42,42,48],rows)})),
  ...chunks(programme.length?programme:[['No room types',null,null,null,null,null,'-',null,'missing','Unknown']]).map(rows=>({title:'Programme comparison | planning targets vs authored concept',draw:doc=>table(doc,['Room type','Target nr','Mapped nr','Delta nr','Target m2','Known net m2','Coverage','Delta m2','Data sheet','Open/req/review'],[78,27,27,25,34,37,29,31,47,50],rows)})),
  ...chunks(r.revision&&!changes.length?[['No changes','-','-','-',null,null,null,null,'-']]:changes).map(rows=>({title:'Revision differences | baseline '+r.revision.label,draw:doc=>table(doc,['Kind','Change','Before','After','Before area','After area','Before net','After net','Changed fields'],[34,30,57,57,34,34,34,34,74],rows)}))];
 if(pages.length>32)throw Error('Coordination PDF page budget exceeded.');
 const doc=new JsPDF({unit:'mm',format:[420,297],orientation:'landscape',compress:true,precision:5});
 doc.setProperties({title:pdfText(p.projectName||'ArchiStudio space coordination'),subject:'Reviewed concept space coordination',creator:'ArchiStudio'});
 pages.forEach((pg,i)=>{if(i)doc.addPage([420,297],'landscape');frame(doc,p,r,pg.title,i+1,pages.length);pg.draw(doc);
  if(i){f(doc,8,false,muted);put(doc,pg.title.startsWith('Revision differences')?'Occurrence area = geometric footprint; programme area = planned target. Net = known concept net area/subtotal. Full before/after values in JSON.':'Unknown = unconfirmed / unavailable. Count and area deltas require current scope and applicable evidence. Full text and evidence in JSON/CSV.',16,258,388);}
 });
 return {doc,pages:pages.length,report:r,placement:d.placement,tags:d.tags};
}
export async function buildCoordinationPDF(p){const d=prepareCoordinationDrawing(p),title={projectName:p.projectName};const J=await loadJsPDF(),out=buildCoordinationDocument(J,title,d);return {...out,blob:out.doc.output('blob')};}
