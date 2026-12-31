// 2D diagram of staged placements in source plan coordinates. Not an issued
// drawing, modeled furniture clearance, or an architectural editor.
import {ASSETS,scenePlanTransform} from './visual-scene.js';
const FINISH={white:'#f3e9d8',plaster:'#c7aa84',brick:'#b27151',concrete:'#989b9b',wood:'#9b7250'};
export function makeScenePlan(project,scene,onPlace){
 const panel=document.createElement('div');panel.className='visual-plan-panel';
 const canvas=document.createElement('canvas');canvas.width=900;canvas.height=410;canvas.setAttribute('aria-label','Illustrative plan diagram; click to prefill a staging position');canvas.setAttribute('role','img');panel.append(canvas);
 const message=document.createElement('p');message.className='precedent-meta';message.textContent='Click the diagram to prefill object X/Y coordinates (then Record object). Dimensions remain editable below. Footprints are visual proxies, not clearance checks.';panel.append(message);
 const ctx=canvas.getContext('2d');if(!ctx){message.textContent='Placement diagram unavailable; enter explicit X/Y coordinates below.';return panel;}
 const t=scenePlanTransform(project,scene,canvas.width,canvas.height),xy=t.toPixel;
 ctx.fillStyle='#171e27';ctx.fillRect(0,0,canvas.width,canvas.height);
 // Coarse metric grid for orientation, no apparent print scale or dimensions.
 const [loX,loY]=t.toPlan(0,0),[hiX,hiY]=t.toPlan(canvas.width,canvas.height);
 const step=t.scale<12?5:t.scale<30?2:1;
 ctx.strokeStyle='#273440';ctx.lineWidth=1;
 for(let x=Math.ceil(loX/step)*step;x<=hiX;x+=step){const [px]=xy(x,0);ctx.beginPath();ctx.moveTo(px,0);ctx.lineTo(px,canvas.height);ctx.stroke();}
 for(let y=Math.ceil(loY/step)*step;y<=hiY;y+=step){const [,py]=xy(0,y);ctx.beginPath();ctx.moveTo(0,py);ctx.lineTo(canvas.width,py);ctx.stroke();}
 const finishes=new Map(scene.wallFinishes.map(o=>[o.wallId,o.finish]));
 for(const w of project.walls){const a=xy(w.x1,w.y1),b=xy(w.x2,w.y2);ctx.strokeStyle=FINISH[finishes.get(w.id)??project.matWalls]??FINISH.white;ctx.lineWidth=Math.max(3,project.wallThickness*t.scale);ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();ctx.fillStyle='#bacee4';ctx.font='11px sans-serif';ctx.fillText('W'+w.id,(a[0]+b[0])/2+4,(a[1]+b[1])/2-5);}
 for(const [list,kind] of [[project.doors,'door'],[project.windows,'window']])for(const o of list){
  const w=project.walls.find(w=>w.id===o.wallId);if(!w)continue;const dx=w.x2-w.x1,dy=w.y2-w.y1,len=Math.hypot(dx,dy),d=o.width/(2*len);
  const a=xy(w.x1+dx*(o.t-d),w.y1+dy*(o.t-d)),b=xy(w.x1+dx*(o.t+d),w.y1+dy*(o.t+d));ctx.strokeStyle=kind==='door'?'#171e27':'#70bacf';ctx.lineWidth=Math.max(4,project.wallThickness*t.scale+1);ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();
 }
 for(const [i,o] of scene.objects.entries()){
  const info=ASSETS[o.asset],w=info.size[0]*o.scale*t.scale,h=info.size[1]*o.scale*t.scale,[x,y]=xy(o.x,o.y);
  ctx.save();ctx.translate(x,y);ctx.rotate(o.rotation*Math.PI/180);ctx.fillStyle=['plant','tree','planter'].includes(o.asset)?'#527758':'#586c88';ctx.strokeStyle='#b9d6e1';ctx.lineWidth=1.3;ctx.globalAlpha=.85;ctx.fillRect(-w/2,-h/2,w,h);ctx.strokeRect(-w/2,-h/2,w,h);ctx.restore();
  ctx.fillStyle='#f1f6fa';ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillText(String(i+1),x,y+4);
 }
 ctx.textAlign='start';ctx.setLineDash([5,4]);ctx.strokeStyle='#e1b86c';ctx.fillStyle='#e1b86c';ctx.font='12px sans-serif';
 for(const [i,q] of scene.shots.entries()){const eye=xy(q.eye[0],q.eye[1]),target=xy(q.target[0],q.target[1]);ctx.beginPath();ctx.moveTo(...eye);ctx.lineTo(...target);ctx.stroke();ctx.beginPath();ctx.arc(...target,4,0,Math.PI*2);ctx.fill();ctx.fillText('View '+(i+1),target[0]+7,target[1]-7);}
 ctx.setLineDash([]);
 canvas.onclick=e=>{const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;const [x,y]=t.toPlan((e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height);onPlace(Number(x.toFixed(2)),Number(y.toFixed(2)));};
 return panel;
}
