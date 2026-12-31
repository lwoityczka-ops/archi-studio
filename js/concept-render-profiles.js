// Original deterministic surface recipes for visual previews, not measured
// manufacturer colors, calibrated daylight or displacement geometry.
const TAU=2*Math.PI, clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),fract=x=>x-Math.floor(x);
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
const rgb=h=>[(h>>16)&255,(h>>8)&255,h&255];
const profile=(color,roughness,period,pattern,relief,seed)=>Object.freeze({color,roughness,metalness:0,period:Object.freeze(period),pattern,relief,seed});
export const MATERIAL_PROFILES=Object.freeze({
  white:profile(0xf2f0ec,.91,[.42,.42],'plaster',.00018,11),
  plaster:profile(0xd9c9a8,.92,[.65,.65],'plaster',.00035,17),
  brick:profile(0x9c4f38,.87,[.96,.32],'brick',.0029,23),
  wallConcrete:profile(0x8d8d8d,.83,[1.4,1.4],'concrete',.00065,31),
  timber:profile(0x8a5a33,.63,[2.4,.96],'wood',.00085,43),
  oak:profile(0xb98950,.48,[2.4,.96],'wood',.0007,47),
  tile:profile(0xd8d4cc,.38,[1.2,1.2],'tile',.0012,53),
  floorConcrete:profile(0x777777,.52,[1.5,1.5],'concrete',.00045,59),
  carpet:profile(0x5e6b7a,.97,[.24,.24],'carpet',.00055,61)
});
const CLASSIC={walls:{white:[0xf2f0ec,.95,0],plaster:[0xd9c9a8,.95,0],brick:[0x9c4f38,.9,0],concrete:[0x8d8d8d,.85,0],wood:[0x8a5a33,.7,0]},floor:{oak:[0xb98950,.55,0],tile:[0xd8d4cc,.35,.05],concrete:[0x777777,.5,.05],carpet:[0x5e6b7a,1,0]}};
export function classicMaterialProfile(group,key){
  const fallback=group==='floor'?'oak':'white',g=CLASSIC[group==='floor'?'floor':'walls'];
  const [color,roughness,metalness]=Object.hasOwn(g,key)?g[key]:g[fallback];
  return {color,roughness,metalness};
}
export function materialKey(group,key){
  if(group==='floor')return key==='concrete'?'floorConcrete':['oak','tile','carpet'].includes(key)?key:'oak';
  return key==='wood'?'timber':key==='concrete'?'wallConcrete':['white','plaster','brick'].includes(key)?key:'white';
}
export function materialProfile(group,key){return MATERIAL_PROFILES[materialKey(group,key)];}
function hash(x,y,seed){
  let h=Math.imul(x+seed*101,0x45d9f3b)^Math.imul(y+seed*77,0x27d4eb2d);
  h=Math.imul(h^(h>>>16),0x45d9f3b);return ((h^(h>>>16))>>>0)/4294967295;
}
const wrap=(x,n)=>((x%n)+n)%n;
function noise(u,v,nx,ny,seed){
  const x=fract(u)*nx,y=fract(v)*ny,i=Math.floor(x),j=Math.floor(y),fx=smooth(0,1,fract(x)),fy=smooth(0,1,fract(y));
  const at=(a,b)=>hash(wrap(a,nx),wrap(b,ny),seed);
  return mix(mix(at(i,j),at(i+1,j),fx),mix(at(i,j+1),at(i+1,j+1),fx),fy);
}
const variation=(base,k)=>base.map(c=>clamp(c*k,0,255));
const colorMix=(a,b,t)=>a.map((c,i)=>mix(c,b[i],t));
const edge=(f,length)=>Math.min(f,1-f)*length;

/** Continuous periodic local texture function in 0..1 tile UVs, height in metres. */
export function sampleSurface(key,u,v){
  if(!Object.hasOwn(MATERIAL_PROFILES,key)||![u,v].every(Number.isFinite))throw Error('Unknown finish or UV');
  const p=MATERIAL_PROFILES[key],s=p.seed;
  u=fract(u);v=fract(v);
  const base=rgb(p.color),broad=noise(u,v,6,6,s),fine=noise(u,v,52,52,s+1);
  let color=base,height=0;
  if(p.pattern==='brick'){
    const y=v*4,row=Math.floor(y),x=u*4+(row%2)*.5,col=Math.floor(x);
    const d=Math.min(edge(fract(x),p.period[0]/4),edge(fract(y),p.period[1]/4));
    const face=smooth(.003,.007,d);
    const brick=variation(base,.85+.27*hash(wrap(col,4),row,s)+.075*(fine-.5));
    color=colorMix([173,164,147],brick,face);
    height=p.relief*(face-.5)+face*.00025*(fine-.5);
  }else if(p.pattern==='wood'){
    const y=v*6,row=Math.floor(y),x=u*2+(row%2)*.5,col=Math.floor(x);
    const d=Math.min(edge(fract(x),p.period[0]/2),edge(fract(y),p.period[1]/6));
    const face=smooth(.001,.0035,d);
    // Long-period grain waviness plus fine longitudinal fibres.
    const warp=noise(u,v,4,9,s+3),flow=noise(u,v,9,26,s+4);
    const grain=.62*Math.sin(TAU*(v*38+.7*warp+.25*flow))+.38*Math.sin(TAU*(v*73+1.15*warp+.14*flow));
    const fibers=noise(u,v,7,96,s+2),board=hash(wrap(col,2),row,s);
    const toned=variation(base,.89+.2*board+.045*grain+.16*(fibers-.5));
    color=colorMix(variation(base,.53),toned,face);
    height=p.relief*(face-.5)+face*(.00009*grain+.00012*(fibers-.5));
  }else if(p.pattern==='tile'){
    const x=u*2,y=v*2,face=smooth(.003,.007,Math.min(edge(fract(x),p.period[0]/2),edge(fract(y),p.period[1]/2)));
    const tile=variation(base,.95+.07*hash(Math.floor(x),Math.floor(y),s)+.025*(broad-.5));
    color=colorMix([153,151,143],tile,face);
    height=p.relief*(face-.5)+.00007*face*(fine-.5);
  }else if(p.pattern==='concrete'){
    const mottled=noise(u,v,13,13,s+2);
    const pinholes=smooth(.78,1,fine);
    color=variation(base,.94+.12*(broad-.5)+.11*(mottled-.5)-.1*pinholes);
    height=p.relief*(.45*(mottled-.5)+.35*(fine-.5)-.45*pinholes);
  }else if(p.pattern==='carpet'){
    const fibre=Math.sin(TAU*u*52)*Math.sin(TAU*v*55);
    color=variation(base,1+.1*(fine-.5)+.05*fibre);
    height=p.relief*(.35*fibre+.4*(fine-.5));
  }else{
    color=variation(base,1+.026*(broad-.5)+.035*(fine-.5));
    height=p.relief*(.35*(broad-.5)+.65*(fine-.5));
  }
  return {rgb:color,height};
}
export const TEXTURE_SIZE=256;
/** Albedo sRGB bytes and tangent-space normal data; no copyrighted assets. */
export function texturePixels(key){
  if(!Object.hasOwn(MATERIAL_PROFILES,key))throw Error('Unknown finish');
  const size=TEXTURE_SIZE,p=MATERIAL_PROFILES[key],albedo=new Uint8Array(size*size*4),normal=new Uint8Array(albedo.length),heights=new Float32Array(size*size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=y*size+x,k=i*4,s=sampleSurface(key,(x+.5)/size,(y+.5)/size);
    for(let c=0;c<3;c++)albedo[k+c]=Math.round(s.rgb[c]);
    albedo[k+3]=255;heights[i]=s.height;
  }
  const sx=p.period[0]/size,sy=p.period[1]/size,at=(x,y)=>heights[wrap(y,size)*size+wrap(x,size)];
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const gx=(at(x+1,y)-at(x-1,y))/(2*sx),gy=(at(x,y+1)-at(x,y-1))/(2*sy),n=Math.hypot(gx,gy,1),k=(y*size+x)*4;
    normal[k]=Math.round(127.5*(1-gx/n));normal[k+1]=Math.round(127.5*(1-gy/n));normal[k+2]=Math.round(127.5*(1+1/n));normal[k+3]=255;
  }
  return {size,albedo,normal};
}
/** Assign UVs from actual box positions/normals; no position/index edits. */
export function metricBoxUV(geometry,period,{x=0,y=0,depth=0}={}){
  const {position,normal,uv}=geometry.attributes,{width,height,depth:d}=geometry.parameters;
  if(![width,height,d,x,y,depth,...period].every(Number.isFinite)||period.length!==2||period.some(n=>n<=0)||![width,height,d].every(n=>n>0))throw Error('Invalid metric box');
  for(let i=0;i<position.count;i++){
    const X=x+position.getX(i)+width/2,Y=y+position.getY(i)+height/2,Z=depth+position.getZ(i)+d/2;
    let u,v;
    if(Math.abs(normal.getY(i))>.9){u=X;v=Z;}
    else if(Math.abs(normal.getX(i))>.9){u=Z;v=Y;}
    else{u=X;v=Y;}
    uv.setXY(i,u/period[0],v/period[1]);
  }
  uv.needsUpdate=true;return geometry;
}
export const STUDIO_DEFAULT=Object.freeze({look:'classic',exposure:0});
export function studioSettings(value={}){
  const n=typeof value?.exposure==='number'?value.exposure:NaN;
  return {look:value?.look==='studio'?'studio':'classic',exposure:Number.isFinite(n)?clamp(n,-1.5,1.5):0};
}
export const CONCEPT_SHADOW_LIMITS=Object.freeze({parts:1500,triangles:350000,diagonal:200,mapSize:2048});
export function conceptShadowFrame({bounds,parts,triangles,quality,deviceLimit,sunVisible}){
  if(quality!=='high')return {enabled:false,reason:'draft quality'};
  if(!sunVisible)return {enabled:false,reason:'direct sun off'};
  if(!Number.isFinite(deviceLimit)||deviceLimit<512)return {enabled:false,reason:'device limit'};
  if(!Array.isArray(bounds?.min)||!Array.isArray(bounds?.max)||bounds.min.length!==3||bounds.max.length!==3||![...bounds.min,...bounds.max,parts,triangles].every(Number.isFinite)||parts<0||triangles<0)return {enabled:false,reason:'invalid model bounds'};
  const ext=bounds.max.map((v,i)=>v-bounds.min[i]),diagonal=Math.hypot(...ext);
  if(ext.some(e=>e<=0)||diagonal>CONCEPT_SHADOW_LIMITS.diagonal||parts>CONCEPT_SHADOW_LIMITS.parts||triangles>CONCEPT_SHADOW_LIMITS.triangles)return {enabled:false,reason:'model budget'};
  const radius=diagonal/2,half=radius*1.12,mapSize=deviceLimit>=2048?2048:deviceLimit>=1024?1024:512;
  return {enabled:true,mapSize,half,radius,center:bounds.min.map((v,i)=>(v+bounds.max[i])/2),distance:3*radius,near:Math.max(.01,radius),far:5*radius,normalBias:Math.min(.06,half*2/mapSize*.8)};
}
export const LIVE_PIXEL_BUDGET=8_000_000;
export function livePixelRatio(width,height,requested,deviceLimit){
  if(![width,height,requested,deviceLimit].every(n=>Number.isFinite(n)&&n>0))return 1;
  return Math.min(requested,deviceLimit/width,deviceLimit/height,Math.sqrt(LIVE_PIXEL_BUDGET/(width*height)));
}
export function renderCallStats(samples){
  const sorted=samples.filter(n=>Number.isFinite(n)&&n>=0).sort((a,b)=>a-b),count=sorted.length;
  return {count,p50:count?sorted[Math.ceil(count*.5)-1]:null,p95:count?sorted[Math.ceil(count*.95)-1]:null};
}
export const CONCEPT_MOOD=Object.freeze({
 day:{sky:0xf1f7ff,ground:0x937f68,reflection:.48},
 sunset:{sky:0xffd4ae,ground:0x746154,reflection:.32},
 overcast:{sky:0xeaf1f5,ground:0x969899,reflection:.62},
 studio:{sky:0xf7f4ec,ground:0xb1a79d,reflection:.64},
 night:{sky:0xa2b4e2,ground:0x45404a,reflection:.10}
});
