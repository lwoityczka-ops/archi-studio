// Original, local presentation parameters. These are not IFC material assignments
// or calibrated lighting values. RGB finish colors are sRGB hex, converted by Three.
export const STUDIO_DEFAULTS=Object.freeze({lighting:'original',exposure:0,shadows:false});
export const LIGHTING_PRESETS=Object.freeze({
  original:{background:0x202b39,sky:0xffffff,ground:0x65768a,ambient:1.5,key:0xffffff,intensity:2.2,direction:[5,9,7],fill:0xdce6ff,fillIntensity:.65,fillDirection:[-5,3,-6],environment:0},
  day:{background:0xdce6ed,sky:0xe7f2ff,ground:0xaba59a,ambient:.7,key:0xfff3dc,intensity:3.1,direction:[-5,8,6],fill:0xe0edff,fillIntensity:.45,fillDirection:[6,3,-5],environment:.65},
  overcast:{background:0xe5e8e8,sky:0xf3f8ff,ground:0xb7b1a7,ambient:1.75,key:0xf4f8ff,intensity:.85,direction:[0,9,4],fill:0xe8edf3,fillIntensity:.35,fillDirection:[-6,5,-6],environment:.75},
  evening:{background:0x46546f,sky:0xa6c1ff,ground:0x796050,ambient:.65,key:0xffad69,intensity:2.7,direction:[-8,2.5,5],fill:0x9bbfff,fillIntensity:.65,fillDirection:[6,4,-6],environment:.45},
  interior:{background:0xcfc9bf,sky:0xffe9d2,ground:0xb1a296,ambient:1.05,key:0xffdfaf,intensity:1.7,direction:[-4,6,8],fill:0xe0edff,fillIntensity:.65,fillDirection:[6,5,-6],environment:.65}
});
const clay={...LIGHTING_PRESETS.original,background:0xe8e6e0,ground:0x9c9388,ambient:1.8,intensity:2.8,fillIntensity:.45};
export const FINISHES=Object.freeze({
  plaster:{color:0xe3ddd2,roughness:.92,metalness:0},
  concrete:{color:0xaaa9a4,roughness:.9,metalness:0},
  terracotta:{color:0xa75c44,roughness:.88,metalness:0},
  timber:{color:0xa87848,roughness:.55,metalness:0},
  steel:{color:0x9daab2,roughness:.3,metalness:.82},
  glass:{color:0xbddbe0,roughness:.14,metalness:0}
});
export const SHADOW_LIMITS=Object.freeze({parts:1500,triangles:350000,diagonal:200,mapSize:1024});
export function studioState(next={}){
  const exposure=Number(next.exposure);
  return {lighting:Object.hasOwn(LIGHTING_PRESETS,next.lighting)?next.lighting:'original',exposure:Number.isFinite(exposure)?Math.max(-1.5,Math.min(1.5,exposure)):0,shadows:next.shadows===true};
}
export function lightProfile(lighting,style){
  return lighting==='original'&&style==='clay'?clay:(Object.hasOwn(LIGHTING_PRESETS,lighting)?LIGHTING_PRESETS[lighting]:LIGHTING_PRESETS.original);
}
export function finishProfile(key,style){
  if(style==='clay')return {color:0xbcb6ac,roughness:.85,metalness:0};
  return Object.hasOwn(FINISHES,key)?FINISHES[key]:null;
}
// Fit a shadow camera to the full centered source model, never the orbit camera.
// A bounded sphere is conservative for every directional light orientation.
export function shadowFrame(bounds,{parts,triangles},state,sectionActive,explode,deviceLimit){
  if(!state.shadows)return {enabled:false,reason:'off'};
  if(sectionActive||explode>0)return {enabled:false,reason:'section or storey separation'};
  if(!bounds||!Number.isFinite(deviceLimit)||deviceLimit<512)return {enabled:false,reason:'device limit'};
  const extents=bounds.max.map((v,i)=>v-bounds.min[i]),diagonal=Math.hypot(...extents);
  if(!Number.isFinite(diagonal)||diagonal<=0)return {enabled:false,reason:'model extent'};
  if(parts>SHADOW_LIMITS.parts||triangles>SHADOW_LIMITS.triangles||diagonal>SHADOW_LIMITS.diagonal)return {enabled:false,reason:'model budget'};
  const radius=Math.max(.05,diagonal/2),center=bounds.min.map((v,i)=>(v+bounds.max[i])/2);
  const half=radius*1.12,mapSize=deviceLimit>=1024?1024:512;
  // Bias scales with texel footprint. Cap world-space displacement to avoid
  // excessive contact gaps on large models; shallow grazing faces may still alias.
  return {enabled:true,center,radius,half,distance:radius*3,near:Math.max(.001,radius),far:radius*5,mapSize,normalBias:Math.min(.075,half*2/mapSize*1.3)};
}
// Small, deterministic, linear RGB equirectangular light field. Broad soft
// lobes produce specular highlights; the environment is not a photograph,
// visible scenery, or a measured HDRI. Pixel centers avoid seam/pole singularity.
export const ENV_WIDTH=128,ENV_HEIGHT=64;
export function environmentPixels(){
  const pixels=new Uint8Array(ENV_WIDTH*ENV_HEIGHT*4),normalize=v=>{const n=Math.hypot(...v);return v.map(x=>x/n);};
  const lobes=[{direction:normalize([-.7,.9,.5]),power:18,strength:.63},{direction:normalize([.8,.45,-.6]),power:10,strength:.4}];
  for(let y=0;y<ENV_HEIGHT;y++)for(let x=0;x<ENV_WIDTH;x++){
    const theta=(y+.5)*Math.PI/ENV_HEIGHT,phi=(x+.5)*Math.PI*2/ENV_WIDTH;
    const direction=[Math.sin(theta)*Math.cos(phi),Math.cos(theta),Math.sin(theta)*Math.sin(phi)];
    const sky=Math.max(0,direction[1]),horizon=Math.exp(-(direction[1]**2)*7);
    const base=[.065+.22*sky+.09*horizon,.062+.25*sky+.09*horizon,.06+.29*sky+.09*horizon];
    const bright=lobes.reduce((s,l)=>s+l.strength*Math.max(0,direction.reduce((d,v,i)=>d+v*l.direction[i],0))**l.power,0);
    const k=(y*ENV_WIDTH+x)*4;
    for(let i=0;i<3;i++)pixels[k+i]=Math.round(255*Math.min(1,base[i]+bright));
    pixels[k+3]=255;
  }
  return pixels;
}
