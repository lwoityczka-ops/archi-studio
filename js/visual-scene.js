// Versioned, source-bound, detached presentation state. Coordinates are
// project plan metres (x,y) plus height z; never architectural edits.
import {validateShellProject} from './concept-shell.js';
const WALLS=['white','plaster','brick','concrete','wood'],FLOORS=['oak','tile','concrete','carpet'];
export const WALL_FINISHES=Object.freeze(WALLS),FLOOR_FINISHES=Object.freeze(FLOORS);
export const MOODS=Object.freeze(['day','golden','night']);
export const ASSETS=Object.freeze({
 sofa:{label:'Linen sofa',size:[2.35,.96,.84]},chair:{label:'Lounge chair',size:[.86,.86,.83]},coffee:{label:'Low oak coffee table',size:[1.12,.66,.39]},
 dining:{label:'Oak dining table',size:[1.65,.86,.74]},diningChair:{label:'Dining chair',size:[.5,.54,.84]},rug:{label:'Woven area rug',size:[2.8,2.1,.018]},
 plant:{label:'Potted broadleaf plant',size:[.62,.62,1.28]},tree:{label:'Sculptural garden tree',size:[2.4,2.4,3.3]},planter:{label:'Outdoor planter trough',size:[1.7,.65,.75]},
 bench:{label:'Timber bench',size:[1.65,.49,.47]},console:{label:'Low timber console',size:[1.8,.42,.65]},pendant:{label:'Pendant shade (decorative only)',size:[.46,.46,.36]}
});
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v);
const finite=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
const id=v=>Number.isSafeInteger(v)&&v>0;
const selected=(v,opts)=>opts.includes(v);
const pick=(row,keys)=>Object.fromEntries(keys.map(k=>[k,row[k]]));
const sorted=(rows,keys)=>rows.map(r=>pick(r,keys)).sort((a,b)=>a.id-b.id);
export function sourceSnapshot(p){
 validateShellProject(p);
 return JSON.stringify({wallHeight:p.wallHeight,wallThickness:p.wallThickness,matWalls:selected(p.matWalls,WALLS)?p.matWalls:'white',matFloor:selected(p.matFloor,FLOORS)?p.matFloor:'oak',
 walls:sorted(p.walls,['id','x1','y1','x2','y2']),doors:sorted(p.doors,['id','wallId','t','width','height']),windows:sorted(p.windows,['id','wallId','t','width','sill','height'])});
}
export function sceneSourceStatus(p,s){
 if(s==null)return 'empty';
 if(!plain(s)||s.version!==1||typeof s.source!=='string'||s.source.length>512000)return 'invalid';
 try{return sourceSnapshot(p)===s.source?'current':'changed';}catch{return 'invalid';}
}
const coord=(x,a,b)=>finite(x,a-40,b+40);
const xyz=(v,b,h)=>Array.isArray(v)&&v.length===3&&coord(v[0],b.minX,b.maxX)&&coord(v[1],b.minY,b.maxY)&&finite(v[2],-.2,Math.min(80,h+40));
function validRGB(v){return typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);}
export function createVisualScene(p){
 const {bounds:b}=validateShellProject(p),x=(b.minX+b.maxX)/2,y=(b.minY+b.maxY)/2,span=Math.max(3,b.maxX-b.minX,b.maxY-b.minY);
 const distance=Math.min(29,span*1.2+3),h=p.wallHeight;
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
 const s={version:1,source:sourceSnapshot(p),wallFinishes:[],floor:selected(p.matFloor,FLOORS)?p.matFloor:'oak',ceiling:'#f5f1e9',frames:'#343b3c',glazing:'source-alpha',objects:[],shots:[
  {name:'Exterior',eye:[b.maxX+distance,b.minY-distance,Math.min(35,h+span*.3)],target:[x,y,h*.45],lens:36,mood:'day',fill:'none'},
  {name:'Interior',eye:[clamp(b.minX+span*.14,b.minX,b.maxX),clamp(b.maxY-span*.13,b.minY,b.maxY),Math.min(1.6,h*.7)],target:[x,y,Math.min(1.25,h*.6)],lens:24,mood:'golden',fill:'soft'}
 ]};
 // Even degenerate concept footprints need a nonzero viewing direction.
 if(Math.hypot(...s.shots[1].eye.map((v,i)=>v-s.shots[1].target[i]))<.1)s.shots[1].target[2]=s.shots[1].eye[2]+.2;
 return validateVisualScene(p,s);
}
export function validateVisualScene(p,s){
 const status=sceneSourceStatus(p,s);
 if(status!=='current')throw Error(status==='changed'?'Source shell changed. Keep the old project as evidence or explicitly create a fresh scene for the new geometry.':'Create a scene for a valid concept shell first.');
 const {bounds:b}=validateShellProject(p),h=p.wallHeight;
 if(!Array.isArray(s.wallFinishes)||s.wallFinishes.length>Math.min(2000,p.walls.length))throw Error('Wall finish assignment limit.');
 const walls=new Set(p.walls.map(w=>w.id)),used=new Set(),wallFinishes=s.wallFinishes.map(r=>{
  if(!plain(r)||!walls.has(r.wallId)||used.has(r.wallId)||!selected(r.finish,WALLS))throw Error('Invalid or duplicate wall finish.');
  used.add(r.wallId);return {wallId:r.wallId,finish:r.finish};
 });
 if(!selected(s.floor,FLOORS)||!validRGB(s.ceiling)||!validRGB(s.frames)||!selected(s.glazing,['source-alpha','quiet-clear']))throw Error('Invalid floor finish, tint or glazing style.');
 if(!Array.isArray(s.objects)||s.objects.length>40)throw Error('Visualization object limit: 40.');
 const objects=s.objects.map(o=>{
  if(!plain(o)||!Object.hasOwn(ASSETS,o.asset))throw Error('Invalid visualization asset.');
  if(!coord(o.x,b.minX,b.maxX)||!coord(o.y,b.minY,b.maxY)||!finite(o.z,0,Math.min(50,h+15))||!finite(o.rotation,-360,360)||!finite(o.scale,.4,2.5))throw Error('Invalid visual object position, rotation or scale.');
  return pick(o,['asset','x','y','z','rotation','scale']);
 });
 if(!Array.isArray(s.shots)||s.shots.length>4)throw Error('Camera shot limit: four.');
 const shots=s.shots.map(q=>{
  const name=typeof q?.name==='string'?q.name.trim():'';
  if(!name||name.length>60||/[\x00-\x1f]/.test(name)||!xyz(q.eye,b,h)||!xyz(q.target,b,h)||Math.hypot(...q.eye.map((v,i)=>v-q.target[i]))<.1||!finite(q.lens,18,85)||!selected(q.mood,MOODS)||!selected(q.fill??'soft',['none','soft']))throw Error('Invalid camera, lens, label or mood.');
  return {name,eye:[...q.eye],target:[...q.target],lens:q.lens,mood:q.mood,fill:q.fill??'soft'};
 });
 return {version:1,source:s.source,wallFinishes,floor:s.floor,ceiling:s.ceiling.toLowerCase(),frames:s.frames.toLowerCase(),glazing:s.glazing,objects,shots};
}
export function addVisualObject(p,s,o){const v=validateVisualScene(p,s);return validateVisualScene(p,{...v,objects:[...v.objects,o]});}
export function addSceneShot(p,s,q){const v=validateVisualScene(p,s);return validateVisualScene(p,{...v,shots:[...v.shots,q]});}
export function normalizeVisualScene(p,s){try{if(s==null)return null;if(sceneSourceStatus(p,s)==='current')return validateVisualScene(p,s);if(typeof s.source!=='string'||s.source.length>512000)return null;return validateVisualScene(JSON.parse(s.source),s);}catch{return null;}}
export function sceneRecipe(v,hash){return {format:'archistudio-visual-scene',version:1,sourceSHA256:hash,frame:'plan metres X/Y, Z up (Blender); GLB Y up, plan Y maps to -Z',scope:'Detached illustrative concept styling, not measured construction, BIM, photometric or material product specification.',wallFinishes:v.wallFinishes,floor:v.floor,ceiling:v.ceiling,frames:v.frames,glazing:v.glazing,objects:v.objects,shots:v.shots};}

// Lightweight diagram transform, not a technical drawing or a clearance check.
export function scenePlanTransform(project,scene,width=900,height=410){
 const {bounds:b}=validateShellProject(project),s=validateVisualScene(project,scene);
 if(!finite(width,100,4096)||!finite(height,100,4096))throw Error('Invalid scene diagram size.');
 let minX=b.minX-2.5,minY=b.minY-2.5,maxX=b.maxX+2.5,maxY=b.maxY+2.5;
 for(const o of s.objects){const size=ASSETS[o.asset].size,radius=Math.hypot(size[0],size[1])*o.scale/2+.65;minX=Math.min(minX,o.x-radius);maxX=Math.max(maxX,o.x+radius);minY=Math.min(minY,o.y-radius);maxY=Math.max(maxY,o.y+radius);}
 const scale=Math.min((width-40)/Math.max(1,maxX-minX),(height-40)/Math.max(1,maxY-minY)),ox=(width-(maxX-minX)*scale)/2-minX*scale,oy=(height-(maxY-minY)*scale)/2-minY*scale;
 return {scale,ox,oy,toPixel:(x,y)=>[ox+x*scale,oy+y*scale],toPlan:(x,y)=>[(x-ox)/scale,(y-oy)/scale]};
}
