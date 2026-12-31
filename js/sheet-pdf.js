import {SHEET_LIMITS,sheetMetrics,viewLayouts,imageFit,planPlacement,pdfText,parseRevisions} from './sheet-model.js';
import {FINISHES} from './ifc-render-studio.js';
import {loadJsPDF} from './revisions.js';

const INK=[29,39,45],MUTED=[78,94,100],RULE=[195,206,207],ACCENT=[26,92,91];
const rgb=hex=>[hex>>16&255,hex>>8&255,hex&255];
export function prepareSheets(config,{plan,views,schedule}){
  const metrics=sheetMetrics(config.format,config.orientation),b=metrics.content,pages=[];
  if(plan){
    const box={x:b.x+8,y:b.y+7,w:b.w-16,h:b.h-31};
    pages.push({kind:'plan',title:'Concept floor plan',plan,box,placement:planPlacement(plan,box,config.planScale)});
  }
  for(const cards of viewLayouts(b,views,config.template))pages.push({kind:'views',title:'Architectural views',cards});
  if(schedule){
    const capacity=Math.max(1,Math.floor((b.h-29)/15));
    for(let i=0;i<schedule.rows.length;i+=capacity)pages.push({kind:'schedule',title:'Published IFC schedule',schedule,rows:schedule.rows.slice(i,i+capacity),start:i});
  }
  const revisions=parseRevisions(config.revisionLog);
  if(revisions.length)pages.push({kind:'revisions',title:'Revision register',revisions});
  if(!pages.length||(!plan&&!views.length&&!schedule))throw Error('Add a plan, captured view or IFC schedule before exporting.');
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
  put(doc,page.kind==='plan'?page.placement.scaleLabel:'NTS / not for construction',margin+first+second+3,fy+17,width-first-second-6);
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
  const foot=b.y+b.h-18;
  font(doc,9,true);put(doc,`Source: ${plan.source}  |  ${plan.wallCount} walls / ${plan.doorCount} doors / ${plan.windowCount} windows`,b.x,foot,b.w);
  font(doc,7,false,MUTED);
  put(doc,'Filled walls; dashed door opening; double line window opening. No inferred swings, underlay or services.',b.x,foot+5,b.w);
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
export async function buildSheetDocument(JsPDF,config,assets){
  const {metrics,pages}=prepareSheets(config,assets);
  const doc=new JsPDF({unit:'mm',format:[metrics.w,metrics.h],orientation:config.orientation,compress:true,precision:5});
  doc.setProperties({title:pdfText(config.project||'ArchiStudio presentation'),subject:'Architectural presentation - concept / review',creator:'ArchiStudio'});
  for(const [i,page] of pages.entries()){
    if(i)doc.addPage([metrics.w,metrics.h],config.orientation);
    pageFrame(doc,metrics,config,page,i,pages.length);
    if(page.kind==='plan')drawPlan(doc,page,metrics);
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
