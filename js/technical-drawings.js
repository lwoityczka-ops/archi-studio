// Exact analytic projection of the rectangular prisms in the shared concept shell.
// No GPU, screenshot tracing, ray sampling, site data or staged visual assets.
import {buildConceptShell,disposeConceptShell,validateShellProject} from './concept-shell.js';
import {sourceSnapshot} from './visual-scene.js';
import {tidy,planPlacement} from './sheet-model.js';

export const TECHNICAL_LIMIT=8;
const EPS=1e-8,MAX_PARTS=320,MAX_BREAKS=1600,MAX_CELLS=100000,MAX_WORK=8000000,MAX_OUTPUT=24000;
const round=x=>Math.round(x*1e8)/1e8;
const sorted=a=>[...new Set(a.map(round))].sort((a,b)=>a-b);
const frames={
 minY:{u:0,us:1,d:1,ds:1,label:'From min Y, looking +Y',axis:'Y',horizontal:'+X'},
 maxY:{u:0,us:-1,d:1,ds:-1,label:'From max Y, looking -Y',axis:'Y',horizontal:'-X'},
 minX:{u:1,us:-1,d:0,ds:1,label:'From min X, looking +X',axis:'X',horizontal:'-Y'},
 maxX:{u:1,us:1,d:0,ds:-1,label:'From max X, looking -X',axis:'X',horizontal:'+Y'}
};
export const TECHNICAL_DIRECTIONS=Object.freeze(Object.fromEntries(Object.entries(frames).map(([k,v])=>[k,v.label])));
const assumed=p=>!!((p.planImage&&!(Number.isFinite(p.imgMetersPerPixel)&&p.imgMetersPerPixel>0))||p.importMeta?.unitAssumed);
export function technicalBinding(p){return JSON.stringify({source:sourceSnapshot(p),sourceName:tidy(p.projectName,90)||'Editable concept project',provisional:assumed(p)});}
export function technicalStatus(p,d){try{return d?.version===1&&d.binding===technicalBinding(p)?'current':'changed';}catch{return 'changed';}}
function box(mesh,role,index){
 const {width,height,depth}=mesh.geometry.parameters,{x,y,z}=mesh.position,theta=mesh.rotation.y,c=Math.cos(theta),s=Math.sin(theta);
 if(![width,height,depth,x,y,z,theta].every(Number.isFinite))throw Error('Unsupported concept shell primitive.');
 const footprint=[[-width/2,-depth/2],[width/2,-depth/2],[width/2,depth/2],[-width/2,depth/2]].map(([a,b])=>[x+c*a+s*b,-z+s*a-c*b]);
 return {footprint,z0:round(y-height/2),z1:round(y+height/2),role,wallId:role==='wall'?mesh.userData.wallId:null,id:role==='wall'?'wall:'+mesh.userData.wallId:role+':'+index,index};
}
function shellBoxes(p){
 const {bounds,parts}=validateShellProject(p);
 // Reject large jobs before allocating the detached shell. Bound again by actual count.
 if(parts>MAX_PARTS)throw Error('Technical drawing model exceeds the local part budget; use a smaller concept model.');
 const shell=buildConceptShell(p,{bounds,ceilingVisible:true});
 try{
  const boxes=[box(shell.floorMesh,'floor',0),box(shell.ceilingMesh,'ceiling',1)];
  for(const m of shell.wallGroup.children)boxes.push(box(m,'wall',boxes.length));
  for(const m of shell.detailGroup.children)boxes.push(box(m,m.material===shell.glassMat?'glazing':'frame',boxes.length));
  if(boxes.length>MAX_PARTS)throw Error('Technical drawing actual part budget exceeded.');
  return boxes;
 }finally{disposeConceptShell(shell);shell.wallMat?.dispose();shell.frameMat?.dispose();shell.glassMat?.dispose();}
}
function polygon(b,f){return b.footprint.map(v=>[round(v[f.u]*f.us),round(v[f.d]*f.ds)]);}
function crossingEdges(poly,axis,at){
 const out=[];
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],d=b[axis]-a[axis];
  if(Math.abs(d)<=EPS)continue;
  if(at<Math.min(a[axis],b[axis])-EPS||at>Math.max(a[axis],b[axis])+EPS)continue;
  const other=1-axis,m=(b[other]-a[other])/d,k=a[other]-m*a[axis];
  out.push({m,k,value:m*at+k});
 }
 return out;
}
function projected(boxes,f,kind,cut){
 const segments=[];
 for(const b of boxes){
  const poly=polygon(b,f);
  if(kind==='section'){
   const d=cut*f.ds,ds=poly.map(a=>a[1]);
   // A coincident/tangent face is not a solid cut. Strict interior only.
   if(d<=Math.min(...ds)+EPS||d>=Math.max(...ds)-EPS)continue;
   const hits=crossingEdges(poly,1,d).map(a=>a.value),lo=round(Math.min(...hits)),hi=round(Math.max(...hits));
   if(hi-lo>EPS)segments.push({lo,hi,m:0,k:0,b,key:b.id});
  }else{
   const u=sorted(poly.map(a=>a[0]));
   for(let i=0;i<u.length-1;i++){
    const lo=u[i],hi=u[i+1];if(hi-lo<=EPS)continue;
    const hits=crossingEdges(poly,0,(lo+hi)/2).sort((a,b)=>a.value-b.value);if(!hits.length)continue;
    const {m,k}=hits[0];
    // Same wall and coplanar face across hosted opening span pieces is a single face.
    segments.push({lo,hi,m,k,b,key:b.id+':'+round(m)+':'+round(k)});
   }
  }
 }
 return segments;
}
function edgeKind(a,b,kind){
 const detail=v=>v&&['frame','glazing'].includes(v.b.role);
 if(kind==='section'&&[a,b].some(v=>v&&!detail(v)))return 'cut';
 if(detail(a)||detail(b))return 'detail';
 return a&&b?'seam':'outline';
}
function mosaic(segments,kind){
 if(!segments.length)throw Error('Cut plane does not intersect the interior of any concept shell solid.');
 const events=segments.flatMap(s=>[s.lo,s.hi]);
 if(kind==='elevation'){
  for(let i=0;i<segments.length;i++)for(let j=i+1;j<segments.length;j++){
   const a=segments[i],b=segments[j],lo=Math.max(a.lo,b.lo),hi=Math.min(a.hi,b.hi);
   if(hi-lo<=EPS||Math.abs(a.m-b.m)<1e-12)continue;
   const u=(b.k-a.k)/(a.m-b.m);
   if(u>lo+EPS&&u<hi-EPS)events.push(u);
   if(events.length>MAX_BREAKS*8)throw Error('Technical drawing depth-crossing budget exceeded.');
  }
 }
 const us=sorted(events),zs=sorted(segments.flatMap(s=>[s.b.z0,s.b.z1]));
 const cols=us.length-1,rows=zs.length-1;
 if(cols>MAX_BREAKS||cols*rows>MAX_CELLS)throw Error('Technical drawing cell budget exceeded.');
 const grid=[];let work=0;
 const priority={wall:0,floor:1,ceiling:2,frame:3,glazing:4};
 for(let i=0;i<cols;i++){
  const u=(us[i]+us[i+1])/2,active=segments.filter(s=>u>s.lo-EPS&&u<s.hi+EPS).map(s=>({...s,depth:s.m*u+s.k}));
  work+=active.length*rows;if(work>MAX_WORK)throw Error('Technical drawing visibility budget exceeded.');
  active.sort((a,b)=>round(a.depth)!==round(b.depth)?round(a.depth)-round(b.depth):priority[a.b.role]-priority[b.b.role]||a.b.index-b.b.index);
  const col=[];for(let j=0;j<rows;j++){const z=(zs[j]+zs[j+1])/2;col.push(active.find(s=>z>s.b.z0-EPS&&z<s.b.z1+EPS)??null);}grid.push(col);
 }
 // Merge horizontal runs with equal face identity; merge exact matching runs vertically.
 const faces=[],previous=new Map();
 for(let j=0;j<rows;j++){
  const now=new Map();
  for(let i=0;i<cols;){
   const a=grid[i][j];if(!a){i++;continue;}let end=i+1;while(end<cols&&grid[end][j]?.key===a.key)end++;
   const key=a.key+'|'+i+'|'+end,old=previous.get(key);
   if(old){old.z1=zs[j+1];now.set(key,old);}
   else{const face={u0:us[i],u1:us[end],z0:zs[j],z1:zs[j+1],role:a.b.role,wallId:a.b.wallId};faces.push(face);now.set(key,face);}
   i=end;
  }
  previous.clear();for(const [k,v] of now)previous.set(k,v);
 }
 const edges=[];
 const value=(i,j)=>grid[i]?.[j]??null;
 function scan(count,get,emit){
  let start=0,prior='';
  for(let k=0;k<=count;k++){
   const next=k===count?'':get(k);
   if(next===prior)continue;
   if(prior)emit(start,k,prior);
   start=k;prior=next;
  }
 }
 const transition=(a,b)=>a?.key===b?.key?'':edgeKind(a,b,kind);
 for(let j=0;j<=rows;j++)scan(cols,i=>transition(value(i,j-1),value(i,j)),(a,b,type)=>edges.push({a:[us[a],zs[j]],b:[us[b],zs[j]],type}));
 for(let i=0;i<=cols;i++)scan(rows,j=>transition(value(i-1,j),value(i,j)),(a,b,type)=>edges.push({a:[us[i],zs[a]],b:[us[i],zs[b]],type}));
 if(!faces.length||faces.length+edges.length>MAX_OUTPUT)throw Error('Technical drawing vector output budget exceeded.');
 return {faces,edges,bounds:{min:[Math.min(...faces.map(v=>v.u0)),Math.min(...faces.map(v=>v.z0))],max:[Math.max(...faces.map(v=>v.u1)),Math.max(...faces.map(v=>v.z1))]}};
}
export function captureTechnical(p,{kind,direction,cut}){
 const f=frames[direction];
 if(!Object.hasOwn(frames,direction)||!['elevation','section'].includes(kind))throw Error('Select an elevation or section direction.');
 if(kind==='section'&&(!Number.isFinite(cut)||Math.abs(cut)>10002))throw Error('Enter a finite model cut coordinate in metres.');
 const binding=technicalBinding(p),boxes=shellBoxes(p);
 const model=mosaic(projected(boxes,f,kind,cut),kind);
 return {version:1,kind,direction,cut:kind==='section'?cut:null,axis:f.axis,horizontal:f.horizontal,viewLabel:f.label,
  title:kind==='section'?'Section - '+f.axis+' = '+Number(cut.toFixed(6))+' m':'Elevation - '+(direction.startsWith('min')?'min ':'max ')+f.axis,
  source:tidy(p.projectName,90)||'Editable concept project',provisional:assumed(p),binding,wallHeight:p.wallHeight,parts:boxes.length,...model};
}
export function technicalPlacement(d,box,scale){return planPlacement(d,box,scale);}
const layers={cut:['CUT',50],outline:['OUTLINE',35],seam:['SURFACE',18],detail:['OPENING_DETAIL',13]};
export function technicalDXF(d){
 if(d.provisional)throw Error('Source units were assumed. Confirm/calibrate before metric DXF export.');
 const rows=['999','ArchiStudio concept '+d.kind+' | '+d.viewLabel+' | '+(d.kind==='section'?d.axis+'='+d.cut+' m | ':'')+'DXF X = '+d.horizontal+', DXF Y = model +Z; metres; not construction','0','SECTION','2','HEADER','9','$ACADVER','1','AC1015','9','$INSUNITS','70','6','9','$MEASUREMENT','70','1','0','ENDSEC','0','SECTION','2','TABLES','0','TABLE','2','LAYER','5','10','330','0','100','AcDbSymbolTable','70','4'];
 for(const [i,[name,weight]] of Object.values(layers).entries())rows.push('0','LAYER','5',(17+i).toString(16),'330','10','100','AcDbSymbolTableRecord','100','AcDbLayerTableRecord','2',name,'70','0','62','7','6','CONTINUOUS','370',String(weight));
 rows.push('0','ENDTAB','0','ENDSEC','0','SECTION','2','ENTITIES');
 // View-local U/Z coordinates in metres, not map coordinates or paper mm. DXF Y is model Z.
 for(const [i,e] of d.edges.entries()){const [layer]=layers[e.type];rows.push('0','LINE','5',(256+i).toString(16),'100','AcDbEntity','8',layer,'100','AcDbLine','10',String(e.a[0]),'20',String(e.a[1]),'30','0','11',String(e.b[0]),'21',String(e.b[1]),'31','0');}
 rows.push('0','ENDSEC','0','EOF');return rows.join('\n')+'\n';
}
