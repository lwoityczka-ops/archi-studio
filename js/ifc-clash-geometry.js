// Surface screening, not solid Boolean intersection. All coordinates are metres.
// Transform in double precision relative to a common model origin.
export const CLASH_LIMITS=Object.freeze({elements:1200,parts:2500,vertices:600000,triangles:180000,broadChecks:750000,candidates:30000,nodeChecks:1500000,triangleChecks:350000,findings:1000});
export const CONTACT_EPS=1e-7;
export const CLASH_SCOPE='Triangulated surface intersection/contact and surface proximity only. Bounds containment is unconfirmed. No solid penetration/depth, code compliance, semantic exclusions or clash-free certification; intentional connections may be flagged.';
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm2=a=>dot(a,a),clamp=x=>Math.max(0,Math.min(1,x));
const box=()=>({min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]});
function grow(b,q){for(let i=0;i<3;i++){b.min[i]=Math.min(b.min[i],q.min[i]);b.max[i]=Math.max(b.max[i],q.max[i]);}return b;}
const pbox=p=>({min:p,max:p});
const triBox=t=>t.reduce((b,p)=>grow(b,pbox(p)),box());
export function boxDistance2(a,b){return a.min.reduce((s,v,i)=>s+Math.max(0,v-b.max[i],b.min[i]-a.max[i])**2,0);}
const contains=(a,b)=>a.min.every((v,i)=>v<=b.min[i]+CONTACT_EPS&&a.max[i]>=b.max[i]-CONTACT_EPS);
function pointSegment2(p,a,b){const ab=sub(b,a),d=norm2(ab);return norm2(sub(p,add(a,mul(ab,d?clamp(dot(sub(p,a),ab)/d):0))));}
function pointTriangle2(p,t){
  const [a,b,c]=t,ab=sub(b,a),ac=sub(c,a),n=cross(ab,ac),nn=norm2(n);
  let best=Math.min(pointSegment2(p,a,b),pointSegment2(p,b,c),pointSegment2(p,c,a));
  if(nn===0)return best;
  const off=dot(sub(p,a),n),q=sub(p,mul(n,off/nn)),v=sub(q,a);
  // Project onto the plane; oriented edge tests also work for skinny triangles.
  if(dot(cross(ab,v),n)>=-nn*1e-12&&dot(cross(sub(c,b),sub(q,b)),n)>=-nn*1e-12&&dot(cross(sub(a,c),sub(q,c)),n)>=-nn*1e-12)best=Math.min(best,off*off/nn);
  return best;
}
function segmentSegment2(a,b,c,d){
  const u=sub(b,a),v=sub(d,c),w=sub(a,c),aa=norm2(u),cc=norm2(v),bb=dot(u,v),den=aa*cc-bb*bb;
  let best=Math.min(pointSegment2(a,c,d),pointSegment2(b,c,d),pointSegment2(c,a,b),pointSegment2(d,a,b));
  if(den>0){const dd=dot(u,w),ee=dot(v,w),s=(bb*ee-cc*dd)/den,t=(aa*ee-bb*dd)/den;if(s>=0&&s<=1&&t>=0&&t<=1)best=Math.min(best,norm2(sub(add(a,mul(u,s)),add(c,mul(v,t)))));}
  return best;
}
function segmentHitsTriangle(a,b,t){
  const [p,q,r]=t,u=sub(q,p),v=sub(r,p),n=cross(u,v),nn=norm2(n),d=sub(b,a),den=dot(n,d);
  if(!nn||Math.abs(den)<=Math.sqrt(nn*norm2(d))*1e-14)return false; // coplanar handled by edge/point distances
  const f=dot(n,sub(p,a))/den;if(f<0||f>1)return false;
  const x=add(a,mul(d,f));
  return dot(cross(u,sub(x,p)),n)>=-nn*1e-12&&dot(cross(sub(r,q),sub(x,q)),n)>=-nn*1e-12&&dot(cross(sub(p,r),sub(x,r)),n)>=-nn*1e-12;
}
export function triangleDistance2(a,b){
  let best=Infinity;
  for(let i=0;i<3;i++){
    if(segmentHitsTriangle(a[i],a[(i+1)%3],b)||segmentHitsTriangle(b[i],b[(i+1)%3],a))return 0;
    best=Math.min(best,pointTriangle2(a[i],b),pointTriangle2(b[i],a));
    for(let j=0;j<3;j++)best=Math.min(best,segmentSegment2(a[i],a[(i+1)%3],b[j],b[(j+1)%3]));
  }
  return best;
}
function makeTree(items){
  const b=items.reduce((b,t)=>grow(b,t.bounds),box());
  if(items.length<=8)return {bounds:b,items};
  let axis=0;for(let i=1;i<3;i++)if(b.max[i]-b.min[i]>b.max[axis]-b.min[axis])axis=i;
  items.sort((a,b)=>(a.bounds.min[axis]+a.bounds.max[axis])-(b.bounds.min[axis]+b.bounds.max[axis]));
  const mid=items.length>>1;return {bounds:b,left:makeTree(items.slice(0,mid)),right:makeTree(items.slice(mid))};
}
function minDistance(a,b,threshold2,stats,limits){
  let best=threshold2,found=false,stack=[[a,b]];
  while(stack.length){
    if(stats.nodeChecks>=limits.nodeChecks)return null;
    const [x,y]=stack.pop();stats.nodeChecks++;
    if(boxDistance2(x.bounds,y.bounds)>best)continue;
    if(x.items&&y.items){for(const p of x.items)for(const q of y.items){
      if(boxDistance2(p.bounds,q.bounds)>best)continue;
      if(stats.triangleChecks>=limits.triangleChecks)return null;stats.triangleChecks++;
      const d=triangleDistance2(p.points,q.points);if(d<=best){best=d;found=true;if(best<=CONTACT_EPS**2)return 0;}
    }}else if(y.items||(!x.items&&(x.bounds.max.reduce((s,v,i)=>s+v-x.bounds.min[i],0)>=y.bounds.max.reduce((s,v,i)=>s+v-y.bounds.min[i],0))))stack.push([x.left,y],[x.right,y]);
    else stack.push([x,y.left],[x,y.right]);
  }
  return found?Math.sqrt(best):Infinity;
}
const validBox=b=>b&&b.min?.length===3&&b.max?.length===3&&b.min.every(Number.isFinite)&&b.max.every(Number.isFinite)&&b.min.every((x,i)=>x<=b.max[i]);
export function prepareClashMeshes(parts,meta,limits=CLASH_LIMITS){
  if(!Array.isArray(parts)||!validBox(meta.bounds))throw Error('No finite model geometry for clash screening.');
  if(parts.length>limits.parts||meta.vertices>limits.vertices||meta.triangles>limits.triangles)throw Error('Model exceeds clash screening mesh budget. Export a smaller IFC selection.');
  const origin=meta.bounds.min.map((x,i)=>x+(meta.bounds.max[i]-x)/2),groups=new Map();let degenerate=0,triangleCount=0,vertexCount=0;
  for(const p of parts){
    const {id,type,guid,name}=p.element,m=p.matrix,v=p.positions,ix=p.indices;
    if(!Number.isSafeInteger(id)||id<1||m.length!==16||!m.every(Number.isFinite)||v.length%3||ix.length%3)throw Error('Invalid source mesh.');
    if(!groups.has(id)){if(groups.size>=limits.elements)throw Error('Model exceeds clash element budget. Export a smaller selection.');groups.set(id,{id,type,guid,name,triangles:[]});}
    const group=groups.get(id),points=[];
    vertexCount+=v.length/3;triangleCount+=ix.length/3;if(vertexCount>limits.vertices||triangleCount>limits.triangles)throw Error('Model exceeds clash mesh budget.');
    for(let j=0;j<v.length;j+=3){const q=[0,1,2].map(k=>m[k]*v[j]+m[4+k]*v[j+1]+m[8+k]*v[j+2]+(m[12+k]-origin[k]));if(!q.every(Number.isFinite))throw Error('Non-finite clash geometry.');points.push(q);}
    for(let j=0;j<ix.length;j+=3){const t=[points[ix[j]],points[ix[j+1]],points[ix[j+2]]];if(t.some(p=>!p))throw Error('Invalid source triangle index.');if(norm2(cross(sub(t[1],t[0]),sub(t[2],t[0])))<=1e-28){degenerate++;continue;}group.triangles.push({points:t,bounds:triBox(t)});}
  }
  const elements=[];let omittedElements=0;
  for(const e of groups.values()){if(!e.triangles.length){omittedElements++;continue;}const tree=makeTree(e.triangles);elements.push({id:e.id,type:e.type,guid:e.guid,name:e.name,tree,bounds:tree.bounds});}
  return {elements,origin,degenerate,omittedElements,triangleCount};
}
export function screenClashes(prepared,{clearanceMm=50,classA='all',classB='all'}={},limits=CLASH_LIMITS){
  if(!Number.isFinite(clearanceMm)||clearanceMm<1||clearanceMm>500)throw Error('Clearance threshold must be 1–500 mm.');
  const matches=(e,c)=>c==='all'||e.type===c,eligible=(a,b)=>(matches(a,classA)&&matches(b,classB))||(matches(a,classB)&&matches(b,classA));
  if([classA,classB].some(c=>c!=='all'&&!prepared.elements.some(e=>e.type===c)))throw Error('Choose supported IFC classes.');
  const threshold=clearanceMm/1000,stats={broadChecks:0,candidates:0,nodeChecks:0,triangleChecks:0,completedPairs:0,skippedByClass:0},findings=[];let reason=null;
  const items=[...prepared.elements].sort((a,b)=>a.bounds.min[0]-b.bounds.min[0]||a.id-b.id);
  outer:for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){
    const a=items[i],b=items[j];
    if(stats.broadChecks>=limits.broadChecks){reason='Broad-phase check budget reached';break outer;}stats.broadChecks++;
    if(b.bounds.min[0]-a.bounds.max[0]>threshold+CONTACT_EPS)break;
    if(!eligible(a,b)){stats.skippedByClass++;continue;}
    if(boxDistance2(a.bounds,b.bounds)>(threshold+CONTACT_EPS)**2)continue;
    if(stats.candidates>=limits.candidates){reason='Candidate pair budget reached';break outer;}stats.candidates++;
    const d=minDistance(a.tree,b.tree,(threshold+CONTACT_EPS)**2,stats,limits);
    if(d===null){reason='Triangle or BVH check budget reached';break outer;}
    stats.completedPairs++;
    const kind=d<=CONTACT_EPS?'surface contact / intersection':Number.isFinite(d)&&d<=threshold+CONTACT_EPS?'surface clearance candidate':contains(a.bounds,b.bounds)||contains(b.bounds,a.bounds)?'possible containment (bounds only)':null;
    if(!kind)continue;
    const summary=e=>({stepId:e.id,guid:e.guid||null,type:e.type,name:e.name||''});
    findings.push({a:summary(a.id<b.id?a:b),b:summary(a.id<b.id?b:a),kind,distanceMm:Number.isFinite(d)?Number((d*1000).toFixed(5)):null});
    if(findings.length>=limits.findings){reason='Finding limit reached';break outer;}
  }
  findings.sort((a,b)=>a.kind.localeCompare(b.kind)||((a.distanceMm??Infinity)-(b.distanceMm??Infinity))||a.a.stepId-b.a.stepId||a.b.stepId-b.b.stepId);
  return {scope:CLASH_SCOPE,settings:{clearanceMm,classA,classB},findings,stats,coverage:{elements:items.length,triangles:prepared.triangleCount,degenerateTriangles:prepared.degenerate,omittedElements:prepared.omittedElements,complete:!reason&&prepared.degenerate===0&&prepared.omittedElements===0,stopReason:reason}};
}
