// Presentation-only math. All coordinates use ArchiStudio's local Y-up frame.
export const PRESENTATION_AXES=Object.freeze({x:0,y:1,z:2});
export const PRESENTATION_DEFAULTS=Object.freeze({axis:'off',position:50,side:'lower',explode:0,view:'perspective',style:'source'});
export const VIEW_PRESETS=Object.freeze({
  perspective:{orthographic:false,direction:[1,.75,1],up:[0,1,0],rotate:true},
  axon:{orthographic:true,direction:[1,.75,1],up:[0,1,0],rotate:true},
  front:{orthographic:true,direction:[0,0,1],up:[0,1,0],rotate:false},
  side:{orthographic:true,direction:[1,0,0],up:[0,1,0],rotate:false},
  top:{orthographic:true,direction:[0,1,0],up:[0,0,-1],rotate:false}
});
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const percent=v=>finite(Number(v))?Math.max(0,Math.min(100,Number(v))):0;
export function boundsUnion(bounds){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const b of bounds){
    if(!b)continue;
    for(let i=0;i<3;i++){min[i]=Math.min(min[i],b.min[i]);max[i]=Math.max(max[i],b.max[i]);}
  }
  return min.every(finite)&&max.every(finite)?{min,max}:null;
}
export function translatedBounds(b,offset){
  return {min:[b.min[0],b.min[1]+offset,b.min[2]],max:[b.max[0],b.max[1]+offset,b.max[2]]};
}
export function buildExplosionLayout(parts){
  const minY=new Map();
  for(const p of parts){
    if(p.storeyId==null)continue;
    minY.set(p.storeyId,Math.min(minY.get(p.storeyId)??Infinity,p.bounds.min[1]));
  }
  const order=[...minY].sort((a,b)=>a[1]-b[1]||a[0]-b[0]).map(([id])=>id);
  const all=boundsUnion(parts.map(p=>p.bounds)),height=all?all.max[1]-all.min[1]:0;
  // Added spacing, not a guarantee of disjoint storey geometries.
  const maxStep=order.length>1?Math.min(10,Math.max(.25,height/order.length*.8),1000/(order.length-1)):0;
  return {order,rank:new Map(order.map((id,i)=>[id,i])),maxStep};
}
export function explosionOffset(layout,storeyId,amount){
  return (layout.rank.get(storeyId)??0)*layout.maxStep*percent(amount)/100;
}
export function sectionDefinition(bounds,axis,position,side){
  const i=PRESENTATION_AXES[axis];
  if(!bounds||!Object.hasOwn(PRESENTATION_AXES,axis))return null;
  const width=bounds.max[i]-bounds.min[i],p=percent(position);
  const cut=bounds.min[i]+width*p/100,keepLower=side!=='upper';
  // THREE.Plane retains non-negative signed distances. At endpoints retain boundary.
  const normal=[0,0,0];normal[i]=keepLower?-1:1;
  return {axis:i,cut,keepLower,normal,constant:keepLower?cut:-cut,fromMinimum:width*p/100};
}
export function pointKept(point,section){
  if(!section)return true;
  return section.keepLower?point[section.axis]<=section.cut+1e-7:point[section.axis]>=section.cut-1e-7;
}
export function clippedBounds(b,section){
  if(!section)return b;
  const i=section.axis,min=[...b.min],max=[...b.max];
  if(section.keepLower)max[i]=Math.min(max[i],section.cut);
  else min[i]=Math.max(min[i],section.cut);
  return min[i]>max[i]?null:{min,max};
}
const dot=(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=v=>{const n=Math.hypot(...v);return v.map(x=>x/n);};
export function frameBounds(box,preset,aspect,fov=45){
  if(!box||!finite(aspect)||aspect<=0)return null;
  const center=box.min.map((n,i)=>(n+box.max[i])/2),radius=Math.max(.01,Math.hypot(...box.max.map((n,i)=>n-box.min[i]))/2);
  const direction=unit(preset.direction),right=unit(cross(preset.up,direction)),up=unit(cross(direction,right));
  const tanV=Math.tan(fov*Math.PI/360)*.85,tanH=tanV*aspect;
  let distance=radius*.1,halfWidth=.001,halfHeight=.001,maxDepth=0;
  for(const x of [box.min[0],box.max[0]])for(const y of [box.min[1],box.max[1]])for(const z of [box.min[2],box.max[2]]){
    const q=[x-center[0],y-center[1],z-center[2]],h=Math.abs(dot(q,right)),v=Math.abs(dot(q,up)),d=dot(q,direction);
    halfWidth=Math.max(halfWidth,h);halfHeight=Math.max(halfHeight,v);maxDepth=Math.max(maxDepth,Math.abs(d));
    distance=Math.max(distance,d+Math.max(h/tanH,v/tanV));
  }
  if(preset.orthographic)distance=Math.max(radius*2,maxDepth+radius,.1);
  return {center,direction,radius,distance,halfHeight:Math.max(halfHeight,halfWidth/aspect)/.85,near:Math.max(.001,radius*.001),far:Math.max(100,distance*5+radius*10)};
}
// 2× local screenshot, with dimension and total pixel caps. Never allocate a giant framebuffer.
export function captureDimensions(width,height,deviceLimit=2560){
  if(!finite(width)||!finite(height)||width<1||height<1||!finite(deviceLimit)||deviceLimit<1)throw Error('Preview size unavailable.');
  const cap=Math.min(2560,deviceLimit),scale=Math.min(2,cap/width,cap/height,Math.sqrt(3_686_400/(width*height)));
  return {width:Math.max(1,Math.floor(width*scale)),height:Math.max(1,Math.floor(height*scale))};
}
