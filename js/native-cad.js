// Bounded, analytic DXF model-space reference. Local metric WCS (y up).
// No CAD-to-wall conversion, tessellation, external dependencies or network.
export const NATIVE_MAX_BYTES=8*1024*1024;
const MAX_PAIRS=240000, MAX_ENTITIES=10000, MAX_EDGES=16000;
const MAX_SOURCE=1e12, MAX_LOCAL=100000, MIN_EDGE=1e-8, TAU=2*Math.PI;
const UNITS={m:[6,1],mm:[4,.001],cm:[5,.01],in:[1,.0254],ft:[2,.3048],km:[7,1000]};
const allowedTypes=new Set(['LINE','ARC','CIRCLE','LWPOLYLINE']);
const finite=Number.isFinite;
const num=raw=>{
  if(typeof raw!=='string'||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/.test(raw))throw Error('invalid number');
  const n=Number(raw);if(!finite(n)||Math.abs(n)>MAX_SOURCE)throw Error('number outside supported domain');return n;
};
const mod=(n,d)=>((n%d)+d)%d;
const point=p=>Array.isArray(p)&&p.length===2&&p.every(n=>finite(n)&&Math.abs(n)<=MAX_LOCAL);
const sourcePoint=p=>Array.isArray(p)&&p.length===2&&p.every(n=>finite(n)&&Math.abs(n)<=MAX_SOURCE);
const layerOK=s=>typeof s==='string'&&s.length>0&&s.length<=100&&/^[ -~]+$/.test(s)&&!/[<>\/\\":;?*|=]/.test(s);
const handleOK=s=>s===null||typeof s==='string'&&/^[0-9A-F]{1,32}$/i.test(s);
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const at=(arc,t)=>[arc.center[0]+arc.radius*Math.cos(arc.start+arc.sweep*t),arc.center[1]+arc.radius*Math.sin(arc.start+arc.sweep*t)];

function readPairs(text){
  check(typeof text==='string'&&text.length<=NATIVE_MAX_BYTES,'DXF exceeds native input limit');
  check(!/^AutoCAD Binary DXF/i.test(text.trimStart()),'Native reference requires ASCII DXF');
  const lines=text.replace(/^\uFEFF/,'').split(/\r\n|\n|\r/);
  if(lines.at(-1)==='')lines.pop();
  check(lines.length%2===0&&lines.length<=MAX_PAIRS*2,'Malformed or oversized DXF group stream');
  const pairs=[];
  for(let i=0;i<lines.length;i+=2){
    const c=lines[i].trim();check(/^\d{1,4}$/.test(c),'Malformed DXF group code');
    pairs.push([Number(c),lines[i+1].trim()]);
  }
  return pairs;
}
function group(g,c,def){const v=g.find(p=>p[0]===c);return v?num(v[1]):def;}
function rawGroup(g,c,def){return g.find(p=>p[0]===c)?.[1]??def;}
function req(g,c){const n=group(g,c,undefined);check(finite(n),'missing coordinate or parameter');return n;}

function bulgeEdge(a,b,bulge){
  const c=dist(a,b);check(c>=MIN_EDGE,'degenerate polyline edge');
  if(bulge===0)return {type:'LINE',a,b};
  const abs=Math.abs(bulge);check(abs>=1e-10&&abs<=1e6,'ill-conditioned bulge');
  const dx=b[0]-a[0],dy=b[1]-a[1],off=c*(1-bulge*bulge)/(4*bulge);
  const center=[a[0]+dx/2-dy/c*off,a[1]+dy/2+dx/c*off];
  return {type:'ARC',center,radius:c*(1+bulge*bulge)/(4*abs),start:mod(Math.atan2(a[1]-center[1],a[0]-center[0]),TAU),sweep:4*Math.atan(bulge)};
}
export function nativeEdges(entity){
  if(entity.type!=='LWPOLYLINE')return [entity];
  const v=entity.vertices,n=v.length;
  const edges=[];
  for(let i=0;i<n-(entity.closed?0:1);i++)edges.push(bulgeEdge(v[i].p,v[(i+1)%n].p,v[i].bulge));
  return edges;
}
function edgePoints(e){
  if(e.type==='LINE')return [e.a,e.b];
  if(e.type==='CIRCLE')return [[e.center[0]-e.radius,e.center[1]],[e.center[0]+e.radius,e.center[1]],[e.center[0],e.center[1]-e.radius],[e.center[0],e.center[1]+e.radius]];
  const points=[at(e,0),at(e,1)];
  for(const a of [0,Math.PI/2,Math.PI,3*Math.PI/2]){
    const offset=e.sweep>0?mod(a-e.start,TAU):mod(e.start-a,TAU);
    if(offset<=Math.abs(e.sweep)+1e-12)points.push([e.center[0]+e.radius*Math.cos(a),e.center[1]+e.radius*Math.sin(a)]);
  }
  return points;
}
export function nativeBounds(r){
  const b={minX:Infinity,minY:Infinity,maxX:-Infinity,maxY:-Infinity};
  for(const entity of r.entities)for(const e of nativeEdges(entity))for(const [x,y] of edgePoints(e)){
    b.minX=Math.min(b.minX,x);b.maxX=Math.max(b.maxX,x);b.minY=Math.min(b.minY,y);b.maxY=Math.max(b.maxY,y);
  }
  return b;
}
// A Path2D-compatible receiver; testable without DOM/GPU. One path with
// separate subpaths retains analytic arc direction (no chord conversion).
export function traceNativePath(path,r){
  for(const entity of r.entities)for(const edge of nativeEdges(entity)){
    if(edge.type==='LINE'){path.moveTo(...edge.a);path.lineTo(...edge.b);}
    else{
      const start=edge.type==='CIRCLE'?0:edge.start,sweep=edge.type==='CIRCLE'?TAU:edge.sweep;
      path.moveTo(edge.center[0]+edge.radius*Math.cos(start),edge.center[1]+edge.radius*Math.sin(start));
      path.arc(...edge.center,edge.radius,start,start+sweep,sweep<0);
    }
  }
  return path;
}
export function nativeViewportTransform(dpr,width,height,view){
  return [dpr*view.z,0,0,-dpr*view.z,dpr*(width/2-view.cx*view.z),dpr*(height/2-view.cy*view.z)];
}
export function nativeSnapPoints(r){
  const p=[];
  for(const e of r.entities){
    if(e.type==='LINE')p.push(e.a,e.b);
    else if(e.type==='LWPOLYLINE')p.push(...e.vertices.map(v=>v.p));
    else if(e.type==='ARC')p.push(at(e,0),at(e,1),at(e,.5));
    else if(e.type==='CIRCLE')p.push(...edgePoints(e));
  }
  return p;
}

function validateEntity(e){
  check(e&&allowedTypes.has(e.type)&&Number.isSafeInteger(e.ordinal)&&e.ordinal>=1&&e.ordinal<=MAX_ENTITIES&&layerOK(e.layer)&&handleOK(e.handle),'invalid entity metadata');
  if(e.type==='LINE')check(point(e.a)&&point(e.b)&&dist(e.a,e.b)>=MIN_EDGE,'invalid LINE');
  if(e.type==='ARC'||e.type==='CIRCLE'){
    check(point(e.center)&&finite(e.radius)&&e.radius>=MIN_EDGE&&e.radius<=MAX_LOCAL,'invalid circular geometry');
    if(e.type==='ARC')check(finite(e.start)&&e.start>=0&&e.start<TAU&&finite(e.sweep)&&Math.abs(e.sweep)>1e-10&&Math.abs(e.sweep)<TAU,'invalid arc angles');
  }
  if(e.type==='LWPOLYLINE'){
    check(typeof e.closed==='boolean'&&Array.isArray(e.vertices)&&e.vertices.length>=2&&e.vertices.length<=MAX_EDGES,'invalid polyline vertices');
    for(const [i,v] of e.vertices.entries()){
      check(v&&point(v.p)&&finite(v.bulge)&&Math.abs(v.bulge)<=1e6,'invalid vertex');
      check(e.closed||i<e.vertices.length-1||v.bulge===0,'nonzero bulge on open last vertex');
    }
  }
  const edges=nativeEdges(e);
  for(const edge of edges){
    if(edge.type==='ARC')check(point(edge.center)&&edge.radius<=MAX_LOCAL&&edge.radius>=MIN_EDGE,'curve outside supported domain');
    check(edgePoints(edge).every(point),'geometry outside local metric domain');
  }
  return edges.length;
}
export function validateNativeReference(r){
  check(r&&r.version===1&&typeof r.name==='string'&&r.name.length>0&&r.name.length<=255&&/^[^\x00-\x1f\x7f]+$/.test(r.name)&&typeof r.fingerprint==='string'&&/^[a-f0-9]{64}$/.test(r.fingerprint),'invalid reference identity');
  check(Object.hasOwn(UNITS,r.unit)&&sourcePoint(r.origin)&&['header','override'].includes(r.unitSource)&&Number.isInteger(r.detectedInsunits),'invalid reference frame');
  if(r.unitSource==='header')check(UNITS[r.unit][0]===r.detectedInsunits,'source unit evidence mismatch');
  check(typeof r.visible==='boolean'&&Array.isArray(r.entities)&&r.entities.length>0&&r.entities.length<=MAX_ENTITIES&&Array.isArray(r.omissions)&&r.omissions.length+r.entities.length<=MAX_ENTITIES,'invalid reference inventory');
  let count=0;const ids=new Set();
  for(const e of r.entities){count+=validateEntity(e);check(count<=MAX_EDGES&&!ids.has(e.ordinal),'edge budget or duplicate entity');ids.add(e.ordinal);}
  for(const o of r.omissions){
    check(o&&Number.isSafeInteger(o.ordinal)&&o.ordinal>=1&&o.ordinal<=MAX_ENTITIES&&!ids.has(o.ordinal)&&typeof o.type==='string'&&o.type.length<=64&&handleOK(o.handle)&&typeof o.reason==='string'&&o.reason.length<=160,'invalid omission inventory');ids.add(o.ordinal);
  }
  return r;
}

function rawEntity(type,g){
  check(group(g,67,0)===0&&rawGroup(g,410,'Model').toLowerCase()==='model','paper-space entity');
  check(group(g,39,0)===0,'nonzero thickness');
  const normal=[group(g,210,0),group(g,220,0),group(g,230,1)];
  check(normal[0]===0&&normal[1]===0&&Math.abs(normal[2])===1,'unsupported OCS plane');
  const sign=normal[2],xy=(x,y)=>[sign*x,y];
  if(type==='LINE'){
    check(group(g,30,0)===0&&group(g,31,0)===0,'nonzero elevation');
    return {type,a:[req(g,10),req(g,20)],b:[req(g,11),req(g,21)]}; // LINE coordinates are WCS
  }
  if(type==='CIRCLE'||type==='ARC'){
    check(group(g,30,0)===0,'nonzero elevation');
    const center=xy(req(g,10),req(g,20)),radius=req(g,40);
    check(radius>0,'nonpositive radius');
    if(type==='CIRCLE')return {type,center,radius};
    const a=req(g,50),b=req(g,51),sweep=mod(b-a,360)*Math.PI/180;
    check(sweep>1e-10,'ambiguous zero/full ARC sweep');
    return {type,center,radius,start:mod(sign===1?a*Math.PI/180:Math.PI-a*Math.PI/180,TAU),sweep:sign*sweep};
  }
  check(group(g,38,0)===0,'nonzero elevation');
  check(group(g,43,0)===0,'nonzero polyline width');
  const flags=group(g,70,0);check(Number.isInteger(flags)&&flags>=0&&flags<=129&&(flags&~129)===0,'unsupported polyline flags');
  const vertices=[];let v=null;
  for(const [c,s] of g){
    if(c===10){v={p:[num(s),null],bulge:0};vertices.push(v);check(vertices.length<=MAX_EDGES,'vertex budget exceeded');}
    else if(c===20){check(v&&v.p[1]===null,'invalid vertex coordinate order');v.p[1]=num(s);}
    else if(c===42){check(v,'orphan bulge');v.bulge=num(s);}
    else if(c===40||c===41){check(num(s)===0,'nonzero polyline width');}
  }
  check(vertices.length>=2&&vertices.every(v=>finite(v.p[1]))&&group(g,90,vertices.length)===vertices.length,'invalid vertex count or position');
  const closed=!!(flags&1);
  check(closed||vertices.at(-1).bulge===0,'nonzero bulge on open last vertex');
  return {type,closed,vertices:vertices.map(v=>({p:xy(...v.p),bulge:v.bulge*sign||0}))};
}
function anchor(e){return e.a??e.center??e.vertices[0].p;}
function localize(e,origin,factor){
  const p=v=>v.map((n,i)=>(n-origin[i])*factor);
  if(e.type==='LINE')return {...e,a:p(e.a),b:p(e.b)};
  if(e.type==='LWPOLYLINE')return {...e,vertices:e.vertices.map(v=>({...v,p:p(v.p)}))};
  return {...e,center:p(e.center),radius:e.radius*factor};
}

/** Parse only supported 2D model-space entities; reject ambiguous unit or invalid structure. */
export function parseNativeDXF(text,{unitOverride='auto',layerFilter=[],name='reference.dxf',fingerprint}={}){
  const pairs=readPairs(text);
  let detectedInsunits=0,header=false,start=-1,end=-1;
  for(let i=0;i<pairs.length;i++){
    const [c,v]=pairs[i];
    if(c===0&&v.toUpperCase()==='SECTION'){
      const kind=pairs[i+1]?.[1]?.toUpperCase();header=kind==='HEADER';
      if(kind==='ENTITIES'){check(start===-1,'multiple ENTITIES sections');start=i+2;}
    }
    if(header&&c===9&&v.toUpperCase()==='$INSUNITS'){
      check(pairs[i+1]?.[0]===70,'malformed INSUNITS');detectedInsunits=num(pairs[i+1][1]);check(Number.isInteger(detectedInsunits),'malformed INSUNITS');
    }
    if(c===0&&v.toUpperCase()==='ENDSEC'){header=false;if(start>=0&&end<0)end=i;}
  }
  check(start>=0&&end>=start&&pairs.at(-1)?.[0]===0&&pairs.at(-1)?.[1].toUpperCase()==='EOF','No complete DXF ENTITIES section or EOF');
  const detected=Object.keys(UNITS).find(k=>UNITS[k][0]===detectedInsunits);
  const unit=unitOverride==='auto'?detected:unitOverride;
  check(Object.hasOwn(UNITS,unit),'DXF source units are unknown or unsupported; select explicit units');
  const factor=UNITS[unit][1],entities=[],omissions=[];
  const filter=new Set(layerFilter.map(s=>s.trim().toLowerCase()).filter(Boolean));
  let origin=null,ordinal=0,edges=0;
  for(let i=start;i<end;){
    check(pairs[i][0]===0,'malformed entity stream');
    const type=pairs[i][1].toUpperCase().slice(0,64);let j=i+1;
    while(j<end&&pairs[j][0]!==0)j++;
    const g=pairs.slice(i+1,j);i=j;ordinal++;check(ordinal<=MAX_ENTITIES,'DXF entity budget exceeded');
    const rawHandle=rawGroup(g,5,null),handle=handleOK(rawHandle)?rawHandle:null,layer=rawGroup(g,8,'0');
    const omit=reason=>omissions.push({ordinal,type,handle,reason});
    if(filter.size&&!filter.has(layer.toLowerCase())){omit('excluded by layer filter');continue;}
    if(!allowedTypes.has(type)){omit('unsupported entity');continue;}
    try{
      check(layerOK(layer)&&handleOK(rawHandle),'invalid or unsupported layer/handle');
      const raw={...rawEntity(type,g),ordinal,handle,layer};
      // Validate each entity locally before selecting a reference origin.
      const own=anchor(raw);validateEntity(localize(raw,own,factor));
      const e=localize(raw,origin??own,factor);const n=validateEntity(e);
      check(edges+n<=MAX_EDGES,'DXF edge budget exceeded');
      origin??=own;edges+=n;entities.push(e);
    }catch(err){
      if(/budget exceeded/.test(err.message))throw err;
      omit(err.message.slice(0,160));
    }
  }
  check(entities.length>0,'No supported native geometry on selected layers; check units, planes and entities');
  return validateNativeReference({version:1,name,fingerprint,unit,unitSource:unitOverride==='auto'?'header':'override',detectedInsunits,origin,visible:true,entities,omissions});
}

/** Separate normalized source-coordinate DXF, analytic geometry only. */
export function buildNativeDXF(reference){
  const r=validateNativeReference(reference),factor=UNITS[r.unit][1],layers=[...new Map([['0','0'],...r.entities.map(e=>[e.layer.toUpperCase(),e.layer])]).values()];
  const out=[],push=(...v)=>out.push(...v.map(String)),n=value=>{check(finite(value),'nonfinite DXF output');return Object.is(value,-0)?0:value;};
  const pos=(p,sign=1)=>[(r.origin[0]+p[0]/factor)*sign,r.origin[1]+p[1]/factor].map(n);
  const deg=a=>n(mod(a*180/Math.PI,360));
  push(0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,UNITS[r.unit][0],0,'ENDSEC');
  // Deterministic new handles; source handles remain in the saved reference inventory.
  let nextHandle=16;const handle=()=> (nextHandle++).toString(16).toUpperCase();
  const tableHandle=handle();
  push(0,'SECTION',2,'TABLES',0,'TABLE',2,'LAYER',5,tableHandle,330,0,100,'AcDbSymbolTable',70,layers.length);
  for(const layer of layers)push(0,'LAYER',5,handle(),330,tableHandle,100,'AcDbSymbolTableRecord',100,'AcDbLayerTableRecord',2,layer,70,0,62,7,6,'CONTINUOUS');
  push(0,'ENDTAB',0,'ENDSEC',0,'SECTION',2,'ENTITIES');
  for(const e of r.entities){
    push(0,e.type,5,handle(),100,'AcDbEntity',8,e.layer);
    if(e.type==='LINE'){
      const a=pos(e.a),b=pos(e.b);push(100,'AcDbLine',10,a[0],20,a[1],30,0,11,b[0],21,b[1],31,0);
    }else if(e.type==='LWPOLYLINE'){
      push(100,'AcDbPolyline',90,e.vertices.length,70,e.closed?1:0);
      for(const v of e.vertices){const [x,y]=pos(v.p);push(10,x,20,y,42,n(v.bulge));}
    }else{
      const sign=e.type==='ARC'&&e.sweep<0?-1:1,[x,y]=pos(e.center,sign);
      push(100,'AcDbCircle',10,x,20,y,30,0,40,n(e.radius/factor));
      if(sign<0)push(210,0,220,0,230,-1);
      if(e.type==='ARC'){
        const a=sign===1?e.start:Math.PI-e.start;
        push(100,'AcDbArc',50,deg(a),51,deg(a+Math.abs(e.sweep)));
      }
    }
  }
  push(0,'ENDSEC',0,'EOF');return out.join('\n')+'\n';
}
