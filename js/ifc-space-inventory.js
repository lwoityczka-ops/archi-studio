// Bounded semantic IFC reader, deliberately independent of rendered triangles.
import {checkIFCBytes,IFC_LIMITS} from './ifc-geometry.js';
import {readIFCSpatial,IFC_SPATIAL_LIMITS} from './ifc-spatial.js';
import {readIFCIntelligence,IFC_SEMANTIC_LIMITS} from './ifc-intelligence.js';
export const SPACE_LIMITS=Object.freeze({...IFC_LIMITS,spaces:2500,semantic:IFC_SEMANTIC_LIMITS,spatial:IFC_SPATIAL_LIMITS});
const text=(x,max=240)=>typeof x?.value==='string'?x.value.slice(0,max):'';
const key=x=>String(x??'').trim().toLowerCase();
const validGUID=x=>/^[0-3][0-9A-Za-z_$]{21}$/.test(x);
const canonical=new Set(['qto_spacebasequantities','basequantities']);
const validId=n=>Number.isSafeInteger(n)&&n>0;
const directNet=q=>q.origin==='occurrence'&&key(q.name)==='netfloorarea';
const isArea=q=>q.kind==='IfcQuantityArea';
function pickNet(data,shared){
 const nets=data.quantities.filter(directNet);
 if(nets.length>1)return {status:'ambiguous',value:null,quantity:null};
 // Unknown malformed quantity could conceal a second relevant quantity: fail closed.
 if(data.unsupportedQuantities)return {status:'unsupported evidence',value:null,quantity:null};
 if(!nets.length)return {status:'missing',value:null,quantity:null};
 const q=nets[0];
 if(shared.has(q.id)||shared.has('set:'+q.setId))return {status:'shared',value:null,quantity:q};
 if(!canonical.has(key(q.setName))||!isArea(q)||!q.groupable||q.normalizedUnit!=='m²'||!Number.isFinite(q.normalized)||q.normalized<=0||q.normalized>1e9)return {status:'invalid',value:null,quantity:q};
 return {status:'published',value:q.normalized,quantity:q};
}
export function extractIFCSpaceInventory(api,constants,bytes,limits=SPACE_LIMITS){
 checkIFCBytes(bytes,limits);
 const model=api.OpenModel(bytes,{COORDINATE_TO_ORIGIN:false,ALLOW_INCOMPATIBLE_SCHEMA_ALIASES:false,MEMORY_LIMIT:256*1024*1024,EXPORT_POLYLINES:false});
 if(!Number.isInteger(model)||model<0)throw Error('Cannot open IFC STEP file.');
 try{
  const schema=api.GetModelSchema(model);
  if(!['IFC2X3','IFC4','IFC4X3','IFC4X3_ADD2'].includes(schema))throw Error('Unsupported IFC schema.');
  const records=api.GetAllLines(model).size();if(!records||records>limits.records)throw Error('IFC entity budget exceeded or empty data.');
  if(!Number.isInteger(constants.IFCSPACE))throw Error('IFC space entity unsupported by local engine.');
  const ids=api.GetLineIDsWithType(model,constants.IFCSPACE,false);
  if(ids.size()>limits.spaces)throw Error('IFC space budget exceeded; review a smaller export.');
  const spatial=readIFCSpatial(api,model,constants,limits.spatial),storeys=new Map(spatial.storeys.map(x=>[x.id,x.name])),spaces=[],idSet=new Set(),guidCounts=new Map();
  for(let i=0;i<ids.size();i++){
   const id=ids.get(i);if(!validId(id)||idSet.has(id))throw Error('Invalid or repeated IFC space STEP identity.');
   idSet.add(id);const r=api.GetLine(model,id,false);if(!r)throw Error('Unreadable IFC space occurrence.');
   const guid=text(r.GlobalId),storeyId=spatial.resolve(id);
   guidCounts.set(guid,(guidCounts.get(guid)||0)+1);
   spaces.push({id,guid,name:text(r.Name),longName:text(r.LongName),storeyId,storeyName:storeys.get(storeyId)??'Unassigned / unresolved',represented:!!r.Representation,blockers:[],warnings:[]});
  }
  const nestedParents=new Set(),nestedChildren=new Set();let steps=0;
  for(const kind of ['IFCRELAGGREGATES','IFCRELNESTS']){
   if(!Number.isInteger(constants[kind]))continue;
   const rel=api.GetLineIDsWithType(model,constants[kind],false);
   for(let i=0;i<rel.size();i++){
    if(++steps>limits.spatial.edges)throw Error('IFC space hierarchy budget exceeded.');
    const r=api.GetLine(model,rel.get(i),false),p=r?.RelatingObject?.value;
    if(!idSet.has(p)||!Array.isArray(r.RelatedObjects))continue;
    for(const child of r.RelatedObjects){if(++steps>limits.spatial.edges)throw Error('IFC space hierarchy budget exceeded.');if(idSet.has(child?.value)){nestedParents.add(p);nestedChildren.add(child.value);}}
   }
  }
  const result=readIFCIntelligence(api,model,constants,idSet,limits.semantic);
  const byId=new Map(result.elements.map(x=>[x.id,x]));
  if(byId.size!==spaces.length)throw Error('Incomplete IFC semantic inventory.');
  // Distinct space owners must not sum same quantity or occurrence set entity.
  const first=new Map(),shared=new Set();
  for(const d of result.elements)for(const q of d.quantities.filter(directNet)){
   for(const k of [q.id,'set:'+q.setId]){if(first.has(k)&&first.get(k)!==d.id)shared.add(k);else first.set(k,d.id);}
  }
  for(const s of spaces){
   if(!validGUID(s.guid))s.blockers.push('Invalid or missing GlobalId');
   else if(guidCounts.get(s.guid)>1)s.blockers.push('Duplicate GlobalId');
   if(nestedParents.has(s.id))s.blockers.push('Nested parent space');
   if(nestedChildren.has(s.id))s.warnings.push('Nested child space; review overlap');
   if(s.storeyId==null)s.warnings.push('Storey unresolved');
   const d=byId.get(s.id);
   s.areaEvidence=d.quantities.filter(q=>isArea(q)||directNet(q));s.unsupportedQuantities=d.unsupportedQuantities;
   s.netArea=pickNet(d,shared);
  }
  return {schema,records,spaces,scope:'All exact IfcSpace occurrences in this file, including without representation; not a measurement or schema validation.'};
 }finally{api.CloseModel(model);}
}
