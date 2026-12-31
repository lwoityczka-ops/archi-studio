// Source-bound local cinematic recipe. Source walls are conservatively screened,
// not a complete collision/clearance model. A cut never interpolates between clips.
import {validateVisualScene} from './visual-scene.js';
export const FPS=24,MAX_FRAMES=480;
const binding=(p,s)=>JSON.stringify(validateVisualScene(p,s));
const lerp=(a,b,t)=>a+(b-a)*t;
const vec=(a,b,t)=>a.map((n,i)=>lerp(n,b[i],t));
export function createSequence(p,s){return {version:1,scene:binding(p,s),clips:[]};}
export function sequenceStatus(p,s,q){
 if(q==null)return 'empty';
 if(q.version!==1||typeof q.scene!=='string'||q.scene.length>650000)return 'invalid';
 try{return binding(p,s)===q.scene?'current':'changed';}catch{return 'changed';}
}
function intersects(a,b,min,max){
 let enter=0,exit=1;
 for(let i=0;i<a.length;i++){const d=b[i]-a[i];if(Math.abs(d)<1e-12){if(a[i]<min[i]||a[i]>max[i])return false;continue;}
  const x=(min[i]-a[i])/d,y=(max[i]-a[i])/d;enter=Math.max(enter,Math.min(x,y));exit=Math.min(exit,Math.max(x,y));if(enter>exit)return false;}
 return true;
}
function screen(p,a,b){
 const pad=.15;
 if(Math.min(a[2],b[2])<pad)throw Error('Camera must stay at least 0.15 m above plan.');
 for(const w of p.walls){
  const dx=w.x2-w.x1,dy=w.y2-w.y1,len=Math.hypot(dx,dy),ux=dx/len,uy=dy/len;
  const local=v=>[(v[0]-w.x1)*ux+(v[1]-w.y1)*uy,-(v[0]-w.x1)*uy+(v[1]-w.y1)*ux,v[2]];
  const half=p.wallThickness/2+pad;
  if(intersects(local(a),local(b),[-pad,-half,-pad],[len+pad,half,p.wallHeight+pad]))throw Error('Camera path intersects conservative wall '+w.id+' envelope (openings also blocked); use a cut or edit the cameras.');
 }
 // Reject roof/slab approach within the concept shell plan footprint.
 const xs=p.walls.flatMap(w=>[w.x1,w.x2]),ys=p.walls.flatMap(w=>[w.y1,w.y2]);
 if(intersects(a,b,[Math.min(...xs)-2-pad,Math.min(...ys)-2-pad,p.wallHeight-pad],[Math.max(...xs)+2+pad,Math.max(...ys)+2+pad,p.wallHeight+.05+pad]))throw Error('Camera path approaches the concept ceiling envelope.');
}
function aimSafe(a,b){
 // Horizontal projection must stay nonzero throughout interpolation to keep a stable up vector.
 const x=a.target[0]-a.eye[0],y=a.target[1]-a.eye[1],dx=b.target[0]-b.eye[0]-x,dy=b.target[1]-b.eye[1]-y;
 const t=dx*dx+dy*dy>0?Math.max(0,Math.min(1,-(x*dx+y*dy)/(dx*dx+dy*dy))):0;
 if(Math.hypot(x+t*dx,y+t*dy)<.1)throw Error('Camera aim turns through a vertical or zero direction; use a cut.');
}
export function validateSequence(p,s,q){
 if(sequenceStatus(p,s,q)!=='current')throw Error('Source or visual scene changed; explicitly create a fresh sequence.');
 const v=validateVisualScene(p,s);
 if(!Array.isArray(q.clips)||q.clips.length>4)throw Error('Maximum four clips.');
 let total=0;
 const clips=q.clips.map(c=>{
  if(!c||!Number.isInteger(c.start)||!Number.isInteger(c.end)||!v.shots[c.start]||!v.shots[c.end]||!Number.isInteger(c.frames)||c.frames<12||c.frames>240)throw Error('Invalid clip: choose two cameras and 12–240 integer frames.');
  total+=c.frames;const a=v.shots[c.start],b=v.shots[c.end];
  if(a.mood!==b.mood||a.fill!==b.fill)throw Error('Use matching mood/fill within a clip; cut between moods.');
  screen(p,a.eye,b.eye);aimSafe(a,b);
  return {start:c.start,end:c.end,frames:c.frames};
 });
 if(total>MAX_FRAMES)throw Error('Maximum 480 frames (20 seconds).');
 return {version:1,scene:q.scene,clips};
}
export function normalizeSequence(q){
 try{if(q==null||typeof q.scene!=='string'||q.scene.length>650000)return null;const s=JSON.parse(q.scene),p=JSON.parse(s.source);return validateSequence(p,s,q);}catch{return null;}
}
export function framePlan(p,s,q){
 const v=validateVisualScene(p,s),r=validateSequence(p,s,q),frames=[];
 for(const [clip,c] of r.clips.entries()){
  const a=v.shots[c.start],b=v.shots[c.end];
  for(let i=0;i<c.frames;i++){const t=i/(c.frames-1),e=t*t*(3-2*t);frames.push({frame:frames.length+1,time:frames.length/FPS,clip:clip+1,cut:i===0,eye:vec(a.eye,b.eye,e),target:vec(a.target,b.target,e),lens:lerp(a.lens,b.lens,e),mood:a.mood,fill:a.fill});}
 }
 return frames;
}
export function cinematicRecipe(p,s,q,sceneSHA256){
 const v=validateVisualScene(p,s),r=validateSequence(p,s,q);
 if(!r.clips.length)throw Error('Record at least one cinematic clip.');
 return {format:'archistudio-cinematic',version:1,sceneSHA256,fps:FPS,frameCount:r.clips.reduce((n,c)=>n+c.frames,0),interpolation:'smoothstep',cuts:'hard',scope:'Illustrative screen against wall/ceiling envelopes only; review staging, openings, clipping and fit.',clips:r.clips.map(c=>({start:v.shots[c.start],end:v.shots[c.end],frames:c.frames}))};
}
