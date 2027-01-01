import {SHEET_LIMITS,sheetMetrics,viewLayouts,imageFit,planPlacement,pdfText,parseRevisions} from './sheet-model.js';
import {TECHNICAL_LIMIT,technicalPlacement} from './technical-drawings.js';
import {FINISHES} from './ifc-render-studio.js';
import {loadJsPDF} from './revisions.js';

const INK=[29,39,45],MUTED=[78,94,100],RULE=[195,206,207],ACCENT=[26,92,91];
const rgb=hex=>[hex>>16&255,hex>>8&255,hex&255];
export function prepareSheets(config,{plan,views,schedule,technical=[],planBinding=null}){
  const metrics=sheetMetrics(config.format,config.orientation),b=metrics.content,pages=[];
  if(!Array.isArray(technical)||technical.length>TECHNICAL_LIMIT)throw Error('Technical drawing page limit exceeded.');
  if(plan&&technical.length&&planBinding!==null&&technical.some(d=>d.binding!==planBinding))throw Error('Plan and technical views must have matching source snapshots.');
  let sectionCount=0;
  const refs=technical.map(d=>d.kind==='section'?'S'+String(++sectionCount).padStart(2,'0'):null);
  if(plan){
    const sections=technical.map((d,i)=>({d,ref:refs[i]})).filter(({d,ref})=>ref&&planBinding!==null&&d.binding===planBinding&&d.cut>=plan.bounds.min[d.axis==='X'?0:1]&&d.cut<=plan.bounds.max[d.axis==='X'?0:1]);
    // Leave room for the section reference markers only when the bound plan has them.
    const inset=sections.length?15:8;
    const box=sections.length?{x:b.x+inset,y:b.y+inset,w:b.w-2*inset,h:b.h-24-inset*2}:{x:b.x+8,y:b.y+7,w:b.w-16,h:b.h-31};
    pages.push({kind:'plan',title:'Concept floor plan',plan,box,sections,placement:planPlacement(plan,box,config.planScale)});
  }
  let hatchBudget=0;
  for(const [i,drawing] of technical.entries()){
    const box={x:b.x+25,y:b.y+16,w:b.w-48,h:b.h-55};
    const placement=technicalPlacement(drawing,box,config.planScale);
    if(drawing.kind==='section')for(const f of drawing.faces)if(['wall','floor','ceiling'].includes(f.role))hatchBudget+=Math.ceil(((f.u1-f.u0)+(f.z1-f.z0))*placement.factor/2.2)+1;
    if(hatchBudget>80000)throw Error('Technical drawing hatch budget exceeded. Use a smaller scale or fewer sections.');
    pages.push({kind:'technical',title:refs[i]?refs[i]+' | '+drawing.title:drawing.title,drawing,box,placement});
  }
  for(const cards of viewLayouts(b,views,config.template))pages.push({kind:'views',title:'Architectural views',cards});
  if(schedule){
    const capacity=Math.max(1,Math.floor((b.h-29)/15));
    for(let i=0;i<schedule.rows.length;i+=capacity)pages.push({kind:'schedule',title:'Published IFC schedule',schedule,rows:schedule.rows.slice(i,i+capacity),start:i});
  }
  const revisions=parseRevisions(config.revisionLog);
  if(revisions.length)pages.push({kind:'revisions',title:'Revision register',revisions});
  if(!pages.length||(!plan&&!views.length&&!schedule&&!technical.length))throw Error('Add a plan, technical drawing, captured view or IFC schedule before exporting.');
  if(pages.length>SHEET_LIMITS.pages)throw Error('Sheet page budget exceeded; use a larger format or more compact view layout.');
  return {metrics,pages};
}
function fittedText(doc,text,width){
  let s=pdfText(text,240);
  if(doc.getTextWidth(s)<=width)return s;
  while(s.length&&doc.getTextWidth(s+'...')>width)s=s.slice(0,-1);
  return s+'...';
}
function put(doc,text,x,y,width,options={}){
  doc.text(fittedText(doc,text,width),x,y,options);
}
function clippedLines(doc,text,width,max=2){
  const lines=doc.splitTextToSize(pdfText(text,240),width);
  if(lines.length>max){lines.length=max;lines[max-1]=fittedText(doc,lines[max-1]+'...',width);}
  return lines;
}
function font(doc,size,bold=false,color=INK){
  doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(...color);
}
function pageFrame(doc,m,config,page,index,count){
  const {w,h,m:margin,content}=m;
  doc.setDrawColor(...RULE);doc.setLineWidth(.25);doc.rect(margin,margin,w-margin*2,h-margin*2);
  doc.setFillColor(...ACCENT);doc.rect(margin,margin,3,19,'F');
  font(doc,w>=420?20:16,true);put(doc,config.project||'Untitled project',margin+7,margin+7,w-2*margin-14);
  font(doc,10,true,ACCENT);put(doc,page.title.toUpperCase(),margin+7,margin+14,w-2*margin-14);
  font(doc,8,false,MUTED);put(doc,config.subtitle||'Architectural presentation',margin+7,margin+19,w-2*margin-14);
  doc.setDrawColor(...RULE);doc.line(margin,content.y-2,w-margin,content.y-2);
  const fy=h-margin-22;
  doc.line(margin,fy,w-margin,fy);
  const width=w-margin*2,first=width*.44,second=width*.32;
  doc.line(margin+first,fy,margin+first,h-margin);
  doc.line(margin+first+second,fy,margin+first+second,h-margin);
  font(doc,7,true,MUTED);doc.text('DRAWING REFERENCE / REVISION',margin+4,fy+5);
  doc.text('PREPARED BY / ISSUE DATE',margin+first+3,fy+5);
  doc.text('FORMAT / SHEET',margin+first+second+3,fy+5);
  font(doc,10,true);put(doc,`${config.drawing||'AS'}-${String(index+1).padStart(2,'0')} / ${config.revision||'-'}`,margin+4,fy+11,first-7);
  font(doc,9);put(doc,config.author||'Not supplied',margin+first+3,fy+11,second-6);
  put(doc,`${config.format} / ${index+1} of ${count}`,margin+first+second+3,fy+11,width-first-second-6);
  font(doc,8,false,MUTED);put(doc,config.status||'Concept / for review',margin+4,fy+17,first-7);
  put(doc,config.date||'Not supplied',margin+first+3,fy+17,second-6);
  put(doc,['plan','technical'].includes(page.kind)?page.placement.scaleLabel:'NTS / not for construction',margin+first+second+3,fy+17,width-first-second-6);
}
function drawPlan(doc,page,m){
  const {plan,box,placement:p}=page,b=m.content;
  const point=xy=>[p.x+(xy[0]-plan.bounds.min[0])*p.factor,p.y+(xy[1]-plan.bounds.min[1])*p.factor];
  doc.setFillColor(42,52,57);doc.setDrawColor(42,52,57);doc.setLineWidth(.12);
  for(const polygon of plan.segments){
    const points=polygon.map(point),[x,y]=points[0];
    doc.lines(points.slice(1).map((v,i)=>[v[0]-points[i][0],v[1]-points[i][1]]),x,y,[1,1],'F',true);
  }
  for(const opening of plan.openings){
    doc.setDrawColor(...(opening.kind==='window'?ACCENT:MUTED));doc.setLineWidth(.24);
    doc.setLineDashPattern(opening.kind==='door'?[1,.7]:[],0);
    for(const line of opening.lines){const a=point(line[0]),c=point(line[1]);doc.line(...a,...c);}
  }
  doc.setLineDashPattern([],0);
  font(doc,7,false,INK);
  for(const label of plan.labels){
    const [x,y]=point([label.x,label.y]),width=Math.max(1,Math.min(55,(x-b.x-2)*2,(b.x+b.w-x-2)*2));
    if(width>8)put(doc,label.name,x,Math.max(box.y+2,Math.min(box.y+box.h-1,y)),width,{align:'center'});
  }
  // Matching source only: exact section-plane references on the editable plan.
  for(const {d,ref} of page.sections??[]){
    const axis=d.axis==='X'?0:1,other=1-axis,a=[0,0],c=[0,0];a[axis]=c[axis]=d.cut;a[other]=plan.bounds.min[other];c[other]=plan.bounds.max[other];
    const start=point(a),end=point(c);const ext=(v,sign)=>{const out=[...v];out[other]+=sign*3.5;return out;};
    const s=ext(start,-1),e=ext(end,1),sign=d.direction.startsWith('min')?1:-1;
    doc.setDrawColor(...ACCENT);doc.setLineWidth(.23);doc.setLineDashPattern([2,1,0.5,1],0);doc.line(...s,...e);doc.setLineDashPattern([],0);
    for(const v of [s,e]){
      const tip=[...v];tip[axis]+=sign*3;doc.line(...v,...tip);
      const h1=[...tip],h2=[...tip];h1[axis]-=sign*1.4;h2[axis]-=sign*1.4;h1[other]-=.9;h2[other]+=.9;doc.line(...tip,...h1);doc.line(...tip,...h2);
      const label=[...v];label[other]+=v===s?-1.8:3.2;font(doc,7,true,ACCENT);doc.text(ref,...label,{align:'center'});
    }
  }
  const foot=b.y+b.h-18;
  font(doc,9,true);put(doc,`Source: ${plan.source}  |  ${plan.wallCount} walls / ${plan.doorCount} doors / ${plan.windowCount} windows`,b.x,foot,b.w);
  font(doc,7,false,MUTED);
  put(doc,page.sections?.length?'Section refs show exact cut plane and viewing direction. Wall fill, door gap and window line are schematic.':'Filled walls; dashed door opening; double line window opening. No inferred swings, underlay or services.',b.x,foot+5,b.w);
  const note=plan.provisional?'Assumed source units; fit only.':'Model dimensions only. Verify dimensions on site; not for construction.';
  put(doc,`${note} ${plan.omittedLabels?plan.omittedLabels+' outside/invalid room labels omitted.':''}`,b.x,foot+9,b.w);
  if(p.barMeters){
    const bar=p.barMeters*p.factor,x=b.x,y=foot+15;
    doc.setFillColor(...INK);doc.rect(x,y-2,bar/2,2,'F');doc.setDrawColor(...INK);doc.rect(x+bar/2,y-2,bar/2,2);
    font(doc,7);doc.text('0',x,y+3);doc.text(`${p.barMeters} m`,x+bar,y+3,{align:'right'});
  }else{font(doc,7);doc.text('NTS - do not scale',b.x,foot+15);}
  if(plan.northDeg!==null){
    const x=b.x+b.w-9,y=foot+14,r=4,t=plan.northDeg*Math.PI/180;
    const dx=Math.sin(t),dy=-Math.cos(t);doc.setDrawColor(...ACCENT);doc.setLineWidth(.35);
    doc.line(x-dx*r,y-dy*r,x+dx*r,y+dy*r);
    doc.line(x+dx*r,y+dy*r,x+dx*r-dx*2-dy*1.3,y+dy*r-dy*2+dx*1.3);
    doc.line(x+dx*r,y+dy*r,x+dx*r-dx*2+dy*1.3,y+dy*r-dy*2-dx*1.3);
    font(doc,7,true,ACCENT);doc.text('N',x,y-6,{align:'center'});
  }else{font(doc,7,false,MUTED);doc.text('North not confirmed',b.x+b.w,foot+15,{align:'right'});}
}
async function drawViews(doc,page){
  for(const {slot:s,view:v} of page.cards){
    const names=(v.finishes||[]).filter(k=>Object.hasOwn(FINISHES,k)),palette=names.length?5:0;
    const captionH=19+palette,imageBox={x:s.x+1,y:s.y+1,w:s.w-2,h:s.h-captionH-2};
    const fit=imageFit(v.width,v.height,imageBox);
    doc.setFillColor(246,247,246);doc.rect(imageBox.x,imageBox.y,imageBox.w,imageBox.h,'F');
    doc.addImage(new Uint8Array(await v.blob.arrayBuffer()),'PNG',fit.x,fit.y,fit.w,fit.h,undefined,'FAST');
    doc.setDrawColor(...RULE);doc.setLineWidth(.2);doc.rect(s.x,s.y,s.w,s.h);
    let y=s.y+s.h-captionH+3;
    font(doc,9,true);put(doc,v.title,s.x+3,y,s.w-6);y+=4;
    font(doc,7,false,MUTED);put(doc,`NTS | ${v.source}`,s.x+3,y,s.w-6);y+=3.4;
    for(const line of clippedLines(doc,v.detail,s.w-6,2)){doc.text(line,s.x+3,y);y+=3.1;}
    if(names.length){
      let x=s.x+3;y=s.y+s.h-3;
      for(const name of names){
        font(doc,6,false,MUTED);const text=pdfText(name),w=doc.getTextWidth(text)+7;
        if(x+w>s.x+s.w-2)break;
        doc.setFillColor(...rgb(FINISHES[name].color));doc.rect(x,y-2.6,3,3,'F');doc.text(text,x+4,y);x+=w;
      }
    }
  }
}
function drawSchedule(doc,page,m){
  const b=m.content,s=page.schedule;let y=b.y+4;
  font(doc,9,true);put(doc,`Source: ${s.source}`,b.x,y,b.w);y+=4;
  font(doc,7,false,MUTED);put(doc,`Scope: ${s.scope}`,b.x,y,b.w);y+=4;
  put(doc,`${s.covered}/${s.elements} visible elements have published occurrence quantities. ${s.unresolved} unresolved; ${s.typeExcluded} type entries excluded; ${s.unsupported} unsupported.`,b.x,y,b.w);y+=4;
  put(doc,'Whole-element published data; groups are not additive. Not a certified bill of quantities.',b.x,y,b.w);y+=5;
  const widths=[b.w*.27,b.w*.31,b.w*.17,b.w*.25],head=['STOREY / CLASS','QUANTITY / SET','VALUE / COVERAGE','STATUS'];
  doc.setFillColor(...ACCENT);doc.rect(b.x,y,b.w,6,'F');font(doc,7,true,[255,255,255]);let x=b.x;
  head.forEach((v,i)=>{put(doc,v,x+2,y+4,widths[i]-4);x+=widths[i];});y+=6;
  for(const [idx,r] of page.rows.entries()){
    if(idx%2===0){doc.setFillColor(244,247,246);doc.rect(b.x,y,b.w,15,'F');}
    const cols=[[`${r.storey}${r.storeyId==null?'':` (#${r.storeyId})`}`,r.type],[r.quantity,r.set,r.method||''],[r.value,r.coverage],[r.status]];
    x=b.x;font(doc,7,false,INK);
    for(let i=0;i<cols.length;i++){
      let lineY=y+3.5;
      for(const entry of cols[i].filter(Boolean)){
        const max=i===3?3:1;
        for(const line of clippedLines(doc,entry,widths[i]-4,max)){doc.text(line,x+2,lineY);lineY+=3.3;}
      }
      x+=widths[i];
    }
    y+=15;
  }
  font(doc,7,false,MUTED);put(doc,`Summary rows ${page.start+1}-${page.start+page.rows.length} of ${s.rows.length}${s.omitted?` | ${s.omitted} omitted by sheet budget; use IFC CSV for full occurrence data.`:''}`,b.x,b.y+b.h-2,b.w);
}
function drawRevisions(doc,page,m){
  const b=m.content;let y=b.y;
  const w1=b.w*.16,w2=b.w*.2,w3=b.w-w1-w2;
  doc.setFillColor(...ACCENT);doc.rect(b.x,y,b.w,7,'F');font(doc,8,true,[255,255,255]);
  doc.text('REV',b.x+3,y+5);doc.text('DATE',b.x+w1+3,y+5);doc.text('DESCRIPTION',b.x+w1+w2+3,y+5);y+=7;
  for(const [i,[rev,date,desc]] of page.revisions.entries()){
    if(i%2===0){doc.setFillColor(244,247,246);doc.rect(b.x,y,b.w,10,'F');}
    font(doc,8);put(doc,rev,b.x+3,y+4,w1-6);put(doc,date,b.x+w1+3,y+4,w2-6);
    for(const [j,line] of clippedLines(doc,desc,w3-6,2).entries())doc.text(line,b.x+w1+w2+3,y+4+j*3.2);
    y+=10;
  }
}

const TECH_COLORS={wall:[249,248,243],floor:[223,225,224],ceiling:[229,231,229],frame:[91,107,111],glazing:[208,230,234]};
const TECH_WEIGHT={outline:.35,seam:.18,detail:.13,cut:.5};
const mmLabel=m=>Math.round(m*1000).toLocaleString('en-ZA').replace(/[^0-9-]/g,' ')+' mm';
function hatchRect(doc,x,y,w,h){
 // Paper-space 45-degree hatch; clip every segment analytically to its actual cut face.
 const gap=2.2,lo=x+y,hi=x+w+y+h;doc.setDrawColor(144,154,153);doc.setLineWidth(.10);
 for(let k=Math.ceil(lo/gap)*gap;k<hi-1e-6;k+=gap){
  const a=Math.max(x,k-y-h),b=Math.min(x+w,k-y);
  if(b-a>.025)doc.line(a,k-a,b,k-b);
 }
}
async function drawTechnical(doc,page,m){
 const {drawing:d,placement:p}=page,b=m.content,{min,max}=d.bounds;
 const xy=([u,z])=>[p.x+(u-min[0])*p.factor,p.y+(max[1]-z)*p.factor];
 const w=(max[0]-min[0])*p.factor,h=(max[1]-min[1])*p.factor;
 font(doc,9,true,ACCENT);put(doc,d.kind==='section'?'CUT-ONLY SECTION | '+d.viewLabel:'VISIBLE ORTHOGRAPHIC ELEVATION | '+d.viewLabel,b.x+5,b.y+6,b.w-10);
 font(doc,8,false,MUTED);put(doc,'Horizontal axis '+d.horizontal+'  |  Vertical axis +Z  |  Model metres, not compass bearings',b.x+5,b.y+11,b.w-10);
 for(const f of d.faces){
  const [x,y]=xy([f.u0,f.z1]),fw=(f.u1-f.u0)*p.factor,fh=(f.z1-f.z0)*p.factor;
  doc.setFillColor(...TECH_COLORS[f.role]);doc.rect(x,y,fw,fh,'F');
 }
 if(d.kind==='section')for(const f of d.faces){
  if(!['wall','floor','ceiling'].includes(f.role))continue;
  const [x,y]=xy([f.u0,f.z1]);hatchRect(doc,x,y,(f.u1-f.u0)*p.factor,(f.z1-f.z0)*p.factor);
 }
 doc.setDrawColor(...INK);doc.setLineDashPattern([],0);
 for(const e of d.edges){doc.setLineWidth(TECH_WEIGHT[e.type]);doc.line(...xy(e.a),...xy(e.b));}
 // Measured overall dimensions tied to extrema. No automatic building/grid inference.
 const x=p.x,y=p.y+h,dy=y+10,dx=x+w+10,top=p.y;
 doc.setDrawColor(...MUTED);doc.setLineWidth(.16);
 doc.line(x,y+1,x,dy+2);doc.line(x+w,y+1,x+w,dy+2);doc.line(x,dy,x+w,dy);
 doc.line(x-1.3,dy+1.3,x+1.3,dy-1.3);doc.line(x+w-1.3,dy+1.3,x+w+1.3,dy-1.3);
 font(doc,8,true);doc.text(mmLabel(max[0]-min[0]),x+w/2,dy-2,{align:'center'});
 doc.line(x+w+1,top,dx+2,top);doc.line(x+w+1,y,dx+2,y);doc.line(dx,top,dx,y);
 doc.line(dx-1.3,top+1.3,dx+1.3,top-1.3);doc.line(dx-1.3,y+1.3,dx+1.3,y-1.3);
 doc.text(mmLabel(max[1]-min[1]),dx+3,top+h/2,{align:'center',angle:90});
 if(min[1]<=0&&max[1]>=0){const [,datum]=xy([min[0],0]);doc.setLineWidth(.18);doc.line(x-6,datum,x-1,datum);doc.line(x-3,datum-2,x-1,datum);font(doc,7,false,MUTED);doc.text('0.000',x-7,datum+1,{align:'right'});}
 // Reserve a fixed paper-space information strip clear of the drawing / dimensions.
 const foot=b.y+b.h-29,tx=b.x+5;
 doc.setDrawColor(...RULE);doc.setLineWidth(.15);doc.line(tx,foot-2,b.x+b.w-5,foot-2);
 font(doc,8,true);put(doc,'Source: '+d.source+' | '+d.parts+' shell prisms | '+p.scaleLabel,tx,foot+3,b.w-10);
 font(doc,7,false,MUTED);
 let checksum='Exact source binding checked in studio';
 if(globalThis.crypto?.subtle){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(d.binding));checksum='Source SHA-256: '+Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('').slice(0,16);}
 put(doc,checksum+' | wall height '+mmLabel(d.wallHeight),tx,foot+7,b.w-10);
 put(doc,d.kind==='section'?'Hatched solids are cut; no geometry projected behind the plane.':'Opaque visible surfaces; glass shown as a schematic opaque panel.',tx,foot+11,b.w-10);
 put(doc,'Concept shell only: no structural detail, terrain, furniture, native IFC or construction approval.',tx,foot+15,b.w-10);
 if(p.barMeters){const length=p.barMeters*p.factor,by=foot+21;
  for(let i=0;i<4;i++){doc.setFillColor(...(i%2? [255,255,255]:INK));doc.setDrawColor(...INK);doc.setLineWidth(.15);doc.rect(tx+i*length/4,by,length/4,1.8,'FD');}
  font(doc,7);doc.text('0',tx,by+5);doc.text(String(p.barMeters)+' m',tx+length,by+5,{align:'right'});
  font(doc,7,false,MUTED);put(doc,'Actual size / 100% print',tx+length+6,by+2,b.w-length-16);
 }else{font(doc,8,true,MUTED);put(doc,'Fit - NOT TO SCALE / dimensions are source model values only',tx,foot+23,b.w-10);}
}

export async function buildSheetDocument(JsPDF,config,assets){
  const {metrics,pages}=prepareSheets(config,assets);
  const doc=new JsPDF({unit:'mm',format:[metrics.w,metrics.h],orientation:config.orientation,compress:true,precision:5});
  doc.setProperties({title:pdfText(config.project||'ArchiStudio presentation'),subject:'Architectural presentation - concept / review',creator:'ArchiStudio'});
  for(const [i,page] of pages.entries()){
    if(i)doc.addPage([metrics.w,metrics.h],config.orientation);
    pageFrame(doc,metrics,config,page,i,pages.length);
    if(page.kind==='plan')drawPlan(doc,page,metrics);
    else if(page.kind==='technical')await drawTechnical(doc,page,metrics);
    else if(page.kind==='views')await drawViews(doc,page);
    else if(page.kind==='schedule')drawSchedule(doc,page,metrics);
    else drawRevisions(doc,page,metrics);
  }
  return {doc,pages:pages.length};
}
export async function buildSheetPDF(config,assets){
  const JsPDF=await loadJsPDF(),{doc,pages}=await buildSheetDocument(JsPDF,config,assets);
  return {blob:doc.output('blob'),pages};
}
