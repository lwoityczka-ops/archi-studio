// Explicit concept space prisms, not automatic enclosure or statutory takeoff.
import {validateShellProject} from './concept-shell.js';
import {validLineage,MAX_LOCAL_IFC_ID} from './ifc-identity.js';
export const SPACE_METHOD='ArchiStudio concept author-entered rectangular clear footprint; no independent enclosure, deduction or statutory verification';
const LIMIT=200,EPS=1e-7,round=n=>Number(n.toFixed(6));
const keys=['x','y','width','length','height'];
const label=(s,max)=>typeof s==='string'&&s.trim().length>0&&s.trim().length<=max&&!/[\x00-\x1f\x7f\uD800-\uDFFF\uFFFE\uFFFF]/u.test(s);
const pick=(o,ks)=>Object.fromEntries(ks.map(k=>[k,o[k]]));
export const blankSpaces=()=>({version:1,source:null,next:1,spaces:[]});
function source(p){
 if(!validLineage(p?.ifcLineage))throw Error('A stable IFC lineage is required.');
 if((p.planImage&&!(Number.isFinite(p.imgMetersPerPixel)&&p.imgMetersPerPixel>0))||p.importMeta?.unitAssumed)throw Error('Confirm metric source units before authoring spaces.');
 const {bounds}=validateShellProject(p);
 return {bounds,value:JSON.stringify({lineage:p.ifcLineage,wallHeight:p.wallHeight,wallThickness:p.wallThickness,
  scale:p.planImage?p.imgMetersPerPixel:null,
  walls:p.walls.map(w=>pick(w,['id','x1','y1','x2','y2'])),
  doors:p.doors.map(o=>pick(o,['id','wallId','t','width','height'])),
  windows:p.windows.map(o=>pick(o,['id','wallId','t','width','height','sill']))})};
}
function clean(s,id){
 if(!label(s?.code,32)||!label(s?.name,100))throw Error('Enter a room occurrence code and name (32 and 100 characters maximum).');
 if(!keys.every(k=>typeof s[k]==='number'&&Number.isFinite(s[k])&&Math.abs(s[k])<=10000&&Math.abs(s[k]*1000-Math.round(s[k]*1000))<1e-6))throw Error('Use finite metre dimensions with millimetre precision.');
 if(s.width<.01||s.length<.01||s.height<.01)throw Error('Width, length and height must be at least 0.01 m.');
 if(typeof s.reviewed!=='boolean'||typeof s.netArea!=='boolean'||s.netArea&&!s.reviewed)throw Error('Review the footprint and height before confirming the net area basis.');
 return {id,code:s.code.trim(),name:s.name.trim(),...Object.fromEntries(keys.map(k=>[k,round(s[k])])),reviewed:s.reviewed,netArea:s.netArea};
}
function read(s){
 if(!s||s.version!==1||!Array.isArray(s.spaces)||s.spaces.length>LIMIT||!Number.isInteger(s.next)||s.next<1||s.next>MAX_LOCAL_IFC_ID+1||!(s.source===null||typeof s.source==='string'&&s.source.length<=2e6)||s.spaces.length&&!s.source)throw Error('Invalid saved space workspace.');
 const ids=new Set(),codes=new Set(),spaces=s.spaces.map(x=>{
  if(!Number.isInteger(x?.id)||x.id<1||x.id>=s.next||ids.has(x.id))throw Error('Invalid or duplicate space identity.');
  const r=clean(x,x.id),c=r.code.toLowerCase();if(codes.has(c))throw Error('Duplicate occurrence code.');
  ids.add(r.id);codes.add(c);return r;
 });
 return {version:1,source:s.source,next:s.next,spaces};
}
export const validateSavedSpaces=read;
export function normalizeSpaces(s){try{return read(s);}catch{return blankSpaces();}}
function overlapsWall(s,w,t){
 const dx=w.x2-w.x1,dy=w.y2-w.y1,len=Math.hypot(dx,dy),ux=dx/len,uy=dy/len;
 const a=(s.x+s.width/2)-(w.x1+w.x2)/2,b=(s.y+s.length/2)-(w.y1+w.y2)/2;
 // Separating-axis test on two oriented rectangles, permitting boundary contact.
 return [[1,0],[0,1],[ux,uy],[-uy,ux]].every(([x,y])=>{
  const r=s.width/2*Math.abs(x)+s.length/2*Math.abs(y)+len/2*Math.abs(x*ux+y*uy)+t/2*Math.abs(-x*uy+y*ux);
  return r-Math.abs(a*x+b*y)>EPS;
 });
}
function screen(p,s,b){
 for(let i=0;i<s.spaces.length;i++){
  const r=s.spaces[i];
  if(r.height>p.wallHeight+EPS)throw Error(r.code+': height exceeds concept shell.');
  if(r.x<b.minX-EPS||r.y<b.minY-EPS||r.x+r.width>b.maxX+EPS||r.y+r.length>b.maxY+EPS)throw Error(r.code+': footprint outside wall-centreline bounds.');
  if(p.walls.some(w=>overlapsWall(r,w,p.wallThickness)))throw Error(r.code+': footprint crosses a wall envelope (including openings).');
  for(let j=0;j<i;j++){const q=s.spaces[j];if(Math.min(r.x+r.width,q.x+q.width)-Math.max(r.x,q.x)>EPS&&Math.min(r.y+r.length,q.y+q.length)-Math.max(r.y,q.y)>EPS)throw Error(r.code+': space overlap with '+q.code+'.');}
 }
}
export function spaceStatus(p,raw){
 try{const s=read(raw??blankSpaces());if(!s.spaces.length)return 'empty';const src=source(p);if(src.value!==s.source)return 'stale';screen(p,s,src.bounds);return s.spaces.every(r=>r.reviewed)?'current':'review';}catch{return 'blocked';}
}
export function validateSpaces(p,raw,{requireReview=false}={}){
 const s=read(raw??blankSpaces()),src=source(p);
 if(!s.spaces.length)throw Error('Author at least one space.');
 if(src.value!==s.source)throw Error('Space source changed; rebind and review before exporting.');
 screen(p,s,src.bounds);
 if(requireReview&&s.spaces.some(r=>!r.reviewed))throw Error('Complete footprint and height review for all spaces.');
 return s;
}
export function saveSpace(p,raw,input,id=null){
 const s=read(raw??blankSpaces()),src=source(p);
 if(s.spaces.length&&src.value!==s.source)throw Error('Space source changed; rebind before editing.');
 if(id!==null&&!s.spaces.some(r=>r.id===id))throw Error('Unknown space.');
 if(id===null&&(s.next>MAX_LOCAL_IFC_ID||s.spaces.length>=LIMIT))throw Error('Space authoring limit reached.');
 const r=clean(input,id??s.next);s.source=src.value;
 if(id===null){s.spaces.push(r);s.next++;}else s.spaces=s.spaces.map(x=>x.id===id?r:x);
 const validated=read(s);screen(p,validated,src.bounds);return validated;
}
export function removeSpace(raw,id){
 const s=read(raw);if(!s.spaces.some(r=>r.id===id))throw Error('Unknown space.');
 s.spaces=s.spaces.filter(r=>r.id!==id);if(!s.spaces.length)s.source=null;return s;
}
export function rebindSpaces(p,raw){
 const s=read(raw),src=source(p);screen(p,s,src.bounds);
 return {...s,source:s.spaces.length?src.value:null,spaces:s.spaces.map(r=>({...r,reviewed:false,netArea:false}))};
}
export function spaceSchedule(p,raw){
 return validateSpaces(p,raw).spaces.map(r=>({...r,footprintArea:round(r.width*r.length),geometricPerimeter:round(2*(r.width+r.length)),geometricVolume:round(r.width*r.length*r.height),netFloorArea:r.reviewed&&r.netArea?round(r.width*r.length):null}));
}
const csv=v=>'"'+(typeof v==='number'?String(v):String(v??'').replace(/^([=+\-@\t\r])/,"'$1")).replace(/"/g,'""')+'"';
export function spaceCSV(p,raw){
 const rows=spaceSchedule(p,raw);
 return [['Occurrence code','Space name','X m','Y m','Width m','Length m','Height m','Geometric footprint m²','Geometric perimeter m','Geometric volume m³','Author-confirmed concept net floor area m²','Footprint and height reviewed','Quantity scope'],...rows.map(r=>[r.code,r.name,r.x,r.y,r.width,r.length,r.height,r.footprintArea,r.geometricPerimeter,r.geometricVolume,r.netFloorArea,r.reviewed?'Yes':'Pending',SPACE_METHOD])].map(r=>r.map(csv).join(',')).join('\r\n')+'\r\n';
}
const xml=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function spaceSVG(p,raw){
 const rows=spaceSchedule(p,raw),{bounds:b}=source(p),pad=Math.max(.4,Math.max(b.maxX-b.minX,b.maxY-b.minY)*.04),w=b.maxX-b.minX+2*pad,h=b.maxY-b.minY+3*pad,fs=pad*.45;
 const text=(x,y,t,extra='')=>'<text x="'+x+'" y="'+y+'" font-size="'+fs+'" '+extra+' fill="#123347">'+xml(t)+'</text>';
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+[b.minX-pad,b.minY-pad,w,h].join(' ')+'" width="1000" height="'+Math.round(1000*h/w)+'" role="img"><title>Concept authored space plan — NTS</title><desc>Model plan coordinates in metres; author-reviewed or pending rectangles; no enclosure or statutory area verification.</desc><rect x="'+(b.minX-pad)+'" y="'+(b.minY-pad)+'" width="'+w+'" height="'+h+'" fill="#fff"/>'+
 p.walls.map(r=>'<line x1="'+r.x1+'" y1="'+r.y1+'" x2="'+r.x2+'" y2="'+r.y2+'" stroke="#263d4a" stroke-width="'+p.wallThickness+'"/>').join('')+
 rows.map(r=>'<g><rect x="'+r.x+'" y="'+r.y+'" width="'+r.width+'" height="'+r.length+'" fill="'+(r.netArea?'#d9eae1':'#f6e7ce')+'" stroke="#406a71" stroke-width="'+(fs*.1)+'"/>'+text(r.x+r.width/2,r.y+r.length/2,r.code,'text-anchor="middle"')+'<title>'+xml(r.name+' · '+r.footprintArea+' m² footprint · '+(r.reviewed?'reviewed':'pending')+' · '+(r.netArea?'net basis confirmed':'net basis unconfirmed'))+'</title></g>').join('')+text(b.minX,b.maxY+pad*.75,'Concept space footprints • NTS • green = net basis confirmed')+'</svg>';
}
