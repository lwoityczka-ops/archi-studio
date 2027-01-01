// Physical sheet dimensions in millimetres, independent of viewport pixels.
export const SHEET_SIZES=Object.freeze({A1:[594,841],A2:[420,594],A3:[297,420],A4:[210,297]});
export const SHEET_LIMITS=Object.freeze({views:8,viewPixels:3686400,viewBytes:8*1024*1024,totalBytes:32*1024*1024,walls:2500,openings:5000,rooms:300,summaryRows:120,revisions:12,pages:32});
export const SHEET_TEMPLATES=Object.freeze({client:'Client presentation',portfolio:'Portfolio gallery',review:'Design review'});
const finite=Number.isFinite;
export const tidy=(x,max=120)=>String(x??'').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,max);
// Standard PDF Helvetica is used: ensure bounded, predictable WinAnsi-compatible text.
export const pdfText=(x,max=160)=>tidy(x,max).normalize('NFC').replace(/[–—]/g,'-').replace(/[^\x20-\x7e\xa0-\xff]/gu,'?');
export function pageSize(format,orientation){
  if(!Object.hasOwn(SHEET_SIZES,format)||!['landscape','portrait'].includes(orientation))throw Error('Choose a supported sheet format and orientation.');
  const [w,h]=SHEET_SIZES[format];return orientation==='landscape'?[h,w]:[w,h];
}
export function sheetMetrics(format,orientation){
  const [w,h]=pageSize(format,orientation),m=w>=420?12:9,header=24,footer=24;
  return {w,h,m,header,footer,content:{x:m,y:m+header,w:w-m*2,h:h-m*2-header-footer}};
}
export function imageFit(width,height,box){
  if(!finite(width)||!finite(height)||width<=0||height<=0||box.w<=0||box.h<=0)throw Error('Invalid image or view slot.');
  const scale=Math.min(box.w/width,box.h/height),w=width*scale,h=height*scale;
  return {x:box.x+(box.w-w)/2,y:box.y+(box.h-h)/2,w,h};
}
function cells(box,cols,rows,gap=5){
  const w=(box.w-gap*(cols-1))/cols,h=(box.h-gap*(rows-1))/rows;
  return Array.from({length:cols*rows},(_,i)=>({x:box.x+(i%cols)*(w+gap),y:box.y+Math.floor(i/cols)*(h+gap),w,h}));
}
export function viewLayouts(box,views,template){
  if(!Object.hasOwn(SHEET_TEMPLATES,template))throw Error('Choose a layout.');
  const pages=[];let i=0;
  if(template==='client'&&views.length){
    const n=Math.min(3,views.length);
    const slots=n===1?[box]:n===2?cells(box,box.w>=box.h?2:1,box.w>=box.h?1:2):[
      {x:box.x,y:box.y,w:box.w,h:box.h*.57},
      ...cells({x:box.x,y:box.y+box.h*.57+5,w:box.w,h:box.h*.43-5},2,1)
    ];
    pages.push(slots.map((slot,j)=>({slot,view:views[j]})));i=n;
  }
  for(;i<views.length;){
    const cap=template==='review'?1:template==='portfolio'?4:2,n=Math.min(cap,views.length-i);
    const cols=n===1?1:n===2&&box.w>=box.h?2:n>=3?2:1,rows=Math.ceil(n/cols);
    pages.push(cells(box,cols,rows).slice(0,n).map((slot,j)=>({slot,view:views[i+j]})));i+=n;
  }
  return pages;
}
export function parseRevisions(value){
  const lines=String(value??'').split(/\r?\n/).filter(s=>s.trim());
  if(lines.length>SHEET_LIMITS.revisions)throw Error('Use at most 12 revision entries.');
  return lines.map((line,i)=>{
    const fields=line.split('|').map(s=>s.trim());
    if(fields.length!==3||fields.some(s=>!s)||fields[0].length>16||fields[1].length>24||fields[2].length>140)throw Error(`Revision line ${i+1}: use Rev | Date | Description (max 16 / 24 / 140 characters).`);
    return fields.map(s=>tidy(s,140));
  });
}
export function snapshotPlan(p){
  const walls=p.walls||[],doors=p.doors||[],windows=p.windows||[],rooms=p.rooms||[],thickness=p.wallThickness;
  if(!walls.length)throw Error('Draw or import editable walls first.');
  if(walls.length>SHEET_LIMITS.walls||doors.length+windows.length>SHEET_LIMITS.openings||rooms.length>SHEET_LIMITS.rooms)throw Error('Plan exceeds sheet geometry limits; use a smaller project.');
  if(!finite(thickness)||thickness<=0||thickness>10)throw Error('Invalid model wall thickness.');
  const byId=new Map(),segments=[],openings=[],min=[Infinity,Infinity],max=[-Infinity,-Infinity];
  const include=point=>{for(let i=0;i<2;i++){min[i]=Math.min(min[i],point[i]);max[i]=Math.max(max[i],point[i]);}};
  for(const w of walls){
    const pos=[w.x1,w.y1,w.x2,w.y2];
    if(!pos.every(n=>finite(n)&&Math.abs(n)<=1e6)||byId.has(w.id)||w.id==null)throw Error('Invalid or duplicate wall; correct the model first.');
    const len=Math.hypot(w.x2-w.x1,w.y2-w.y1);if(len<.001)throw Error('A wall is shorter than 1 mm.');
    const d=[(w.x2-w.x1)/len,(w.y2-w.y1)/len],n=[-d[1],d[0]],origin=[w.x1,w.y1];
    const point=(t,offset)=>[origin[0]+d[0]*t+n[0]*offset,origin[1]+d[1]*t+n[1]*offset];
    for(const a of [0,len])for(const b of [-thickness/2,thickness/2])include(point(a,b));
    byId.set(w.id,{len,point,intervals:[]});
  }
  for(const [kind,list] of [['door',doors],['window',windows]])for(const o of list){
    const wall=byId.get(o.wallId);
    if(!wall||!finite(o.t)||!finite(o.width)||o.width<=0)throw Error('Invalid opening; correct the model first.');
    const a=o.t*wall.len-o.width/2,b=o.t*wall.len+o.width/2;
    if(a<-.00001||b>wall.len+.00001)throw Error('An opening extends beyond its host wall.');
    wall.intervals.push({a:Math.max(0,a),b:Math.min(wall.len,b),kind});
  }
  for(const {len,point,intervals} of byId.values()){
    intervals.sort((a,b)=>a.a-b.a);let end=0;
    const segment=(a,b)=>{if(b-a>1e-7)segments.push([point(a,-thickness/2),point(b,-thickness/2),point(b,thickness/2),point(a,thickness/2)]);};
    for(const o of intervals){
      if(o.a<end-.00001)throw Error('Overlapping host-wall openings; correct the model first.');
      segment(end,o.a);
      const offsets=o.kind==='window'?[-thickness*.22,thickness*.22]:[0];
      openings.push({kind:o.kind,lines:offsets.map(t=>[point(o.a,t),point(o.b,t)])});
      end=Math.max(end,o.b);
    }
    segment(end,len);
  }
  const labels=rooms.filter(r=>finite(r.x)&&finite(r.y)&&r.x>=min[0]&&r.x<=max[0]&&r.y>=min[1]&&r.y<=max[1]).map(r=>({x:r.x,y:r.y,name:tidy(r.name,70)||'Room'}));
  // Plan images and unitless/assumed DXF data are not verified metric source.
  const provisional=!!((p.planImage&&!(finite(p.imgMetersPerPixel)&&p.imgMetersPerPixel>0))||p.importMeta?.unitAssumed);
  return {source:tidy(p.projectName,90)||'Editable concept project',segments,openings,labels,omittedLabels:rooms.length-labels.length,bounds:{min,max},wallCount:walls.length,doorCount:doors.length,windowCount:windows.length,provisional,northDeg:p.northConfirmed&&finite(p.northDeg)?p.northDeg:null};
}
export function planPlacement(plan,box,scale){
  const span=plan.bounds.max.map((n,i)=>n-plan.bounds.min[i]);
  const fit=Math.min(box.w/span[0],box.h/span[1]);
  if(!finite(fit)||fit<=0)throw Error('Invalid plan extent.');
  const fixed=scale!=='fit';
  if(fixed&&![50,100,200].includes(Number(scale)))throw Error('Choose a supported plan scale.');
  if(fixed&&plan.provisional)throw Error('Source scale was assumed. Use Fit (NTS) or calibrate/confirm the source and recapture.');
  const factor=fixed?1000/Number(scale):fit;
  if(factor>fit+1e-7)throw Error(`Plan does not fit at 1:${scale}. Choose a larger sheet or smaller scale.`);
  const x=box.x+(box.w-span[0]*factor)/2,y=box.y+(box.h-span[1]*factor)/2;
  const barMeters=fixed?[10,5,2,1,.5].find(v=>v*factor<=box.w*.30):null;
  return {factor,x,y,scaleLabel:fixed?`1:${scale} at 100% print`:'Fit - NTS',barMeters:barMeters||null};
}
// Store a bounded compact summary, not the potentially huge original occurrence rows.
export function snapshotSchedule(schedule,source,scope){
  if(!schedule||!schedule.elements)throw Error('No visible source quantity schedule is available.');
  const limit=SHEET_LIMITS.summaryRows,countRows=schedule.counts.slice(0,limit),totalRows=schedule.totals.slice(0,Math.max(0,limit-countRows.length));
  const summary=[...countRows.map(r=>({storey:tidy(r.storey,75),storeyId:r.storeyId,type:tidy(r.type,70),set:'Element count',quantity:'Whole rendered elements',value:String(r.count),coverage:`${r.count}/${r.count}`,status:'Count; not a quantity sum'})),
    ...totalRows.map(r=>({storey:tidy(r.storey,75),storeyId:r.storeyId,type:tidy(r.type,70),set:tidy(r.set,70),quantity:tidy(r.name,75),method:tidy(r.method,60),value:r.total==null?'Not summed':`${Number(r.total.toPrecision(8))} ${tidy(r.unit,20)}`,coverage:`${r.covered}/${r.count}`,status:tidy(r.status,75)}))];
  return {source:tidy(source,100),scope:tidy(scope,180),elements:schedule.elements,covered:schedule.covered,unresolved:schedule.unresolved,unsupported:schedule.unsupported,typeExcluded:schedule.typeExcluded,rows:summary,omitted:Math.max(0,schedule.counts.length+schedule.totals.length-limit)};
}
export function validateView(view,current){
  const {blob,width,height}=view;
  if(!blob||blob.type!=='image/png'||!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>SHEET_LIMITS.viewPixels||blob.size<1||blob.size>SHEET_LIMITS.viewBytes)throw Error('Captured view exceeds the sheet image budget.');
  if(current.length>=SHEET_LIMITS.views||current.reduce((n,v)=>n+v.blob.size,0)+blob.size>SHEET_LIMITS.totalBytes)throw Error('Sheet image budget reached (8 views / 32 MiB). Remove a view first.');
}
