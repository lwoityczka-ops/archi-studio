// Pure revision visualization policy. Report rows, not inferred mesh similarity,
// determine diagnostic colors and source-side identity.
export const VISUAL_LIMITS=Object.freeze({parts:2500,vertices:800000,triangles:1000000});
export const REVIEW_COLORS=Object.freeze({
  'prior only':0xe96b75,'current only':0x37c899,'changed indicators':0xf4b454,
  'not flagged':0x9baab9,'identity unresolved':0xbda3fa,'review incomplete':0x80bde8
});
const finite=Number.isFinite;
const validBox=b=>b&&Array.isArray(b.min)&&Array.isArray(b.max)&&b.min.length===3&&b.max.length===3&&b.min.every(finite)&&b.max.every(finite)&&b.min.every((v,i)=>v<=b.max[i]);
export function unionReviewBounds(boxes){
  const b=boxes.filter(validBox);if(!b.length)return null;
  return {min:[0,1,2].map(i=>Math.min(...b.map(x=>x.min[i]))),max:[0,1,2].map(i=>Math.max(...b.map(x=>x.max[i])))};
}
function frame(b){
  if(!validBox(b))return {origin:[0,0,0],radius:1,empty:true};
  return {origin:b.min.map((n,i)=>n+(b.max[i]-n)/2),radius:Math.max(.05,Math.hypot(...b.max.map((n,i)=>n-b.min[i]))/2),empty:false};
}
export function reviewFrames(prior,current,shared){
  if(shared){const f=frame(unionReviewBounds([prior,current]));return {prior:{...f,empty:!validBox(prior)},current:{...f,empty:!validBox(current)},shared:true};}
  return {prior:frame(prior),current:frame(current),shared:false};
}
export function previewBudget(totals,next){
  const result={};
  for(const k of Object.keys(VISUAL_LIMITS)){
    if(!Number.isSafeInteger(next[k])||next[k]<0||!Number.isSafeInteger(totals[k])||totals[k]<0)return null;
    result[k]=totals[k]+next[k];if(result[k]>VISUAL_LIMITS[k])return null;
  }
  return result;
}
export function indexReviewRows(report){
  const sides={prior:new Map(),current:new Map()};
  for(const row of report.rows)for(const side of ['prior','current']){
    const id=row[side]?.stepId;
    if(Number.isSafeInteger(id)&&id>0){
      if(sides[side].has(id))throw Error('Duplicate source STEP ID in revision register.');
      sides[side].set(id,row);
    }
  }
  return sides;
}
// Web-ifc unshifted model axes are X right, Y up, Z = -IFC Y. Undo viewer
// origin translation before exporting BCF camera location. Direction/up are vectors.
export function ifcVector(v){if(!Array.isArray(v)||v.length!==3||!v.every(finite))throw Error('Invalid viewpoint vector.');return [v[0],-v[2],v[1]];}
export function ifcCamera(localPosition,direction,up,origin){
  const location=ifcVector(localPosition.map((n,i)=>n+origin[i]));
  const normalize=v=>{const len=Math.hypot(...v);if(!finite(len)||len<1e-8)throw Error('Invalid viewpoint direction.');return v.map(n=>n/len);};
  const d=normalize(ifcVector(direction)),u=normalize(ifcVector(up));
  if(Math.abs(d.reduce((s,n,i)=>s+n*u[i],0))>1e-5)throw Error('Viewpoint vectors must be perpendicular.');
  return {location,direction:d,up:u,horizontalFov:50};
}
