// Original bounded reference calculations, not a production geometry engine.
// Inputs use planar coordinates in an already validated metric frame except localMetres.
const finite = Number.isFinite;
const point = p => Array.isArray(p) && p.length === 2 && p.every(finite);
export function bulgeArc(a,b,bulge) {
  if (!point(a)||!point(b)||!finite(bulge)) throw Error('Invalid endpoints or bulge');
  const dx=b[0]-a[0],dy=b[1]-a[1],c=Math.hypot(dx,dy);
  if (!finite(c)||c<=1e-9) throw Error('Degenerate chord');
  if (bulge===0) return null;
  // Illustrative guard, not a universal engineering tolerance.
  const abs=Math.abs(bulge);
  if (abs<1e-10||abs>1e6) throw Error('Bulge outside reference calculation domain');
  const offset=c*(1-bulge*bulge)/(4*bulge);
  const center=[a[0]+dx/2-dy/c*offset,a[1]+dy/2+dx/c*offset];
  const radius=c*(1+bulge*bulge)/(4*abs);
  if(!point(center)||!finite(radius)||radius<=0)throw Error('Nonfinite curve');
  return {center,radius,start:Math.atan2(a[1]-center[1],a[0]-center[0]),sweep:4*Math.atan(bulge)};
}
export function arcPoint(arc,t) {
  if(!finite(t)||t<0||t>1||!point(arc?.center)||!finite(arc.radius)||arc.radius<=0||!finite(arc.start)||!finite(arc.sweep))throw Error('Invalid arc sample');
  const angle=arc.start+t*arc.sweep;
  const p=[arc.center[0]+arc.radius*Math.cos(angle),arc.center[1]+arc.radius*Math.sin(angle)];
  if(!point(p))throw Error('Nonfinite sample');
  return p;
}
export function paperMillimetres(m,denominator) {
  if(!finite(m)||m<0||!finite(denominator)||denominator<=0)throw Error('Invalid scale or length');
  const mm=m/denominator*1000;
  if(!finite(mm))throw Error('Nonfinite paper length');
  return mm;
}
export function chordCount(radius,sweep,epsilon,budget) {
  if(![radius,sweep,epsilon].every(finite)||radius<=0||Math.abs(sweep)<=0||Math.abs(sweep)>2*Math.PI||epsilon<=0||!Number.isSafeInteger(budget)||budget<1)throw Error('Invalid chord parameters');
  const maxAngle=epsilon>=radius?Math.PI:4*Math.asin(Math.sqrt(epsilon/radius/2));
  const count=Math.ceil(Math.abs(sweep)/maxAngle);
  if(!Number.isSafeInteger(count)||count>budget)throw Error('Chord budget exceeded');
  return count;
}
export function localMetres(source,origin,unit) {
  const factors={mm:.001,cm:.01,m:1,km:1000,in:.0254,ft:.3048};
  if(!point(source)||!point(origin)||!Object.hasOwn(factors,unit))throw Error('Invalid point or unconfirmed unit');
  const p=source.map((v,i)=>(v-origin[i])*factors[unit]);
  if(!point(p))throw Error('Nonfinite local coordinate');
  return p;
}
// Strictly z-aligned planar OCS demo; not a general arbitrary-axis transform.
export function planarOcsToWorldXY(p,normal) {
  if(!point(p)||!Array.isArray(normal)||normal.length!==3||normal[0]!==0||normal[1]!==0||![1,-1].includes(normal[2]))throw Error('Unsupported or invalid OCS plane');
  return [p[0]*normal[2],p[1]];
}
