import { extractIFCGeometry, IFC_LIMITS, transformedPoint } from './ifc-geometry.js';
import { inspectIFC } from './bim.js';
import { csvCell } from './ifc-schedule.js';
import { validGlobalId } from './ifc-identity.js';

export const REVIEW_SCOPE='Unique IFC GlobalIds only; IfcElement inventory excludes openings/void features and spaces. Bounds/triangulated surface area are screening indicators, not exact geometric equivalence, schema certification or a desktop round-trip.';
const finite=Number.isFinite;
const round=n=>finite(n)?Number(n.toFixed(8)):null;
const clean=s=>String(s??'').slice(0,240);
const canonical=rows=>rows.map(r=>JSON.stringify(r)).sort();
const group=(rows,keys)=>canonical(rows.map(row=>Object.fromEntries(keys.map(k=>[k,row[k]??null]))));
function semantic(data){
  if(!data)return null;
  return {
    types:group(data.types,['kind','name']),
    properties:group(data.properties,['origin','setName','name','kind','value','measure','unit','unitSource','unsupported']),
    quantities:canonical(data.quantities.map(q=>({origin:q.origin,setName:q.setName,name:q.name,kind:q.kind,method:q.method,
      value:q.normalized!==null?round(q.normalized):q.raw,unit:q.normalizedUnit||q.sourceUnit,resolved:q.normalized!==null}))),
    materials:group(data.materials,['origin','kind','name']),
    classifications:group(data.classifications,['origin','kind','name','code']),
    incomplete:data.unsupportedQuantities>0||data.properties.some(p=>p.unsupported||p.value===null||p.unit==='not resolved'||(Array.isArray(p.value)&&p.value.some(v=>v===null)))||data.quantities.some(q=>q.normalized===null)
  };
}
function linksOf(links){
  if(!links?.ok)return null;
  return canonical([...links.asHost.map(x=>({role:'host',opening:x.opening,fills:x.fills})),...links.asFill.map(x=>({role:'fill',opening:x.opening,hosts:x.hosts}))]);
}
function geometry(parts){
  const results=new Map();
  for(const p of parts){
    const id=p.element.id;
    if(!results.has(id))results.set(id,{min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity],area:0,triangles:0});
    const g=results.get(id);
    if(!p.bounds||!p.bounds.min.every(finite)||!p.bounds.max.every(finite))throw Error('Non-finite revision geometry bounds.');
    for(let d=0;d<3;d++){g.min[d]=Math.min(g.min[d],p.bounds.min[d]);g.max[d]=Math.max(g.max[d],p.bounds.max[d]);}
    // Apply only the linear component to edge vectors: avoid loss of precision from large translation.
    const linear=p.matrix.slice();linear[12]=linear[13]=linear[14]=0;
    const v=p.positions,i=p.indices;
    for(let j=0;j<i.length;j+=3){
      const a=i[j]*3,b=i[j+1]*3,c=i[j+2]*3;
      const e=transformedPoint(linear,v[b]-v[a],v[b+1]-v[a+1],v[b+2]-v[a+2]);
      const f=transformedPoint(linear,v[c]-v[a],v[c+1]-v[a+1],v[c+2]-v[a+2]);
      g.area+=Math.hypot(e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0])/2;g.triangles++;
    }
  }
  for(const g of results.values()){
    if(!finite(g.area))throw Error('Non-finite revision surface area.');
    g.dimensions=g.max.map((n,d)=>round(n-g.min[d]));g.min=g.min.map(round);g.max=g.max.map(round);g.area=round(g.area);
  }
  return results;
}
export function createRevisionSnapshot(api,W,bytes,source,sha256,onGeometry=null){
  const step=inspectIFC(new TextDecoder().decode(bytes));
  const result=extractIFCGeometry(api,W,bytes,IFC_LIMITS,{revision:true});
  const shapes=geometry(result.parts);
  // The worker may retain a separately bounded preview from these exact meshes.
  if(onGeometry)onGeometry(result.parts,result.report);
  const sem=new Map((result.intelligence?.elements||[]).map(x=>[x.id,semantic(x)]));
  const elements=result.revisionSource.map(e=>({
    id:e.id,guid:e.guid,identityOk:e.identityOk&&validGlobalId(e.guid),type:e.type,name:e.name,
    storey:e.storey,links:linksOf(e.links),represented:e.represented,
    shape:shapes.get(e.id)||null,metadata:sem.get(e.id)||null
  }));
  return {source:clean(source),sha256,schema:result.report.schema,records:result.report.records,danglingReferences:step.danglingReferences,coordinateSystem:result.report.coordinateSystem,
    elements,metadataAvailable:result.intelligence.ok===true,metadataError:result.intelligence.ok?null:clean(result.intelligence.error),
    inventory:elements.length,rendered:elements.filter(e=>e.shape).length,missingGeometry:elements.filter(e=>e.represented&&!e.shape).length,
    noRepresentation:elements.filter(e=>!e.represented).length,invalidIdentity:elements.filter(e=>!e.identityOk).length,
    bounds:result.report.bounds};
}
const maxDiff=(a,b)=>Math.max(...a.map((n,i)=>Math.abs(n-b[i])));
const summary=e=>e?{stepId:e.id,type:e.type,name:e.name,storey:e.storey,represented:e.represented,shape:e.shape}:null;
const sourceSummary=s=>Object.fromEntries(Object.entries(s).filter(([k])=>k!=='elements'));
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function index(snapshot){
  const byGuid=new Map(),unresolved=[];
  for(const e of snapshot.elements){if(e.identityOk&&validGlobalId(e.guid)){
    if(!byGuid.has(e.guid))byGuid.set(e.guid,[]);
    byGuid.get(e.guid).push(e);
  }else unresolved.push(e);}
  for(const [guid,items] of byGuid)if(items.length!==1){unresolved.push(...items);byGuid.delete(guid);}else byGuid.set(guid,items[0]);
  return {byGuid,unresolved};
}
function multisetMinus(a,b){
  const counts=new Map();for(const s of b)counts.set(s,(counts.get(s)||0)+1);
  const out=[];for(const s of a){const n=counts.get(s)||0;if(n)counts.set(s,n-1);else out.push(s);}
  return out;
}
function delta(old,newer){
  const removed=multisetMinus(old,newer),added=multisetMinus(newer,old);
  // Show up to 8 changed source records on each side. Report counts of omitted records.
  const decode=s=>{try{return JSON.parse(s);}catch{return s;}};
  return {priorOnly:removed.slice(0,8).map(decode),currentOnly:added.slice(0,8).map(decode),priorOmitted:Math.max(0,removed.length-8),currentOmitted:Math.max(0,added.length-8)};
}
export function compareRevisionSnapshots(prior,current,{sharedFrame=false,toleranceMm=10,priorProvenance='',currentProvenance=''}={}){
  if(!finite(toleranceMm)||toleranceMm<1||toleranceMm>100)throw Error('Choose a tolerance from 1 to 100 mm.');
  const tol=toleranceMm/1000,a=index(prior),b=index(current),rows=[],warnings=[],badGuids=new Set([...a.unresolved,...b.unresolved].map(e=>e.guid).filter(validGlobalId));
  // If one side has an ambiguous GUID, neither side with that identity is unmatched.
  for(const [side,s] of [['prior',a],['current',b]])for(const e of s.unresolved)rows.push({guid:e.guid,status:'identity unresolved',flags:['missing, invalid or duplicate source GlobalId'],unassessed:['identity and all cross-file checks'],prior:side==='prior'?summary(e):null,current:side==='current'?summary(e):null});
  const keys=[...new Set([...a.byGuid.keys(),...b.byGuid.keys()])].sort();
  for(const guid of keys){
    const x=a.byGuid.get(guid),y=b.byGuid.get(guid);
    const row={guid,status:'not flagged',flags:[],unassessed:[],prior:summary(x),current:summary(y)};
    if(badGuids.has(guid)){row.status='identity unresolved';row.flags.push('counterpart GlobalId ambiguous');row.unassessed.push('all cross-file checks');rows.push(row);continue;}
    if(!x||!y){row.status=x?'prior only':'current only';row.unassessed.push('no unique counterpart');rows.push(row);continue;}
    const f=row.flags,u=row.unassessed;
    if(x.type!==y.type)f.push('IFC class');
    if(x.name!==y.name)f.push('element name');
    if(x.storey===null&&y.storey===null)u.push('storey unassigned on both sides');
    else if((x.storey&&!x.storey.guid)||(y.storey&&!y.storey.guid))u.push('storey GlobalId unresolved');
    else if(!equal(x.storey,y.storey))f.push('storey identity/name');
    if(x.represented!==y.represented)f.push('representation presence');
    if(x.shape&&y.shape){
      if(maxDiff(x.shape.dimensions,y.shape.dimensions)>tol)f.push('axis-aligned dimensions');
      // Area threshold is explicit: greater of 0.01 m² and 0.5% of the larger measured area.
      const areaDelta=Math.abs(x.shape.area-y.shape.area),areaTolerance=Math.max(.01,.005*Math.max(x.shape.area,y.shape.area));
      if(areaDelta>areaTolerance)f.push('triangulated surface area');
      if(sharedFrame){if(Math.max(maxDiff(x.shape.min,y.shape.min),maxDiff(x.shape.max,y.shape.max))>tol)f.push('model-coordinate bounds');}
      else u.push('absolute model position (frame not confirmed)');
    }else{
      if(!!x.shape!==!!y.shape)f.push('mesh availability');
      u.push('geometry (mesh unavailable)');
    }
    if(x.links===null||y.links===null)u.push('opening relationship identity');
    else if(!equal(x.links,y.links)){f.push('opening/host/fill relationships');row.linkChanges=delta(x.links,y.links);}
    if(x.metadata&&y.metadata){
      for(const k of ['types','properties','quantities','materials','classifications']){
        if(!equal(x.metadata[k],y.metadata[k])){
          f.push('source '+k);
          (row.metadataChanges??={})[k]=delta(x.metadata[k],y.metadata[k]);
        }
      }
      if(x.metadata.incomplete||y.metadata.incomplete)u.push('some unsupported or unresolved source metadata');
    }else u.push('source metadata unavailable');
    row.status=f.length?'changed indicators':u.some(v=>v!=='absolute model position (frame not confirmed)')?'review incomplete':'not flagged';
    rows.push(row);
  }
  rows.sort((x,y)=>['identity unresolved','changed indicators','prior only','current only','review incomplete','not flagged'].indexOf(x.status)-['identity unresolved','changed indicators','prior only','current only','review incomplete','not flagged'].indexOf(y.status)||x.guid.localeCompare(y.guid));
  const counts=Object.fromEntries(['changed indicators','prior only','current only','not flagged','review incomplete','identity unresolved'].map(k=>[k,rows.filter(r=>r.status===k).length]));
  const matched=rows.filter(r=>r.prior&&r.current&&r.status!=='identity unresolved').length;
  if(!matched)warnings.push('No uniquely matched GlobalIds. Re-exports may regenerate IDs, or these may be unrelated models; no object changes can be inferred.');
  else if(matched/Math.max(prior.inventory,current.inventory)<.7)warnings.push('Low identity overlap (below 70% of larger inventory); confirm export lineage and model scope.');
  if(prior.danglingReferences||current.danglingReferences)warnings.push('Unresolved STEP references detected; treat results as incomplete and validate source IFC independently.');
  if(prior.schema!==current.schema)warnings.push('Different IFC schemas: classifications, type and property representations may differ.');
  if(!sharedFrame)warnings.push('Common model coordinate frame not confirmed: absolute position comparisons skipped; axis-aligned dimensions can change with rotation.');
  if(prior.invalidIdentity||current.invalidIdentity||counts['identity unresolved'])warnings.push('Ambiguous or invalid GlobalIds were not matched; inspect unresolved rows.');
  if(prior.missingGeometry||current.missingGeometry||prior.noRepresentation||current.noRepresentation)warnings.push('Not every inventoried element has a mesh; geometry coverage is incomplete.');
  if(!prior.metadataAvailable||!current.metadataAvailable)warnings.push('Source metadata extraction incomplete; see source status.');
  return {version:1,scope:REVIEW_SCOPE,settings:{sharedFrame,toleranceMm,priorProvenance:clean(priorProvenance),currentProvenance:clean(currentProvenance),areaTolerance:'max(0.01 m², 0.5% of larger measured area)',metadataComparison:'Supported published rows by source values; quantities normalized where possible; no STEP ID comparison.'},prior:sourceSummary(prior),current:sourceSummary(current),matched,counts,warnings,rows};
}
export function revisionCSV(report){
  const header=['Prior file','Prior SHA-256','Current file','Current SHA-256','Common coordinate frame confirmed','Bounds tolerance (mm)','GlobalId','Status','Indicators','Not evaluated','Prior STEP ID','Prior class','Prior name','Prior storey','Prior dimensions X Y Z (m)','Prior surface (m2)','Current STEP ID','Current class','Current name','Current storey','Current dimensions X Y Z (m)','Current surface (m2)'];
  const side=e=>[e?.stepId,e?.type,e?.name,e?.storey?.name,e?.shape?.dimensions?.join(' / '),e?.shape?.area];
  return [header,...report.rows.map(r=>[report.prior.source,report.prior.sha256,report.current.source,report.current.sha256,report.settings.sharedFrame?'Yes':'No',report.settings.toleranceMm,r.guid,r.status,r.flags.join('; '),r.unassessed.join('; '),...side(r.prior),...side(r.current)])].map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
